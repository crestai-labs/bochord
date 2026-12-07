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
import { canManageProject, folderTitle } from "@/lib/constants";
import { errorMessage } from "@/lib/errors";
import { principalLabel } from "@/lib/principals";
import { queryKeys } from "@/lib/queryKeys";
import { ShareSheet } from "@/pages/doc-share-sheet";
import { ENTRY_ROW, EntryName, EntryTable, WIDE_ONLY } from "./entry-table";
import { FavoriteMark } from "./favorite-button";
import { useToggleFavorite } from "./use-resource-actions";
import { t, useT } from "@/i18n";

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
  const t = useT();
  return (
    <EntryTable
      columns={[
        t("browse.colName"),
        t("browse.colMembers"),
        t("browse.colDocuments"),
        t("browse.colUpdated"),
        "",
      ]}
      widths={{ [t("browse.colMembers")]: "w-32", [t("browse.colDocuments")]: "w-28" }}
      wideOnly={[
        t("browse.colMembers"),
        t("browse.colDocuments"),
        t("browse.colUpdated"),
      ]}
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
  return p.everyone ? t("browse.everyone") : String(p.members);
}

function ProjectRow({ project, favorite }: { project: Project; favorite?: boolean }) {
  const t = useT();
  const documents = t("browse.documentCount", { count: project.documents });
  return (
    <tr className={cn("group border-t transition-colors", ENTRY_ROW)}>
      <td className="px-4 py-3">
        <EntryName
          to={`/app/folders/${project.id}`}
          folder
          title={folderTitle(project)}
        >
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
  const t = useT();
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
            aria-label={t("browse.actionsFor", { title: folderTitle(project) })}
            className="text-[var(--color-fg-muted)]"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownTrigger>
        <DropdownContent align="end">
          {admin ? (
            <>
              <DropdownItem onSelect={() => setMembersOpen(true)}>
                <Users className="h-4 w-4" /> {t("browse.members")}
              </DropdownItem>
              <DropdownItem onSelect={() => setSettingsOpen(true)}>
                <Settings className="h-4 w-4" /> {t("browse.settings")}
              </DropdownItem>
            </>
          ) : null}
          <DropdownItem
            disabled={toggleFavorite.isPending}
            onSelect={() => toggleFavorite.mutate(!isFavorite)}
          >
            <Star className="h-4 w-4" />{" "}
            {isFavorite ? t("browse.removeFavorite") : t("browse.addFavorite")}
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
          <DialogTitle>{t("browse.projectSettings")}</DialogTitle>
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
  const t = useT();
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
      toast.success(t("browse.renamedTo", { name: title }));
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e, t("browse.renameFailed"))),
  });
  const transfer = useMutation({
    mutationFn: (address: string) => api.transferProject(project.id, address),
    onSuccess: (_, address) => {
      refresh();
      toast.success(t("browse.transferred", { address, title: project.title }));
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e, t("browse.transferFailed"))),
  });
  const del = useMutation({
    mutationFn: () => api.deleteFolder(project.id),
    onSuccess: () => {
      toast.success(t("browse.deletedProject", { title: project.title }));
      qc.invalidateQueries({ queryKey: queryKeys.foldersAll() });
      qc.invalidateQueries({ queryKey: queryKeys.favorites() });
      qc.removeQueries({ queryKey: queryKeys.folder(project.id) });
      onClose();
      if (onDeleted) onDeleted();
      else nav("/app/documents");
    },
    onError: (e) => toast.error(errorMessage(e, t("browse.deleteFailed"))),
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
        <Field label={t("browse.name")}>
          <Input
            aria-label={t("browse.projectName")}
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
            {t("browse.rename")}
          </Button>
        </div>
      </form>
      <section className="space-y-2">
        <h3 className="text-sm font-medium">{t("browse.owner")}</h3>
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
              aria-label={t("browse.newOwnerEmail")}
              placeholder={t("browse.newOwnerEmail")}
              value={newOwner}
              onChange={(e) => setNewOwner(e.target.value)}
            />
            <p className="text-xs text-[var(--color-fg-muted)]">
              {t("browse.newOwnerHint")}
            </p>
            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                variant="outline"
                disabled={!newOwner.trim()}
                busy={transfer.isPending}
              >
                {t("browse.transferOwnership")}
              </Button>
            </div>
          </form>
        ) : null}
      </section>
      <section className="space-y-2">
        <h3 className="text-sm font-medium">{t("browse.deleteProject")}</h3>
        <p className="text-xs text-[var(--color-fg-muted)]">
          {hasDocuments
            ? t("browse.projectHasDocuments")
            : t("browse.projectDeleteDescription")}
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
            {t("browse.deleteProject")}
          </Button>
        </div>
      </section>
      <DeleteDocumentDialog
        title={project.title}
        description={t("browse.projectDeleteDescription")}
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
