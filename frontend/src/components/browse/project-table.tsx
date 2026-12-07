import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { MoreHorizontal, Settings, Star, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
} from "@/components/ui/dropdown";
import { Sheet } from "@/components/ui/sheet";
import { RelativeTime } from "@/components/ui/relative-time";
import { DeleteDocumentDialog } from "@/components/delete-document-dialog";
import { api, type Principal, type Project } from "@/api";
import { cn } from "@/lib/cn";
import { canManageProject } from "@/lib/constants";
import { errorMessage } from "@/lib/errors";
import { principalLabel } from "@/lib/principals";
import { queryKeys } from "@/lib/queryKeys";
import { ShareSheet } from "@/pages/doc-share-sheet";
import { ENTRY_ROW, EntryName, EntryTable, WIDE_ONLY } from "./entry-table";
import { FavoriteMark } from "./favorite-button";
import { useToggleFavorite } from "./use-resource-actions";

const PROJECT_DELETE_DESCRIPTION =
  "This deletes the project and its folders. Move or delete its documents first.";

// The list of projects: the name, the members, the documents in it and the
// last change, with a menu of what the reader may do. Members and Settings
// are for an admin.
export function ProjectTable({
  projects,
  favoriteIds,
}: {
  projects: Project[];
  favoriteIds?: Set<string>;
}) {
  return (
    <EntryTable
      columns={["Name", "Members", "Documents", "Updated", ""]}
      widths={{ Members: "w-32", Documents: "w-28" }}
      wideOnly={["Members", "Documents", "Updated"]}
    >
      {projects.map((p) => (
        <ProjectRow key={p.id} project={p} favorite={favoriteIds?.has(p.id)} />
      ))}
    </EntryTable>
  );
}

// membersLabel is the number of members, or Everyone when everyone on the
// server has access.
function membersLabel(p: Pick<Project, "members" | "everyone">) {
  return p.everyone ? "Everyone" : String(p.members);
}

function ProjectRow({ project, favorite }: { project: Project; favorite?: boolean }) {
  const documents = `${project.documents} ${project.documents === 1 ? "document" : "documents"}`;
  return (
    <tr className={cn("group border-t transition-colors", ENTRY_ROW)}>
      <td className="px-4 py-3">
        <EntryName to={`/app/folders/${project.id}`} folder title={project.title}>
          {favorite && <FavoriteMark />}
        </EntryName>
        {/* Narrow screens hide the other columns and show them here. */}
        <div className="mt-0.5 truncate pl-6 text-xs text-[var(--color-fg-muted)] sm:hidden">
          {membersLabel(project)} · {documents}
          {project.last_updated && (
            <>
              {" · "}
              <RelativeTime iso={project.last_updated} />
            </>
          )}
        </div>
      </td>
      <td className={cn("px-4 py-3 text-[var(--color-fg-muted)]", WIDE_ONLY)}>
        {membersLabel(project)}
      </td>
      <td
        className={cn("px-4 py-3 tabular-nums text-[var(--color-fg-muted)]", WIDE_ONLY)}
      >
        {project.documents}
      </td>
      <td
        className={cn(
          "whitespace-nowrap px-4 py-3 text-[var(--color-fg-muted)]",
          WIDE_ONLY,
        )}
      >
        <RelativeTime iso={project.last_updated} />
      </td>
      <td className="px-2 py-3 text-right">
        <ProjectMenu project={project} favorite={favorite} />
      </td>
    </tr>
  );
}

