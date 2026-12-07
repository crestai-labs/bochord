import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";
import { RelativeTime } from "@/components/ui/relative-time";
import { LoadErrorLine } from "@/components/error-state";
import { api, docID, docTitle, type FolderEntry, type Principal } from "@/api";
import { cn } from "@/lib/cn";
import { samePrincipal } from "@/lib/principals";
import { queryKeys } from "@/lib/queryKeys";
import { folderTitle } from "@/lib/constants";
import type { SortOrder } from "@/lib/view-mode";
import { AccessRequestMark } from "./access-request-mark";
import { EntryName } from "./entry-table";
import { FavoriteButton, FavoriteMark } from "./favorite-button";
import { sortEntries } from "./sort-entries";
import { EntryActions } from "./unified-table";
import { useT } from "@/i18n";

// What every level of the tree takes from the page.
type TreeContext = {
  order?: SortOrder;
  principal?: Principal;
  favoriteIds: Set<string>;
};

// The tree view of a folder page: everything under the folder, open to the
// deepest level. The page loads and sorts the first level, and each subfolder
// loads its own.
export function FolderTree({
  entries,
  ...context
}: TreeContext & { entries: FolderEntry[] }) {
  return (
    <div className="overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-sm shadow-[var(--shadow-card)] dark:border-transparent">
      <TreeLevel entries={entries} {...context} />
    </div>
  );
}

function TreeLevel({ entries, ...context }: TreeContext & { entries: FolderEntry[] }) {
  return (
    <ul>
      {entries.map((entry) => (
        <TreeNode
          key={entry.folder?.id || entry.document?.id}
          entry={entry}
          {...context}
        />
      ))}
    </ul>
  );
}

function TreeNode({ entry, ...context }: TreeContext & { entry: FolderEntry }) {
  const t = useT();
  const folder = entry.type === "folder" ? entry.folder : undefined;
  const [open, setOpen] = useState(true);
  const contents = useQuery({
    queryKey: queryKeys.folders(folder?.id),
    queryFn: () => api.listFolders(folder?.id),
    enabled: !!folder && open,
    // The tree shows the error in the folder's place.
    meta: { suppressGlobalError: true },
  });
  const doc = entry.document;
  if (!folder && !doc) return null;
  const id = folder ? folder.id : docID(doc!);
  const title = folder ? folderTitle(folder) : docTitle(doc!);
  const favorite = context.favoriteIds.has(id);

  return (
    <li>
      <div className="group flex min-h-9 items-center gap-1 rounded-md pr-1 hover:bg-[var(--color-surface-muted)]">
        {folder ? (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0 text-[var(--color-fg-muted)] touch:h-7 touch:w-7"
            aria-expanded={open}
            aria-label={
              open ? t("browse.collapse", { title }) : t("browse.expand", { title })
            }
            onClick={() => setOpen(!open)}
          >
            <ChevronRight
              className={cn("h-4 w-4 transition-transform", open && "rotate-90")}
            />
          </Button>
        ) : (
          <span className="w-7 shrink-0" />
        )}
        <div className="min-w-0 flex-1 py-1.5">
          <EntryName
            to={folder ? `/app/folders/${id}` : `/app/d/${id}`}
            folder={!!folder}
            title={title}
          >
            {favorite && <FavoriteMark />}
            {folder ? null : <AccessRequestMark documentId={id} />}
          </EntryName>
        </div>
        <span className="shrink-0 whitespace-nowrap px-2 text-xs text-[var(--color-fg-muted)] max-sm:hidden">
          <RelativeTime iso={entry.last_active} />
        </span>
        {/* A phone keeps the width for the names, and only the star. */}
        <FavoriteButton
          resourceType={folder ? "folder" : "document"}
          resourceId={id}
          favorite={favorite}
          className="shrink-0 sm:hidden"
        />
        <EntryActions
          type={folder ? "folder" : "document"}
          id={id}
          title={title}
          canDelete={samePrincipal(context.principal, (folder || doc)?.owner)}
          favorite={favorite}
          className="max-sm:hidden"
        />
      </div>
      {folder && open ? (
        // The line under the chevron ties the children to their folder.
        <div className="ml-3.5 border-l border-[var(--color-border)] pl-1 dark:border-white/10">
          {contents.data ? (
            contents.data.items.length ? (
              <TreeLevel
                entries={sortEntries(contents.data.items, context.order)}
                {...context}
              />
            ) : (
              <p className="py-2 pl-7 text-xs text-[var(--color-fg-muted)]">
                {t("browse.empty")}
              </p>
            )
          ) : contents.isError ? (
            <LoadErrorLine query={contents} className="py-1 pl-7 pr-1">
              {t("browse.couldNotLoadIn", { title })}
            </LoadErrorLine>
          ) : (
            <Skeleton className="my-2 ml-7 h-5 w-40" />
          )}
        </div>
      ) : null}
    </li>
  );
}
