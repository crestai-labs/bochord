import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DocTree } from "@/components/browse/doc-tree";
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
      <div className="flex h-11 shrink-0 items-center justify-between pl-4 pr-1.5">
        <span className="text-xs font-medium uppercase tracking-wide text-[var(--color-fg-muted)]">
          Documents
        </span>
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
      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-4">
        <DocTree currentId={docId} />
      </div>
    </aside>
  );
}
