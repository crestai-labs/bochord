import { createPersistentStore } from "@/lib/persistent-store";

// How wide a document shows: as its own styles lay it out, with the cap of
// its column raised to a wider one, or across the whole frame. Most documents
// cap their column and center it, which leaves wide margins on a wide screen.
export const DOC_WIDTHS = ["document", "medium", "wide", "full"] as const;
export type DocWidth = (typeof DOC_WIDTHS)[number];
export const docWidthStore = createPersistentStore<DocWidth>(
  "bochord:doc-width",
  "document",
  (parsed) => DOC_WIDTHS.find((w) => w === parsed) || "document",
);

// Whether the tree shows beside a document.
export const docSidebarStore = createPersistentStore<boolean>(
  "bochord:doc-sidebar",
  true,
  (parsed) => parsed !== false,
);

// The folders that the reader closed in the tree beside a document. Every
// other folder is open.
export const closedFoldersStore = createPersistentStore<string[]>(
  "bochord:doc-tree-closed",
  [],
  (parsed) => (Array.isArray(parsed) ? parsed.map(String) : []),
);
