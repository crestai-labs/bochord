import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DocTree } from "@/components/browse/doc-tree";
import { FavoritesList } from "@/components/browse/favorites-list";
import { docSidebarStore } from "@/lib/doc-prefs";

// DocSidebar is the tree of documents at the left of an open document, so
// that the reader goes from one document to the next without the folder
// page. A closed one leaves a button that opens it. A narrow screen has no
// room for it.
export function DocSidebar({ docId }: { docId: string }) {
  const open = docSidebarStore.useStore();
  if (!open)
    return (
      <div className="hidden shrink-0 border-r border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 lg:block dark:border-white/10">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-[var(--color-fg-muted)]"
          aria-label="Show documents"
          tooltip="Show documents"
          onClick={() => docSidebarStore.write(true)}
        >
          <PanelLeftOpen className="h-4 w-4" />
        </Button>
      </div>
    );
  return (
    <aside
      aria-label="Documents"
      className="hidden w-[272px] shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] lg:flex dark:border-white/10"
    >
      {/* The button stands over the first heading of the list. */}
      <div className="pointer-events-none relative z-10 flex h-9 shrink-0 items-center justify-end pr-1.5 [&>*]:pointer-events-auto">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-[var(--color-fg-muted)]"
          aria-label="Hide documents"
          tooltip="Hide documents"
          onClick={() => docSidebarStore.write(false)}
        >
          <PanelLeftClose className="h-4 w-4" />
        </Button>
      </div>
      <div className="-mt-9 min-h-0 flex-1 overflow-y-auto px-1.5 pb-4">
        <FavoritesList
          heading={<SectionTitle>Favorites</SectionTitle>}
          className="mb-3"
        />
        <SectionTitle>Documents</SectionTitle>
        <DocTree currentId={docId} />
      </div>
    </aside>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <div className="flex h-9 items-center px-2.5 text-xs font-medium uppercase tracking-wide text-[var(--color-fg-muted)]">
      {children}
    </div>
  );
}
