import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { en } from "./en";
import { ja } from "./ja";
import { zh } from "./zh";
import { matchLanguage } from "./languages";
import type { Entry } from "./types";
import { languageStore, syncDocumentLanguage, t, useT } from ".";

afterEach(() => {
  localStorage.removeItem("bochord:language");
  vi.restoreAllMocks();
});

const holes = (entry: Entry) =>
  [
    ...new Set(
      (typeof entry === "string" ? [entry] : Object.values(entry)).flatMap((text) =>
        [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]),
      ),
    ),
  ].sort();

describe.each([
  ["ja", ja],
  ["zh", zh],
])("the %s catalog", (_, catalog) => {
  it("has every key of English, of the same kind, and no other", () => {
    expect(Object.keys(catalog).sort()).toEqual(Object.keys(en).sort());
    for (const [ns, messages] of Object.entries(en)) {
      const theirs = catalog[ns as keyof typeof catalog] as Record<string, Entry>;
      expect(Object.keys(theirs).sort(), ns).toEqual(Object.keys(messages).sort());
      for (const [key, entry] of Object.entries(messages as Record<string, Entry>)) {
        const other = theirs[key];
        expect(typeof other, `${ns}.${key}`).toBe(typeof entry);
        if (typeof other === "string")
          expect(other.trim(), `${ns}.${key}`).not.toBe("");
        else expect(other.other, `${ns}.${key}`).toBeTruthy();
      }
    }
  });

  it("takes the same names in braces as English", () => {
    for (const [ns, messages] of Object.entries(en)) {
      const theirs = catalog[ns as keyof typeof catalog] as Record<string, Entry>;
      for (const [key, entry] of Object.entries(messages as Record<string, Entry>)) {
        const mine = holes(entry).filter(
          (h) => h !== "count" || typeof entry === "string",
        );
        const other = holes(theirs[key]).filter(
          (h) => h !== "count" || typeof entry === "string",
        );
        expect(other, `${ns}.${key}`).toEqual(mine);
      }
    }
  });
});

it("uses only keys of the English catalog in the source", () => {
  const sources = import.meta.glob(["/src/**/*.{ts,tsx}", "!/src/**/*.test.{ts,tsx}"], {
    query: "?raw",
    import: "default",
    eager: true,
  }) as Record<string, string>;
  const namespaces = Object.keys(en).join("|");
  const quoted = new RegExp(`["'\`](?:${namespaces})\\.[A-Za-z0-9_]+["'\`]`, "g");
  const missing: string[] = [];
  let found = 0;
  for (const [file, source] of Object.entries(sources)) {
    if (file.includes("/i18n/")) continue;
    for (const m of source.matchAll(quoted)) {
      found++;
      const [ns, key] = m[0].slice(1, -1).split(".");
      if (!(key in en[ns as keyof typeof en])) missing.push(`${file}: ${m[0]}`);
    }
  }
  expect(found).toBeGreaterThan(0);
  expect(missing).toEqual([]);
});

it("picks the language of the browser", () => {
  expect(matchLanguage(["ja-JP", "en-US"])).toBe("ja");
  expect(matchLanguage(["zh-TW"])).toBe("zh");
  expect(matchLanguage(["zh-Hans-CN"])).toBe("zh");
  expect(matchLanguage(["fr-FR", "ja"])).toBe("ja");
  expect(matchLanguage(["fr-FR"])).toBe("en");
  expect(matchLanguage([])).toBe("en");
});

it("fills in names, and the plural form of a count", () => {
  expect(t("common.deleteTitle", { title: "Plan" })).toBe("Delete “Plan”?");
  expect(t("account.inboxItems", { count: 1 })).toBe("Inbox, 1 item");
  expect(t("account.inboxItems", { count: 1200 })).toBe("Inbox, 1,200 items");
  languageStore.write("ja");
  expect(t("account.inboxItems", { count: 1 })).toBe("受信トレイ、1 件");
  expect(t("common.deleteTitle", { title: "Plan" })).toBe("「Plan」を削除しますか？");
  languageStore.write("zh");
  expect(t("account.inboxItems", { count: 3 })).toBe("收件箱，3 项");
});

it("follows the browser on Auto, and the setting otherwise", () => {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(["ja-JP"]);
  expect(t("common.cancel")).toBe("キャンセル");
  languageStore.write("en");
  expect(t("common.cancel")).toBe("Cancel");
  languageStore.write("auto");
  expect(t("common.cancel")).toBe("キャンセル");
});

it("renders again, and sets <html lang>, when the language changes", () => {
  const stop = syncDocumentLanguage();
  const { result } = renderHook(() => useT());
  expect(result.current("common.cancel")).toBe("Cancel");
  expect(document.documentElement.lang).toBe("en");
  act(() => languageStore.write("zh"));
  expect(result.current("common.cancel")).toBe("取消");
  expect(document.documentElement.lang).toBe("zh-CN");
  act(() => languageStore.write("ja"));
  expect(document.documentElement.lang).toBe("ja");
  stop();
});
