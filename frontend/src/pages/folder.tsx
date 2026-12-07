import { useMemo, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "@/lib/errors";
import { useTitle } from "@/lib/use-title";
import {
  ChevronRight,
  Folder as FolderIcon,
  FolderInput,
  KeyRound,
  Link2,
  MoreHorizontal,
  Pencil,
  Plus,
  Settings,
  Trash2,
  Users,
} from "lucide-react";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Skeleton, EmptyState } from "@/components/ui/misc";
import {
  ErrorState,
  LoadError,
  LoadErrorLine,
  PageError,
} from "@/components/error-state";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
} from "@/components/ui/dropdown";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { api, type FolderEntry } from "@/api";
import { canManageProject } from "@/lib/constants";
import { ProjectSettingsDialog } from "@/components/browse/project-table";
import { queryKeys } from "@/lib/queryKeys";
import { samePrincipal } from "@/lib/principals";
import { folderSortStore, folderViewModeStore } from "@/lib/view-mode";
import { ShareSheet } from "@/pages/doc-share-sheet";
import { Sheet, SheetTrigger } from "@/components/ui/sheet";
import { DRAG_TYPE, type ActiveDrag } from "@/components/browse/drag";
import { BrowseDragOverlay } from "@/components/browse/drag-overlay";
import { UnifiedGrid } from "@/components/browse/unified-grid";
import { UnifiedTable } from "@/components/browse/unified-table";
import { FolderTree } from "@/components/browse/folder-tree";
import {
  FolderViewModeToggle,
  SortOrderToggle,
} from "@/components/browse/view-mode-toggle";
import {
  AccessWarningDialog,
  NewFolderDialog,
  RenameFolderDialog,
} from "@/components/browse/dialogs";
import { MoveDialog } from "@/components/browse/move-dialog";
import {
  FOLDER_DELETE_DESCRIPTION,
  useMoveResource,
} from "@/components/browse/use-resource-actions";
import {
  UploadBackupDialog,
  UploadBackupMenuItem,
} from "@/components/browse/upload-backup";
import { sortEntries } from "@/components/browse/sort-entries";
import { useBridgeHost } from "./use-bridge-host";
import { useDocumentEvents } from "./use-document-stream";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";

// The route keeps the same element when only :id changes, so the key remounts
// the page, and no dialog or late response carries over to another folder.
export function FolderPage() {
  const { id = "" } = useParams();
  return <FolderView key={id} id={id} />;
}

