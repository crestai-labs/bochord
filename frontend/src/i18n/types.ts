// A message with a count takes a form for each plural category of the
// language (Intl.PluralRules): English has "one" and "other", Japanese and
// Chinese only "other".
export type Plural = { other: string } & Partial<
  Record<Exclude<Intl.LDMLPluralRule, "other">, string>
>;
export type Entry = string | Plural;
export type Namespace = Record<string, Entry>;

// Translation is a namespace of another language: the keys of the English
// one, each a message of the same kind.
export type Translation<T extends Namespace> = {
  [K in keyof T]: T[K] extends string ? string : Plural;
};
