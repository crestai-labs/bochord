import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Folder as FolderIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { RetryButton, Skeleton } from "@/components/ui/misc";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { api, type Folder } from "@/api";
import { useDebounced } from "@/lib/hooks";
import { queryKeys } from "@/lib/queryKeys";
import { AccessWarningDialog } from "./dialogs";
import { usePersonalProject } from "./use-personal-project";
import { useMoveResource, type ResourceType } from "./use-resource-actions";

// The keyboard way to do what drag and drop does: pick the folder that a
// document or folder moves to. The list shows the folders that the reader can
// edit, as only those take the move. A search finds more
// of them. The current place cannot be picked, and a folder does not list
// itself or a folder in it. A folder stays on its side of My project and the
// shared projects. A document that goes to another shared project shows to
// its members, so the reader confirms that move first.
export function MoveDialog({
  open,
  onOpenChange,
  type,
  id,
  title,
  parentId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: ResourceType;
  id: string;
  title: string;
  parentId?: string;
}) {
  const [query, setQuery] = useState("");
  const search = useDebounced(query.trim(), 250);
  const folders = useQuery({
    queryKey: [...queryKeys.folders(), "editor", search],
    queryFn: () => api.listFolders(undefined, undefined, search, "editor"),
    enabled: open,
    placeholderData: (prev) => prev,
  });
  const personal = usePersonalProject(open);
  // The folder that it is in, for the project that it leaves.
  const from = useQuery({
    queryKey: queryKeys.folder(parentId || ""),
    queryFn: () => api.getFolder(parentId!),
    enabled: open && !!parentId,
    meta: { suppressGlobalError: true },
  });
  const personalId = personal.data?.id;
  const fromProject = from.data ? projectOf(from.data).id : undefined;
  const { move, warning, clearWarning } = useMoveResource();
  const [confirm, setConfirm] = useState<Folder | null>(null);
  // A document lives in a project, so the top is no destination.
  const destinations = (folders.data?.items || []).flatMap(({ folder }) =>
    folder &&
    folder.id !== id &&
    !folder.ancestors?.some((a) => a.id === id) &&
    (type === "document" ||
      !fromProject ||
      (projectOf(folder).id === personalId) === (fromProject === personalId))
      ? [folder]
      : [],
  );
  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) setQuery("");
  };
  const moveTo = (d: Folder, confirmed = false) =>
    move.mutate(
      { type, id, from: parentId, to: d.id, toTitle: d.title, confirmed },
      { onSuccess: () => close(false) },
    );
  const pick = (d: Folder) => {
    const project = projectOf(d).id;
    if (type === "document" && project !== personalId && project !== fromProject)
      setConfirm(d);
    else moveTo(d);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent anchor="top">
          <DialogHeader>
            <DialogTitle>Move “{title}”</DialogTitle>
            <DialogDescription>Choose the folder to move it to.</DialogDescription>
          </DialogHeader>
          <Input
            type="search"
            aria-label="Search folders"
            placeholder="Search folders"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <ul aria-label="Folders" className="-mx-1 mt-3 max-h-72 overflow-y-auto p-1">
            {folders.isLoading ? (
              <li className="space-y-1">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </li>
            ) : folders.error ? (
              <li className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="flex-1">Could not load folders.</span>
                <RetryButton query={folders} variant="outline" size="sm" />
              </li>
            ) : (
              destinations.map((d) => {
                const current = d.id === parentId;
                // The path tells apart folders with the same title.
                const path = d.ancestors?.map((a) => a.title).join(" / ");
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      aria-label={[d.title, path && `in ${path}`, current && "current"]
                        .filter(Boolean)
                        .join(", ")}
                      disabled={current || move.isPending}
                      onClick={() => pick(d)}
                      className="wash-link flex min-h-10 w-full items-center gap-3 rounded-sm px-3 py-1.5 text-left text-sm disabled:pointer-events-none disabled:opacity-50"
                    >
                      <FolderIcon className="h-4 w-4 shrink-0 text-[var(--color-accent)]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{d.title}</span>
                        {path ? (
                          <span className="block truncate text-xs text-[var(--color-fg-muted)]">
                            {path}
                          </span>
                        ) : null}
                      </span>
                      {current && (
                        <span className="text-xs text-[var(--color-fg-muted)]">
                          Current
                        </span>
                      )}
                    </button>
                  </li>
                );
              })
            )}
            {folders.data?.has_more ? (
              <li className="px-3 py-2 text-sm text-[var(--color-fg-muted)]">
                Search to find more folders.
              </li>
            ) : null}
            {search && folders.isSuccess && destinations.length === 0 ? (
              <li className="px-3 py-2 text-sm text-[var(--color-fg-muted)]">
                No folders match “{search}”.
              </li>
            ) : null}
          </ul>
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!confirm} onOpenChange={(next) => !next && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogTitle>
            Show “{title}” to the members of “{confirm && projectOf(confirm).title}”?
          </AlertDialogTitle>
          <AlertDialogDescription>
            It moves to “{confirm?.title}”. Everyone who is a member of the project “
            {confirm && projectOf(confirm).title}” will be able to see it.
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirm) moveTo(confirm, true);
                setConfirm(null);
              }}
            >
              Move
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AccessWarningDialog warning={warning} onClose={clearWarning} />
    </>
  );
}

// projectOf is the project of a folder as the reader sees it: the first of
// its breadcrumbs, or the folder itself at the top.
function projectOf(f: Folder) {
  return f.ancestors?.[0] || f;
}
