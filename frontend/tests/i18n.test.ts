import { afterEach, expect, it } from "vitest";
import { BRIDGE_CATALOGS, bt, setBridgeLanguage } from "../bridge/i18n.ts";

afterEach(() => setBridgeLanguage("en"));

const holes = (entry: string | Record<string, string>) =>
  [
    ...new Set(
      (typeof entry === "string" ? [entry] : Object.values(entry)).flatMap((text) =>
        [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]),
      ),
    ),
  ].sort();

it("has every key of English in each language, with the same names in braces", () => {
  const { en, ...others } = BRIDGE_CATALOGS;
  for (const [lang, catalog] of Object.entries(others)) {
    expect(Object.keys(catalog).sort(), lang).toEqual(Object.keys(en).sort());
    for (const [key, entry] of Object.entries(en)) {
      const other = catalog[key as keyof typeof catalog];
      expect(typeof other, `${lang}.${key}`).toBe(typeof entry);
      if (typeof entry === "string")
        expect(holes(other), `${lang}.${key}`).toEqual(holes(entry));
      else expect((other as { other: string }).other, `${lang}.${key}`).toBeTruthy();
    }
  }
});

it("speaks the language of the app, with the plural form of a count", () => {
  expect(bt("threads", { count: 1 })).toBe("1 comment thread");
  expect(bt("threads", { count: 3 })).toBe("3 comment threads");
  setBridgeLanguage("ja");
  expect(bt("threads", { count: 3 })).toBe("コメントのスレッド 3 件");
  setBridgeLanguage("zh");
  expect(bt("isEditing", { name: "Asha" })).toBe("Asha 正在编辑");
  setBridgeLanguage("fr");
  expect(bt("comment")).toBe("评论");
});
