import { Fragment, createElement, useSyncExternalStore, type ReactNode } from "react";
import { createPersistentStore } from "@/lib/persistent-store";
import { en, type Catalog } from "./en";
import { ja } from "./ja";
import { zh } from "./zh";
import { LANGUAGES, LANGUAGE_TAGS, matchLanguage, type Language } from "./languages";
import type { Entry, Plural } from "./types";

export { LANGUAGES, LANGUAGE_NAMES, LANGUAGE_TAGS, type Language } from "./languages";

const CATALOGS: Record<Language, Catalog> = { en, ja, zh };

type En = typeof en;

// MessageKey is "namespace.key" of every message of the English catalog.
export type MessageKey = {
  [N in keyof En & string]: `${N}.${keyof En[N] & string}`;
}[keyof En & string];

type EntryOf<K> = K extends `${infer N extends keyof En & string}.${infer R}`
  ? R extends keyof En[N]
    ? En[N][R]
    : never
  : never;

// The names in braces of a message: "{name} left" takes name.
type Holes<S> = S extends `${string}{${infer P}}${infer R}` ? P | Holes<R> : never;
type HolesOf<E> = E extends string
  ? Holes<E>
  : "count" | Holes<Extract<E[keyof E], string>>;

type Vars<K, V> = { [P in HolesOf<EntryOf<K>>]: P extends "count" ? number : V };
type Args<K, V> = [HolesOf<EntryOf<K>>] extends [never] ? [] : [vars: Vars<K, V>];

export type Translate = <K extends MessageKey>(
  key: K,
  ...args: Args<K, string | number>
) => string;
// Rich puts elements in a message: t.rich("doc.sharedBy", { name: <b>…</b> }).
export type Rich = <K extends MessageKey>(
  key: K,
  ...args: Args<K, ReactNode>
) => ReactNode;
export type Translator = Translate & { rich: Rich; lang: Language; tag: string };

// The setting of the reader: a language, or "auto" for the browser's.
export type LanguageSetting = "auto" | Language;
export const languageStore = createPersistentStore<LanguageSetting>(
  "bochord:language",
  "auto",
  (parsed) => LANGUAGES.find((l) => l === parsed) || "auto",
);

function browserLanguage(): Language {
  if (typeof navigator === "undefined") return "en";
  const tags = navigator.languages?.length ? navigator.languages : [navigator.language];
  return matchLanguage(tags.filter(Boolean));
}

function subscribeBrowser(cb: () => void) {
  window.addEventListener("languagechange", cb);
  return () => window.removeEventListener("languagechange", cb);
}

const resolve = (setting: LanguageSetting) =>
  setting === "auto" ? browserLanguage() : setting;

// currentLanguage is the language that the app shows now.
export const currentLanguage = () => resolve(languageStore.read());

// useLanguage is the language that the app shows, and renders again when it
// changes.
export function useLanguage(): Language {
  const setting = languageStore.useStore();
  const browser = useSyncExternalStore(
    subscribeBrowser,
    browserLanguage,
    (): Language => "en",
  );
  return setting === "auto" ? browser : setting;
}

function lookup(lang: Language, key: string): Entry | undefined {
  const dot = key.indexOf(".");
  const ns = key.slice(0, dot) as keyof Catalog;
  const name = key.slice(dot + 1);
  const pick = (c: Catalog) => (c[ns] as Record<string, Entry> | undefined)?.[name];
  return pick(CATALOGS[lang]) ?? pick(en as Catalog);
}

const pluralRules = new Map<Language, Intl.PluralRules>();
const numberFormats = new Map<Language, Intl.NumberFormat>();

function choose(lang: Language, entry: Entry, count: unknown): string {
  if (typeof entry === "string") return entry;
  if (typeof count !== "number") return entry.other;
  let rules = pluralRules.get(lang);
  if (!rules)
    pluralRules.set(lang, (rules = new Intl.PluralRules(LANGUAGE_TAGS[lang])));
  return (entry as Plural)[rules.select(count)] ?? entry.other;
}

function formatValue(lang: Language, value: unknown): string {
  if (typeof value !== "number") return String(value ?? "");
  let format = numberFormats.get(lang);
  if (!format)
    numberFormats.set(lang, (format = new Intl.NumberFormat(LANGUAGE_TAGS[lang])));
  return format.format(value);
}

const HOLE = /\{(\w+)\}/g;

function translate(lang: Language, key: string, vars?: Record<string, unknown>) {
  const entry = lookup(lang, key);
  if (entry === undefined) return key;
  const text = choose(lang, entry, vars?.count);
  if (!vars) return text;
  return text.replace(HOLE, (hole, name: string) =>
    name in vars ? formatValue(lang, vars[name]) : hole,
  );
}

function translateRich(lang: Language, key: string, vars?: Record<string, unknown>) {
  const entry = lookup(lang, key);
  if (entry === undefined) return key;
  const text = choose(lang, entry, vars?.count);
  if (!vars) return text;
  const parts = text.split(HOLE);
  // split gives the text between holes at even indexes, the names at odd.
  return parts.map((part, i) => {
    if (i % 2 === 0) return part;
    const value = vars[part];
    if (value === undefined) return `{${part}}`;
    const node =
      typeof value === "number" ? formatValue(lang, value) : (value as ReactNode);
    return createElement(Fragment, { key: i }, node);
  });
}

const translators = new Map<Language, Translator>();
function translatorOf(lang: Language): Translator {
  let found = translators.get(lang);
  if (!found) {
    const tr = ((key: string, vars?: Record<string, unknown>) =>
      translate(lang, key, vars)) as Translator;
    tr.rich = ((key: string, vars?: Record<string, unknown>) =>
      translateRich(lang, key, vars)) as Rich;
    tr.lang = lang;
    tr.tag = LANGUAGE_TAGS[lang];
    translators.set(lang, (found = tr));
  }
  return found;
}

// useT gives a component the messages of the language that the app shows,
// and renders it again when the language changes.
export function useT(): Translator {
  return translatorOf(useLanguage());
}

// t gives a message in the language of now, outside of a render: in a toast
// or in a handler. A component uses useT, so that it renders again on a
// change of the language.
export const t: Translate = ((key: string, vars?: Record<string, unknown>) =>
  translate(currentLanguage(), key, vars)) as Translate;

// localeTag is the tag of the language of now, for Intl and toLocaleString.
export const localeTag = () => LANGUAGE_TAGS[currentLanguage()];

// formatList joins items as the language does: "a, b, and c", "a、b、c".
export function formatList(items: string[], type: Intl.ListFormatType = "conjunction") {
  return new Intl.ListFormat(localeTag(), { style: "long", type }).format(items);
}

// syncDocumentLanguage keeps <html lang> on the language that the app shows.
export function syncDocumentLanguage() {
  const apply = () => {
    document.documentElement.lang = localeTag();
  };
  apply();
  const offStore = languageStore.subscribe(apply);
  const offBrowser = subscribeBrowser(apply);
  return () => {
    offStore();
    offBrowser();
  };
}
