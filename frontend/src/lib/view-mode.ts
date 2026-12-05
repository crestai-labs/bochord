import { createPersistentStore } from "@/lib/persistent-store";

export type ViewMode = "list" | "gallery";
export const viewModeStore = createPersistentStore<ViewMode>(
  "bochord:view-mode",
  "gallery",
);

// A folder page shows what is under it as a tree, unless the reader picks one
// of the views of the Documents page.
export type FolderViewMode = ViewMode | "tree";
export const folderViewModeStore = createPersistentStore<FolderViewMode>(
  "bochord:folder-view-mode",
  "tree",
);

// The order of each folder that the reader sorts by the latest activity.
// Other folders, and the top level, show their entries by name, so that an
// entry keeps its place and numbered documents read in order.
export type SortOrder = "recent" | "name";
export const folderSortStore = createPersistentStore<Record<string, SortOrder>>(
  "bochord:folder-sort",
  {},
  (parsed) =>
    parsed && typeof parsed === "object" ? (parsed as Record<string, SortOrder>) : {},
);
