import type { FolderEntry } from "@/api";
import type { SortOrder } from "@/lib/view-mode";

// Names compare as people read them: "Chapter 2" comes before "Chapter 10".
const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

// The order of a folder's contents, as in most file browsers: folders before
// documents. Then the latest activity and the name, or the name only. Entries
// with no activity time come after those with one. Favorites keep their
// place.
export function sortEntries(entries: FolderEntry[], order: SortOrder = "recent") {
  const name = (e: FolderEntry) => e.folder?.title || e.document?.title || "";
  const recent = (a: FolderEntry, b: FolderEntry) =>
    Number(!!b.last_active) - Number(!!a.last_active) ||
    (b.last_active || "").localeCompare(a.last_active || "");
  return [...entries].sort(
    (a, b) =>
      Number(b.type === "folder") - Number(a.type === "folder") ||
      (order === "recent" && recent(a, b)) ||
      byName.compare(name(a), name(b)),
  );
}