function FolderView({ id }: { id: string }) {
  const nav = useNavigate();
  const qc = useQueryClient();

  const folder = useQuery({
    queryKey: queryKeys.folder(id),
    queryFn: () => api.getFolder(id),
    enabled: !!id,
    meta: { suppressGlobalError: true },
  });
  const contents = useQuery({
    queryKey: queryKeys.folders(id),
    queryFn: () => api.listFolders(id),
    enabled: !!id,
    meta: { suppressGlobalError: true },
  });
  const favorites = useQuery({
    queryKey: queryKeys.favorites(),
    queryFn: api.listFavorites,
  });
  const me = useQuery({ queryKey: queryKeys.me(), queryFn: api.me });
  const isOwner = samePrincipal(me.data?.principal, folder.data?.owner);
  // As for a document, the grants are asked for once the folder loads.
  const access = useQuery({
    queryKey: queryKeys.folderAccess(id),
    queryFn: () => api.folderAccess(id),
    enabled: !!folder.data && !!me.data?.principal && !isOwner,
    staleTime: 30_000,
  });
  const currentRole = isOwner ? "owner" : access.data?.current_role;
  // A project, a folder at the top, is shared as its members, by its admins.
  const isProject = !!folder.data && !folder.data.parent_folder_id;
  // My project takes no members, and keeps its name: it has no settings.
  const personal = !!folder.data?.personal;
  const isAdmin = isProject && !personal && canManageProject(currentRole);

  const viewMode = folderViewModeStore.useStore();
  useTitle(folder.data?.title || "Folder");

  const favoriteIds = useMemo(
    () => new Set((favorites.data?.items || []).map((p) => p.resource_id)),
    [favorites.data],
  );

  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // A toast names the folder, so that it reaches a reader who left. Only a
  // page that is still open closes its dialog or leaves.
  const delFolder = useMutation({
    mutationFn: () => api.deleteFolder(id),
    onSuccess: () => {
      toast.success(`Deleted folder “${folder.data?.title}”.`);
      qc.invalidateQueries({ queryKey: queryKeys.foldersAll() });
      qc.invalidateQueries({ queryKey: queryKeys.documents() });
      qc.invalidateQueries({ queryKey: queryKeys.favorites() });
      qc.removeQueries({ queryKey: queryKeys.folder(id) });
    },
    onError: (e) => toast.error(errorMessage(e, "Delete failed")),
  });

  const [activeDrag, setActiveDrag] = useState<ActiveDrag | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );
  const { move, warning, clearWarning } = useMoveResource();

  if (folder.isLoading || contents.isLoading) {
    return (
      <Page>
        <Skeleton className="mb-3 h-9 w-48" />
        <Skeleton className="h-64 w-full" />
      </Page>
    );
  }
  if (folder.error)
    return (
      <Page>
        <PageError
          error={folder.error}
          what="folder"
          denied={<FolderAccessDenied />}
          retry={folder}
        />
      </Page>
    );

  const f = folder.data!;
  const items = contents.data?.items || [];
  const readme = items.find(
    (entry) => entry.type === "document" && entry.document?.title === "README.html",
  )?.document;
  const visibleItems = readme
    ? items.filter((entry) => entry.document?.id !== readme.id)
    : items;
  const breadcrumbs = f.ancestors || [];

  function handleDragStart(event: DragStartEvent) {
    const raw = event.active.id as string;
    const [type, did] = raw.split(":", 2);
    const entry = items.find((e) =>
      type === DRAG_TYPE.folder ? e.folder?.id === did : e.document?.id === did,
    );
    const title =
      type === DRAG_TYPE.folder
        ? entry?.folder?.title || "Folder"
        : entry?.document?.title || "Document";
    setActiveDrag({ type, id: did, title });
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveDrag(null);
    const { active, over } = event;
    if (!over) return;
    const [dragType, dragId] = (active.id as string).split(":", 2);
    const targetFolderId = (over.id as string).replace("drop:", "");
    if (dragType === DRAG_TYPE.folder && dragId === targetFolderId) return;
    if (targetFolderId === id) return;
    move.mutate({
      type: dragType === DRAG_TYPE.folder ? "folder" : "document",
      id: dragId,
      from: id,
      to: targetFolderId,
      toTitle: [
        ...breadcrumbs,
        ...items.flatMap((e) => (e.folder ? [e.folder] : [])),
      ].find((f) => f.id === targetFolderId)?.title,
    });
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <Page>
        {/* Breadcrumbs */}
        {/* The negative margin lines up the first crumb's text with the title. */}
        <nav className="-ml-1.5 mb-4 flex min-w-0 items-center gap-1 overflow-x-auto whitespace-nowrap text-sm text-[var(--color-fg-muted)]">
          {/* A document lives in a project, so the top takes no drop. */}
          <Link to="/app/documents" className="rounded px-1.5 py-0.5 hover:underline">
            Projects
          </Link>
          {breadcrumbs.map((b) => (
            <span key={b.id} className="flex shrink-0 items-center gap-1">
              <ChevronRight className="h-3 w-3" />
              <DroppableBreadcrumb
                dropId={`drop:${b.id}`}
                to={`/app/folders/${b.id}`}
                label={b.title}
                isDragging={!!activeDrag}
              />
            </span>
          ))}
          <ChevronRight className="h-3 w-3" />
          <span className="shrink-0 font-medium text-[var(--color-fg)]">{f.title}</span>
        </nav>

        {/* Header */}
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[var(--color-accent-muted)] text-[var(--color-accent)]">
              <FolderIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="enter truncate text-xl font-semibold tracking-[-0.01em] md:text-2xl">
                {f.title}
              </h1>
              <p className="truncate text-sm text-[var(--color-fg-muted)]">
                {personal
                  ? "Only you see it. Share a document to show it to others."
                  : `${isProject ? "Project · " : ""}${f.owner?.name || f.owner?.email || ""}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SortOrderToggle folderId={id} />
            <FolderViewModeToggle />
            <Button
              variant="outline"
              size="md"
              onClick={() => setNewFolderOpen(true)}
              aria-label="New subfolder"
              className="shrink-0 px-3 sm:px-4"
            >
              <Plus className="h-3.5 w-3.5 sm:mr-1.5" />
              <span className="hidden sm:inline">New subfolder</span>
            </Button>
            {/* Access is given on a project, by its admins. */}
            {isAdmin ? (
              <Sheet>
                <SheetTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Project members"
                    className="shrink-0 px-2.5 sm:px-3"
                  >
                    <Users className="h-3.5 w-3.5 sm:mr-1.5" />
                    <span className="hidden sm:inline">Members</span>
                  </Button>
                </SheetTrigger>
                <ShareSheet
                  resourceType="folder"
                  resourceId={id}
                  canManageAccess
                  project
                />
              </Sheet>
            ) : null}
            <Dropdown>
              <DropdownTrigger asChild>
                <Button variant="outline" size="icon" aria-label="More folder actions">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownTrigger>
              <DropdownContent>
                {isProject ? (
                  isAdmin ? (
                    <DropdownItem onSelect={() => setSettingsOpen(true)}>
                      <Settings className="h-4 w-4" /> Settings
                    </DropdownItem>
                  ) : null
                ) : (
                  <DropdownItem onSelect={() => setRenameOpen(true)}>
                    <Pencil className="h-4 w-4" /> Rename
                  </DropdownItem>
                )}
                <DropdownItem onSelect={() => setNewFolderOpen(true)}>
                  <Plus className="h-4 w-4" /> New subfolder
                </DropdownItem>
                <UploadBackupMenuItem onSelect={() => setUploadOpen(true)} />
                {/* A project stays at the top, and its settings delete it. */}
                {isProject ? null : (
                  <>
                    <DropdownItem onSelect={() => setMoveOpen(true)}>
                      <FolderInput className="h-4 w-4" /> Move folder
                    </DropdownItem>
                    <DropdownItem
                      onSelect={() => window.setTimeout(() => setDeleteOpen(true), 0)}
                      className="text-[var(--color-danger)]"
                    >
                      <Trash2 className="h-4 w-4" /> Delete folder
                    </DropdownItem>
                  </>
                )}
              </DropdownContent>
            </Dropdown>
          </div>
        </div>

        <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogTitle>Delete "{f.title}"?</AlertDialogTitle>
            <AlertDialogDescription>{FOLDER_DELETE_DESCRIPTION}</AlertDialogDescription>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="danger"
                onClick={(e) => {
                  e.preventDefault();
                  delFolder.mutate(undefined, {
                    onSuccess: () => {
                      setDeleteOpen(false);
                      nav("/app/documents");
                    },
                  });
                }}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Contents */}
        {contents.isRefetchError ? (
          <LoadErrorLine boxed query={contents}>
            Could not refresh what is in this folder. It may be out of date.
          </LoadErrorLine>
        ) : null}
        {favorites.isError && visibleItems.length ? (
          <LoadErrorLine boxed query={favorites}>
            Could not load your favorites. The stars do not show.
          </LoadErrorLine>
        ) : null}
        {contents.error && !contents.data ? (
          <LoadError
            title="Could not load what is in this folder"
            error={contents.error}
            query={contents}
          />
        ) : visibleItems.length === 0 && !readme ? (
          <EmptyState
            icon={<FolderIcon className="h-5 w-5" />}
            title={isProject ? "Empty project" : "Empty folder"}
            description={
              <>
                Publish into it with {/* The command breaks only at its spaces. */}
                <code className="font-mono">
                  bochord docs create file.html{" "}
                  {personal ? (
                    <span className="whitespace-nowrap">--personal</span>
                  ) : (
                    <>
                      <span className="whitespace-nowrap">--folder-id</span> {id}
                    </>
                  )}
                </code>
                , or open a document and choose Move to folder in its More menu.
              </>
            }
            action={
              <Button variant="outline" onClick={() => setNewFolderOpen(true)}>
                <Plus className="h-4 w-4" /> New subfolder
              </Button>
            }
          />
        ) : (
          <FolderContents
            folderId={id}
            items={visibleItems}
            favoriteIds={favoriteIds}
          />
        )}
        {readme ? <FolderReadme document={readme} /> : null}

        {/* New subfolder dialog */}
        <NewFolderDialog
          open={newFolderOpen}
          onOpenChange={setNewFolderOpen}
          parentFolderId={id}
        />

        <RenameFolderDialog
          open={renameOpen}
          onOpenChange={setRenameOpen}
          id={id}
          title={f.title}
        />

        <MoveDialog
          open={moveOpen}
          onOpenChange={setMoveOpen}
          type="folder"
          id={id}
          title={f.title}
          parentId={f.parent_folder_id}
        />

        <UploadBackupDialog
          open={uploadOpen}
          onOpenChange={setUploadOpen}
          folderId={id}
        />

        {isAdmin ? (
          <ProjectSettingsDialog
            open={settingsOpen}
            onOpenChange={setSettingsOpen}
            project={{ id, title: f.title, role: currentRole || "", owner: f.owner }}
          />
        ) : null}

        <AccessWarningDialog warning={warning} onClose={clearWarning} />
      </Page>
      <BrowseDragOverlay activeDrag={activeDrag} viewMode={viewMode} />
    </DndContext>
  );
}

// Folders take no access requests, so the reader sends the link to the
// person who shared it.
function FolderAccessDenied() {
  const copyLink = () =>
    navigator.clipboard.writeText(window.location.href).then(
      () => toast.success("Folder link copied."),
      () => toast.error("Could not copy the folder link."),
    );
  return (
    <ErrorState
      title="You don't have access to this folder"
      description="Ask an admin of the project to add you. Copy the link to send with your request."
      icon={<KeyRound aria-hidden="true" className="h-5 w-5" />}
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={copyLink}>
            <Link2 className="h-4 w-4" /> Copy link
          </Button>
          <Button asChild variant="outline">
            <Link to="/app/documents">Go to projects</Link>
          </Button>
        </div>
      }
    />
  );
}

function FolderReadme({
  document,
}: {
  document: NonNullable<FolderEntry["document"]>;
}) {
  const token = useQuery({
    queryKey: ["folder-readme-render", document.id, document.current_version_id],
    queryFn: () => api.renderToken(document.id, document.current_version_id || ""),
    enabled: !!document.current_version_id,
    staleTime: 4 * 60_000,
  });
  // The README is a full document: it follows the theme and reads and
  // writes its KV state, live, like on the document page.
  const bridge = useBridgeHost(document.id, token.data?.url, {
    refresh: token.refetch,
  });
  useDocumentEvents(document.id, { kv: bridge.deliverKV });
  return (
    <section className="mt-8 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3">
        <div>
          <div className="text-sm font-semibold">README.html</div>
          <div className="text-xs text-[var(--color-fg-muted)]">Folder overview</div>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to={`/app/d/${document.id}`}>Open document</Link>
        </Button>
      </div>
      {token.error || bridge.failed ? (
        <LoadError
          title="Could not render README.html"
          error={token.error}
          query={token.error ? token : bridge.retry}
        />
      ) : bridge.frameSrc ? (
        <iframe
          ref={bridge.ref}
          title="Folder README"
          src={bridge.frameSrc}
          onLoad={bridge.onLoad}
          className="h-[min(70vh,760px)] w-full border-0"
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        />
      ) : (
        <div className="p-6 text-sm text-[var(--color-fg-muted)]">
          Preparing README.html…
        </div>
      )}
    </section>
  );
}

function FolderContents({
  folderId,
  items,
  favoriteIds,
}: {
  folderId: string;
  items: FolderEntry[];
  favoriteIds: Set<string>;
}) {
  const me = useQuery({ queryKey: queryKeys.me(), queryFn: api.me });
  const viewMode = folderViewModeStore.useStore();
  const order = folderSortStore.useStore()[folderId];

  const entries = sortEntries(items, order);

  return viewMode === "tree" ? (
    <FolderTree
      entries={entries}
      order={order}
      principal={me.data?.principal}
      favoriteIds={favoriteIds}
    />
  ) : viewMode === "list" ? (
    <UnifiedTable
      entries={entries}
      principal={me.data?.principal}
      favoriteIds={favoriteIds}
    />
  ) : (
    <UnifiedGrid entries={entries} favoriteIds={favoriteIds} />
  );
}

function DroppableBreadcrumb({
  dropId,
  to,
  label,
  isDragging,
}: {
  dropId: string;
  to: string;
  label: string;
  isDragging: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: dropId });
  return (
    <Link
      ref={setNodeRef}
      to={to}
      className={`rounded px-1.5 py-0.5 transition-colors hover:underline ${
        isDragging ? "ring-1 ring-[var(--color-border)] ring-dashed" : ""
      } ${isOver ? "bg-[var(--color-accent)]/15 ring-2 ring-[var(--color-accent)] font-medium text-[var(--color-accent)]" : ""}`}
    >
      {label}
    </Link>
  );
}
