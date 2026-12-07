import { Trash2 } from "lucide-react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { Button } from "@/components/ui/button";
import { Avatar, revealOnHover } from "@/components/ui/misc";
import { RelativeTime } from "@/components/ui/relative-time";
import { DeleteDocumentDialog } from "@/components/delete-document-dialog";
import { docID, docTitle, type FolderEntry, type Principal } from "@/api";
import { cn } from "@/lib/cn";
import { folderTitle } from "@/lib/constants";
import { principalColor, principalLabel, samePrincipal } from "@/lib/principals";
import { DRAG_TYPE } from "./drag";
import { ENTRY_ROW, EntryName, EntryTable, WIDE_ONLY } from "./entry-table";
import { AccessRequestMark } from "./access-request-mark";
import { FavoriteButton, FavoriteMark } from "./favorite-button";
import { SearchSnippet } from "./search-snippet";
import {
  FOLDER_DELETE_DESCRIPTION,
  useDeleteResource,
  type ResourceType,
} from "./use-resource-actions";
import { useT } from "@/i18n";

export function UnifiedTable({
  entries,
  principal,
  favoriteIds,
}: {
  entries: FolderEntry[];
  principal?: Principal;
  favoriteIds?: Set<string>;
}) {
  const t = useT();
  return (
    <EntryTable
      columns={[t("browse.colName"), t("browse.colOwner"), t("browse.colUpdated"), ""]}
      widths={{ [t("browse.colOwner")]: "w-64" }}
      wideOnly={[t("browse.colOwner"), t("browse.colUpdated")]}
    >
      {entries.map((e) => {
        if (e.type === "folder" && e.folder) {
          return (
            <DraggableEntryRow
              key={e.folder.id}
              type="folder"
              id={e.folder.id}
              title={folderTitle(e.folder)}
              owner={e.folder.owner}
              updated={e.last_active}
              canDelete={samePrincipal(principal, e.folder.owner)}
              favorite={favoriteIds?.has(e.folder.id)}
            />
          );
        }
        if (e.type === "document" && e.document) {
          return (
            <DraggableEntryRow
              key={docID(e.document)}
              type="document"
              id={docID(e.document)}
              title={docTitle(e.document)}
              owner={e.document.owner}
              updated={e.last_active}
              canDelete={samePrincipal(principal, e.document.owner)}
              favorite={favoriteIds?.has(docID(e.document))}
              snippet={e.document.snippet}
            />
          );
        }
        return null;
      })}
    </EntryTable>
  );
}

function DraggableEntryRow({
  type,
  id,
  title,
  owner,
  updated,
  canDelete,
  favorite,
  snippet,
}: {
  type: ResourceType;
  id: string;
  title: string;
  owner?: Principal;
  updated?: string;
  canDelete: boolean;
  favorite?: boolean;
  snippet?: string;
}) {
  const isFolder = type === "folder";
  const {
    attributes,
    listeners,
    setNodeRef: dragRef,
    isDragging,
  } = useDraggable({
    id: `${isFolder ? DRAG_TYPE.folder : DRAG_TYPE.document}:${id}`,
  });
  // Only folders accept drops; the droppable is disabled (and never attached)
  // for documents.
  const { setNodeRef: dropRef, isOver } = useDroppable({
    id: `drop:${id}`,
    disabled: !isFolder,
  });
  return (
    <tr
      ref={(node) => {
        dragRef(node);
        if (isFolder) dropRef(node);
      }}
      {...listeners}
      {...attributes}
      className={`group border-t transition-colors ${isOver ? "bg-[var(--color-accent)]/10 border-[var(--color-accent)]" : ENTRY_ROW} ${isDragging ? "opacity-40" : ""}`}
    >
      <td className="px-4 py-3">
        <EntryName
          to={isFolder ? `/app/folders/${id}` : `/app/d/${id}`}
          folder={isFolder}
          title={title}
        >
          {favorite && <FavoriteMark />}
          {isFolder ? null : <AccessRequestMark documentId={id} />}
        </EntryName>
        {/* Narrow screens hide the owner and time columns and show them here. */}
        <div className="mt-0.5 truncate pl-6 text-xs text-[var(--color-fg-muted)] sm:hidden">
          {principalLabel(owner)}
          {updated && (
            <>
              {" · "}
              <RelativeTime iso={updated} />
            </>
          )}
        </div>
        {snippet ? (
          <SearchSnippet text={snippet} className="mt-1 line-clamp-2 pl-6 text-xs" />
        ) : null}
      </td>
      <td className={cn("px-4 py-3", WIDE_ONLY)}>
        <OwnerCell owner={owner} />
      </td>
      <td
        className={cn(
          "whitespace-nowrap px-4 py-3 text-[var(--color-fg-muted)]",
          WIDE_ONLY,
        )}
      >
        <RelativeTime iso={updated} />
      </td>
      <td className="px-2 py-3">
        <EntryActions
          type={type}
          id={id}
          title={title}
          canDelete={canDelete}
          favorite={favorite}
        />
      </td>
    </tr>
  );
}

// The actions of a row: favorite, and delete for the owner. They show on hover or
// focus, and a press on them does not start a drag.
export function EntryActions({
  type,
  id,
  title,
  canDelete,
  favorite,
  className,
}: {
  type: ResourceType;
  id: string;
  title: string;
  canDelete: boolean;
  favorite?: boolean;
  className?: string;
}) {
  const t = useT();
  const isFolder = type === "folder";
  const del = useDeleteResource(type, id, title);
  return (
    <div
      className={cn("flex gap-0.5 transition-opacity", revealOnHover, className)}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <FavoriteButton
        resourceType={type}
        resourceId={id}
        favorite={favorite}
        className="cursor-pointer"
      />
      {canDelete && (
        <DeleteDocumentDialog
          title={title}
          description={isFolder ? t(FOLDER_DELETE_DESCRIPTION) : undefined}
          onConfirm={() => del.mutate()}
          trigger={
            <Button
              variant="ghost"
              size="icon"
              className="cursor-pointer text-[var(--color-fg-muted)] hover:text-[var(--color-danger)]"
              aria-label={
                isFolder ? t("browse.deleteFolder") : t("browse.deleteDocument")
              }
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          }
        />
      )}
    </div>
  );
}

function OwnerCell({ owner }: { owner?: Principal }) {
  const t = useT();
  const label = principalLabel(owner);
  const detail =
    owner?.email && owner.email !== label
      ? owner.email
      : owner?.type === "service_account"
        ? t("browse.bot")
        : t("browse.owner");
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar
        name={label}
        src={owner?.picture_url}
        size={28}
        color={owner && principalColor(owner)}
      />
      <div className="min-w-0">
        <div className="truncate text-sm font-medium">{label}</div>
        <div className="truncate text-xs text-[var(--color-fg-muted)]">{detail}</div>
      </div>
    </div>
  );
}