// The menu of a project. Its dialogs render outside the menu, which closes
// when the window loses focus.
export function ProjectMenu({
  project,
  favorite,
}: {
  project: Pick<Project, "id" | "title" | "role" | "owner"> & { documents?: number };
  favorite?: boolean;
}) {
  const [membersOpen, setMembersOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { isFavorite, toggleFavorite } = useToggleFavorite(
    "folder",
    project.id,
    favorite,
  );
  const admin = canManageProject(project.role);
  return (
    <>
      <Dropdown>
        <DropdownTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Actions for ${project.title}`}
            className="text-[var(--color-fg-muted)]"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownTrigger>
        <DropdownContent align="end">
          {admin ? (
            <>
              <DropdownItem onSelect={() => setMembersOpen(true)}>
                <Users className="h-4 w-4" /> Members
              </DropdownItem>
              <DropdownItem onSelect={() => setSettingsOpen(true)}>
                <Settings className="h-4 w-4" /> Settings
              </DropdownItem>
            </>
          ) : null}
          <DropdownItem
            disabled={toggleFavorite.isPending}
            onSelect={() => toggleFavorite.mutate(!isFavorite)}
          >
            <Star className="h-4 w-4" />{" "}
            {isFavorite ? "Remove from favorites" : "Add to favorites"}
          </DropdownItem>
        </DropdownContent>
      </Dropdown>
      {admin ? (
        <>
          <Sheet open={membersOpen} onOpenChange={setMembersOpen}>
            {membersOpen ? (
              <ShareSheet
                resourceType="folder"
                resourceId={project.id}
                canManageAccess
                project
              />
            ) : null}
          </Sheet>
          <ProjectSettingsDialog
            open={settingsOpen}
            onOpenChange={setSettingsOpen}
            project={project}
          />
        </>
      ) : null}
    </>
  );
}

// The settings of a project, for an admin: its name, its owner (which only
// the owner changes), and its delete.
export function ProjectSettingsDialog({
  open,
  onOpenChange,
  project,
  onDeleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Pick<Project, "id" | "title" | "role" | "owner"> & { documents?: number };
  onDeleted?: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Project settings</DialogTitle>
          <DialogDescription>{project.title}</DialogDescription>
        </DialogHeader>
        {open ? (
          <ProjectSettingsForm
            project={project}
            onClose={() => onOpenChange(false)}
            onDeleted={onDeleted}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ProjectSettingsForm({
  project,
  onClose,
  onDeleted,
}: {
  project: Pick<Project, "id" | "title" | "role" | "owner"> & { documents?: number };
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const [name, setName] = useState(project.title);
  const [newOwner, setNewOwner] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const refresh = () => {
    qc.invalidateQueries({ queryKey: queryKeys.foldersAll() });
    qc.invalidateQueries({ queryKey: queryKeys.folder(project.id) });
    qc.invalidateQueries({ queryKey: queryKeys.folderAccess(project.id) });
  };
  const rename = useMutation({
    mutationFn: (title: string) => api.updateFolder(project.id, title),
    onSuccess: (_, title) => {
      refresh();
      toast.success(`Renamed to “${title}”.`);
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e, "Rename failed")),
  });
  const transfer = useMutation({
    mutationFn: (address: string) => api.transferProject(project.id, address),
    onSuccess: (_, address) => {
      refresh();
      toast.success(`${address} owns “${project.title}” now. You are an editor.`);
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e, "Transfer failed")),
  });
  const del = useMutation({
    mutationFn: () => api.deleteFolder(project.id),
    onSuccess: () => {
      toast.success(`Deleted project “${project.title}”.`);
      qc.invalidateQueries({ queryKey: queryKeys.foldersAll() });
      qc.invalidateQueries({ queryKey: queryKeys.favorites() });
      qc.removeQueries({ queryKey: queryKeys.folder(project.id) });
      onClose();
      if (onDeleted) onDeleted();
      else nav("/app/documents");
    },
    onError: (e) => toast.error(errorMessage(e, "Delete failed")),
  });
  const title = name.trim();
  const hasDocuments = (project.documents ?? 0) > 0;
  return (
    <div className="space-y-6">
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (title && title !== project.title && !rename.isPending)
            rename.mutate(title);
        }}
      >
        <Field label="Name">
          <Input
            aria-label="Project name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <div className="flex justify-end">
          <Button
            type="submit"
            size="sm"
            disabled={!title || title === project.title}
            busy={rename.isPending}
          >
            Rename
          </Button>
        </div>
      </form>
      <section className="space-y-2">
        <h3 className="text-sm font-medium">Owner</h3>
        <p className="text-sm text-[var(--color-fg-muted)]">
          {ownerLabel(project.owner)}
        </p>
        {project.role === "owner" ? (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (newOwner.trim() && !transfer.isPending)
                transfer.mutate(newOwner.trim());
            }}
          >
            <Input
              aria-label="Email of the new owner"
              placeholder="Email of the new owner"
              value={newOwner}
              onChange={(e) => setNewOwner(e.target.value)}
            />
            <p className="text-xs text-[var(--color-fg-muted)]">
              They must have signed in once. You stay as an editor.
            </p>
            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                variant="outline"
                disabled={!newOwner.trim()}
                busy={transfer.isPending}
              >
                Transfer ownership
              </Button>
            </div>
          </form>
        ) : null}
      </section>
      <section className="space-y-2">
        <h3 className="text-sm font-medium">Delete project</h3>
        <p className="text-xs text-[var(--color-fg-muted)]">
          {hasDocuments
            ? "The project has documents. Move or delete them first."
            : PROJECT_DELETE_DESCRIPTION}
        </p>
        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="text-[var(--color-danger)]"
            disabled={hasDocuments}
            busy={del.isPending}
            onClick={() => setDeleteOpen(true)}
          >
            Delete project
          </Button>
        </div>
      </section>
      <DeleteDocumentDialog
        title={project.title}
        description={PROJECT_DELETE_DESCRIPTION}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onConfirm={() => del.mutate()}
      />
    </div>
  );
}

function ownerLabel(owner?: Principal) {
  const label = principalLabel(owner);
  return owner?.email && owner.email !== label ? `${label} (${owner.email})` : label;
}
