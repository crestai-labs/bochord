import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { FileText, Folder as FolderIcon } from "lucide-react";
import { api, docTitle, type Favorite } from "@/api";
import { queryKeys } from "@/lib/queryKeys";
import { folderTitle } from "@/lib/constants";
import { useT } from "@/i18n";

// The reader's favorite documents and folders, each a link of an icon and a
// title on one line, so that the list also fits a narrow sidebar. The
// favorites give only a type and an id, so each row loads its own title. A
// favorite that does not load (deleted, or no access any more) has no row,
// and with no rows the list shows nothing, the heading included.
export function FavoritesList({
  heading,
  className,
  listClassName,
}: {
  heading?: ReactNode;
  className?: string;
  listClassName?: string;
}) {
  const t = useT();
  const favorites = useQuery({
    queryKey: queryKeys.favorites(),
    queryFn: api.listFavorites,
  });
  const items = favorites.data?.items || [];
  const titles = useQueries({
    queries: items.map((f) => ({
      queryKey: titleKey(f),
      queryFn: (): Promise<{ title?: string; personal?: boolean }> =>
        f.resource_type === "folder"
          ? api.getFolder(f.resource_id)
          : api.getDocument(f.resource_id),
      // A row that does not load is left out, with no error.
      meta: { suppressGlobalError: true },
    })),
  });
  const rows = items.flatMap((f, i) => {
    const title = titles[i];
    // A failed refresh keeps the last data: the row goes all the same.
    return title?.data && !title.isError
      ? [{ ...f, title: title.data.title, personal: title.data.personal }]
      : [];
  });
  if (!rows.length) return null;
  return (
    <nav aria-label={t("browse.favorites")} className={className}>
      {heading}
      <ul className={listClassName}>
        {rows.map((row) => {
          const folder = row.resource_type === "folder";
          return (
            <li key={`${row.resource_type}:${row.resource_id}`} className="min-w-0">
              <Link
                to={
                  folder
                    ? `/app/folders/${row.resource_id}`
                    : `/app/d/${row.resource_id}`
                }
                className="flex min-h-8 items-center gap-2 rounded-md px-2 text-sm hover:bg-[var(--color-surface-muted)]"
              >
                {folder ? (
                  <FolderIcon className="h-4 w-4 shrink-0 text-[var(--color-accent)]" />
                ) : (
                  <FileText className="h-4 w-4 shrink-0 text-[var(--color-fg-muted)]" />
                )}
                <span className="truncate">
                  {folder
                    ? folderTitle({
                        title: row.title || t("browse.untitled"),
                        personal: row.personal,
                      })
                    : docTitle(row)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const titleKey = (f: Favorite) =>
  f.resource_type === "folder"
    ? queryKeys.folder(f.resource_id)
    : queryKeys.document(f.resource_id);
