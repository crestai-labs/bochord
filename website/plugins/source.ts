import path from "node:path";

export const root = path.resolve(__dirname, "../..");

// The files outside docs/ that pages include.
export const included = ["README.md", "cli/README.md"];

// The document that a page shows: a translation stands in for its original under docs/,
// and keeps the relative links of it.
export function originalOf(file: string): string {
  const [, translated] = file.split(
    /\/i18n\/[^/]+\/docusaurus-plugin-content-docs\/current\//,
  );
  return translated ? path.join(root, "docs", translated) : file;
}

export const isRelative = (url: string) => !/^([a-z][a-z+.-]*:|#|\/)/i.test(url);
