import { PanelLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DocTree } from "@/components/browse/doc-tree";
import { FavoritesList } from "@/components/browse/favorites-list";
import { docSidebarStore } from "@/lib/doc-prefs";

// DocSidebar is the list at the left of an open document: the reader's
// favorites, and the tree of every document that they can open. They go from
// one document to the next without the folder page. A narrow screen has no
// room for it.
export function DocSidebar({ docId }: { docId: string }) {
  if (!docSidebarStore.useStore()) return null;
  return (
    <aside
      aria-label="Documents"
      className="hidden w-[272px] shrink-0 overflow-y-auto border-r border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 pb-4 pt-1 lg:block dark:border-white/10"
    >
      <FavoritesList
        heading={<SectionTitle>Favorites</SectionTitle>}
        className="mb-3"
      />
      <SectionTitle>Documents</SectionTitle>
      <DocTree currentId={docId} />
    </aside>
  );
}

// DocSidebarToggle shows and hides the sidebar, from the bar of the document.
export function DocSidebarToggle() {
  const open = docSidebarStore.useStore();
  return (
    <Button
      variant="chrome"
      size="icon-sm"
      aria-label="Documents"
      aria-expanded={open}
      tooltip={open ? "Hide the documents" : "Show the documents"}
      className="hidden shrink-0 lg:inline-flex"
      onClick={() => docSidebarStore.write(!open)}
    >
      <PanelLeft className="size-4" />
    </Button>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <div className="flex h-9 items-center px-2.5 text-xs font-medium uppercase tracking-wide text-[var(--color-fg-muted)]">
      {children}
    </div>
  );
}
