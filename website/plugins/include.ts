import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { included, isRelative, originalOf, root } from "./source.ts";

const marker = /^<!-- include: ([^\s#]+)(?:#(\S+))? -->$/gm;
const slug = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .replaceAll(" ", "-");

// Replaces `<!-- include: ../README.md#quickstart -->` with the text under that heading, and
// without `#...` with the whole file below its title. The text stays in one place, and a
// heading that is gone fails the build.
export default function include({
  filePath,
  fileContent,
}: {
  filePath: string;
  fileContent: string;
}): string {
  const page = path.dirname(originalOf(filePath));
  return fileContent.replace(marker, (_, target: string, anchor?: string) => {
    const file = path.resolve(page, target);
    if (!included.includes(path.relative(root, file))) {
      throw new Error(
        `${filePath}: add ${target} to \`included\` in plugins/source.ts`,
      );
    }
    const text = section(readFileSync(file, "utf8"), anchor);
    if (text === undefined) {
      throw new Error(`${filePath}: no heading #${anchor} in ${target}`);
    }
    // The links of the text are relative to its own file.
    return text.replace(/\]\(([^)\s]+)\)/g, (link, url: string) =>
      isRelative(url)
        ? `](${path.relative(page, path.resolve(path.dirname(file), url))})`
        : link,
    );
  });
}

// Changes when an included file changes.
export function includedHash(): string {
  const hash = createHash("sha256");
  for (const file of included) hash.update(readFileSync(path.join(root, file)));
  return hash.digest("hex");
}

function section(markdown: string, anchor?: string): string | undefined {
  const lines = markdown.split("\n");
  let fenced = false;
  let start: number | undefined;
  let level = 0;
  for (const [i, line] of lines.entries()) {
    if (/^\s*```/.test(line)) fenced = !fenced;
    const heading = fenced ? null : /^(#+) (.+)$/.exec(line);
    if (!heading) continue;
    if (start !== undefined) {
      if (anchor && heading[1].length <= level) {
        return lines.slice(start, i).join("\n").trim();
      }
    } else if (anchor ? slug(heading[2]) === anchor : heading[1] === "#") {
      start = i + 1;
      level = heading[1].length;
    }
  }
  return start === undefined ? undefined : lines.slice(start).join("\n").trim();
}
