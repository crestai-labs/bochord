import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, FileText, Folder as FolderIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/misc";
import { LoadErrorLine } from "@/components/error-state";
import { api, docID, docTitle, type FolderEntry } from "@/api";
import { cn } from "@/lib/cn";
import { closedFoldersStore } from "@/lib/doc-prefs";
import { queryKeys } from "@/lib/queryKeys";
import { folderSortStore } from "@/lib/view-mode";
import { sortEntries } from "./sort-entries";

// The tree beside a document: the projects, and every folder and document in
// them that the reader can open, with the open document marked. Each folder
// loads its own contents, and stays open until the reader closes it.
export function DocTree({ currentId }: { currentId?: string }) {
  return (
    <nav aria-label="Projects" className="text-sm">
      <TreeLevel currentId={currentId} depth={0} />
    </nav>
  );
}

function TreeLevel({
  folderId,
  title,
  currentId,
  depth,
}: {
  folderId?: string;
  title?: string;
  currentId?: string;
  depth: number;
}) {
  const contents = useQuery({
    queryKey: queryKeys.folders(folderId),
    queryFn: () => api.listFolders(folderId),
    // The tree shows the error in the folder's place.
    meta: { suppressGlobalError: true },
  });
  // The top level lists its folders only, so its documents come from the
  // list of all documents: those of its first page that are in no folder.
  const loose = useQuery({
    queryKey: [...queryKeys.documents(), "tree"],
    queryFn: () => api.listDocuments(),
    enabled: !folderId,
    meta: { suppressGlobalError: true },
  });
  const order = folderSortStore.useStore()[folderId || ""];
  const pad = { paddingLeft: 8 + depth * 14 + 20 };
  if (!contents.data)
    return contents.isError ? (
      <div style={pad}>
        <LoadErrorLine query={contents} className="py-1 pr-1">
          Could not load {title ? `“${title}”` : "the documents"}.
        </LoadErrorLine>
      </div>
    ) : (
      <div style={pad}>
        <Skeleton className="my-2 h-4 w-32" />
      </div>
    );
  const items: FolderEntry[] = [
    ...contents.data.items,
    ...(folderId ? [] : loose.data?.items || [])
      .filter((d) => !d.parent_folder_id)
      .map((d) => ({
        type: "document" as const,
        document: d,
        last_active: d.updated_at,
      })),
  ];
  if (!items.length)
    return depth ? (
      <p className="py-1.5 text-xs text-[var(--color-fg-muted)]" style={pad}>
        Empty
      </p>
    ) : null;
  return (
    <ul>
      {sortEntries(items, order).map((entry) => (
        <TreeNode
          key={entry.folder?.id || entry.document?.id}
          entry={entry}
          currentId={currentId}
          depth={depth}
        />
      ))}
    </ul>
  );
}

const ROW =
  "flex min-h-8 items-center gap-1.5 rounded-md pr-2 text-[var(--color-fg-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-fg)]";

function TreeNode({
  entry,
  currentId,
  depth,
}: {
  entry: FolderEntry;
  currentId?: string;
  depth: number;
}) {
  const folder = entry.type === "folder" ? entry.folder : undefined;
  const doc = entry.document;
  const closed = closedFoldersStore.useStore();
  const row = useRef<HTMLAnchorElement>(null);
  const id = folder ? folder.id : doc ? docID(doc) : "";
  const current = !folder && id === currentId;
  // The open document shows without a scroll of the tree by the reader.
  useEffect(() => {
    if (current) row.current?.scrollIntoView?.({ block: "nearest" });
  }, [current]);
  if (!folder && !doc) return null;
  const title = folder ? folder.title : docTitle(doc!);
  const pad = { paddingLeft: 8 + depth * 14 };

  if (!folder)
    return (
      <li>
        <Link
          ref={row}
          to={`/app/d/${id}`}
          title={title}
          aria-current={current ? "page" : undefined}
          style={pad}
          className={cn(
            ROW,
            "aria-[current]:bg-[var(--color-surface-muted)] aria-[current]:font-medium aria-[current]:text-[var(--color-fg)]",
          )}
        >
          <span className="w-4 shrink-0" />
          <FileText className="h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 truncate">{title}</span>
        </Link>
      </li>
    );

  const open = !closed.includes(id);
  return (
    <li>
      <div style={pad} className={ROW}>
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${open ? "Collapse" : "Expand"} ${title}`}
          onClick={() =>
            closedFoldersStore.write(
              open ? [...closed, id] : closed.filter((c) => c !== id),
            )
          }
          className="flex h-6 w-4 shrink-0 items-center justify-center rounded hover:text-[var(--color-fg)]"
        >
          <ChevronRight
            className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-90")}
          />
        </button>
        <Link
          to={`/app/folders/${id}`}
          title={title}
          className="flex min-w-0 flex-1 items-center gap-1.5 py-1 hover:underline"
        >
          <FolderIcon className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" />
          <span className="min-w-0 truncate">{title}</span>
        </Link>
      </div>
      {open ? (
        <TreeLevel
          folderId={id}
          title={title}
          currentId={currentId}
          depth={depth + 1}
        />
      ) : null}
    </li>
  );
}
