// The languages of the app. To add one, add its code here, its tag and its
// name, and a catalog in a folder of its own (copy en/ and translate it).
export const LANGUAGES = ["en", "ja", "zh"] as const;
export type Language = (typeof LANGUAGES)[number];

// The BCP 47 tag of each language, for <html lang> and Intl.
export const LANGUAGE_TAGS: Record<Language, string> = {
  en: "en",
  ja: "ja",
  zh: "zh-CN",
};

// Each language by its own name, as a reader of it looks for it.
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: "English",
  ja: "日本語",
  zh: "简体中文",
};

// matchLanguage picks the first language of the app among the reader's
// languages, in their order: "ja-JP" is Japanese, any "zh" is Simplified
// Chinese. English is the default.
export function matchLanguage(tags: readonly string[]): Language {
  for (const tag of tags) {
    const base = tag.toLowerCase().split("-")[0];
    const found = LANGUAGES.find((l) => l === base);
    if (found) return found;
  }
  return "en";
}
