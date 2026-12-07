// documentIDOf takes the ID of a document from its ID or from a link to it.
export function documentIDOf(input: string) {
  const text = input.trim();
  const link = /\/d\/([A-Za-z0-9_-]+)/.exec(text);
  return link ? link[1] : text;
}
