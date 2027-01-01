import { existsSync } from "node:fs";
import path from "node:path";
import type { Link, Root } from "mdast";
import { visit } from "unist-util-visit";
import { isRelative, originalOf, root } from "./source.ts";

// The pages that show a whole file from outside docs/.
const pages: Record<string, string> = { "cli/README.md": "docs/cli/overview.md" };

const onSite = (file: string) =>
  /^docs\/.*\.md$/.test(file) && !file.startsWith("docs/proposals/");

// Writes a relative link between pages from the root of the documents, where Docusaurus
// looks for the translation first and then for the original, and points a link to a
// repository file outside the site at GitHub. A link to a file that the repository lacks
// fails the build.
export default function repositoryLinks({ repository }: { repository: string }) {
  return (tree: Root, file: { path: string }) => {
    const directory = path.dirname(originalOf(file.path));
    visit(tree, "link", (link: Link) => {
      if (!isRelative(link.url)) return;
      const [target, hash] = link.url.split("#");
      const linked = path.relative(root, path.resolve(directory, decodeURI(target)));
      const relative = pages[linked] ?? linked;
      if (relative.startsWith("..") || !existsSync(path.join(root, relative))) {
        throw new Error(`${file.path}: broken link to ${link.url}`);
      }
      link.url =
        (onSite(relative)
          ? `/${path.relative("docs", relative)}`
          : `${repository}/blob/main/${relative}`) + (hash ? `#${hash}` : "");
    });
  };
}
