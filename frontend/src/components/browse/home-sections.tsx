import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { usePersonalProject } from "./use-personal-project";
import { FolderPlus, Lock, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";
import { RelativeTime } from "@/components/ui/relative-time";
import { LoadErrorLine } from "@/components/error-state";
import { api, type Principal, type SharedDocument } from "@/api";
import { cn } from "@/lib/cn";
import { principalLabel } from "@/lib/principals";
import { queryKeys } from "@/lib/queryKeys";
import { folderSortStore } from "@/lib/view-mode";
import { NewFolderDialog } from "./dialogs";
import { ENTRY_ROW, EntryName, EntryTable, WIDE_ONLY } from "./entry-table";
import { FavoriteMark } from "./favorite-button";
import { sortEntries } from "./sort-entries";
import { UnifiedTable } from "./unified-table";
import { UploadBackupDialog } from "./upload-backup";
import { useT } from "@/i18n";

// The top of a section of the top page: its name, and its buttons.
export function SectionHeading({
  title,
  children,
}: {
  title: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex min-h-9 items-center justify-between gap-2">
      <h2 className="text-base font-semibold">{title}</h2>
      {children ? <div className="flex items-center gap-2">{children}</div> : null}
    </div>
  );
}

// My project on the top page: what is in it, which only the reader sees.
// Folders are made and HTML files uploaded here.
export function MyProjectSection({
  principal,
  favoriteIds,
  className,
}: {
  principal?: Principal;
  favoriteIds?: Set<string>;
  className?: string;
}) {
  const t = useT();
  const personal = usePersonalProject();
  const id = personal.data?.id;
  const contents = useQuery({
    queryKey: queryKeys.folders(id),
    queryFn: () => api.listFolders(id),
    enabled: !!id,
    meta: { suppressGlobalError: true },
  });
  const order = folderSortStore.useStore()[id || ""];
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  if (!personal.data && !personal.isLoading) return null;
  const items = sortEntries(contents.data?.items || [], order);
  return (
    <section className={className} aria-label={t("common.myProject")}>
      <SectionHeading
        title={
          id ? (
            <Link to={`/app/folders/${id}`} className="hover:underline">
              {t("common.myProject")}
            </Link>
          ) : (
            t("common.myProject")
          )
        }
      >
        <Button
          variant="outline"
          size="md"
          aria-label={t("browse.newFolderInMyProject")}
          disabled={!id}
          onClick={() => setNewFolderOpen(true)}
          className="shrink-0 px-3 sm:px-4"
        >
          <FolderPlus className="h-3.5 w-3.5 sm:mr-1.5" />
          <span className="hidden sm:inline">{t("browse.newFolder")}</span>
        </Button>
        <Button
          variant="outline"
          size="md"
          aria-label={t("browse.uploadToMyProject")}
          disabled={!id}
          onClick={() => setUploadOpen(true)}
          className="shrink-0 px-3 sm:px-4"
        >
          <Upload className="h-3.5 w-3.5 sm:mr-1.5" />
          <span className="hidden sm:inline">{t("browse.upload")}</span>
        </Button>
      </SectionHeading>
      {!contents.data ? (
        contents.isError ? (
          <LoadErrorLine boxed query={contents}>
            {t("browse.couldNotLoadMyProject")}
          </LoadErrorLine>
        ) : (
          <Skeleton className="h-24 w-full" />
        )
      ) : items.length === 0 ? (
        <EmptyBox>
          <Lock className="mx-auto mb-2 h-4 w-4" />
          {t.rich("browse.myProjectEmpty", {
            command: (
              <code className="font-mono">
                bochord docs create file.html --personal
              </code>
            ),
          })}
        </EmptyBox>
      ) : (
        <UnifiedTable entries={items} principal={principal} favoriteIds={favoriteIds} />
      )}
      {id ? (
        <>
          <NewFolderDialog
            open={newFolderOpen}
            onOpenChange={setNewFolderOpen}
            parentFolderId={id}
          />
          <UploadBackupDialog
            open={uploadOpen}
            onOpenChange={setUploadOpen}
            folderId={id}
          />
        </>
      ) : null}
    </section>
  );
}

// Shared with me on the top page: the documents that people shared with the
// reader by name, outside the projects of the reader.
export function SharedWithMeSection({
  favoriteIds,
  className,
}: {
  favoriteIds?: Set<string>;
  className?: string;
}) {
  const t = useT();
  const shared = useQuery({
    queryKey: queryKeys.sharedWithMe(),
    queryFn: api.listSharedWithMe,
    meta: { suppressGlobalError: true },
  });
  const items = shared.data?.items || [];
  return (
    <section className={className} aria-label={t("browse.sharedWithMe")}>
      <SectionHeading title={t("browse.sharedWithMe")} />
      {!shared.data ? (
        shared.isError ? (
          <LoadErrorLine boxed query={shared}>
            {t("browse.couldNotLoadShared")}
          </LoadErrorLine>
        ) : (
          <Skeleton className="h-16 w-full" />
        )
      ) : items.length === 0 ? (
        <EmptyBox>{t("browse.sharedEmpty")}</EmptyBox>
      ) : (
        <SharedTable items={items} favoriteIds={favoriteIds} />
      )}
    </section>
  );
}

function SharedTable({
  items,
  favoriteIds,
}: {
  items: SharedDocument[];
  favoriteIds?: Set<string>;
}) {
  const t = useT();
  return (
    <EntryTable
      columns={[t("browse.colName"), t("browse.colSharedBy"), t("browse.colShared")]}
      widths={{ [t("browse.colSharedBy")]: "w-64" }}
      wideOnly={[t("browse.colSharedBy"), t("browse.colShared")]}
    >
      {items.map((d) => (
        <tr key={d.id} className={cn("border-t transition-colors", ENTRY_ROW)}>
          <td className="px-4 py-3">
            <EntryName to={`/app/d/${d.id}`} folder={false} title={d.title}>
              {favoriteIds?.has(d.id) && <FavoriteMark />}
            </EntryName>
            {/* Narrow screens hide the other columns and show them here. */}
            <div className="mt-0.5 truncate pl-6 text-xs text-[var(--color-fg-muted)] sm:hidden">
              {principalLabel(d.shared_by)} · <RelativeTime iso={d.shared_at} />
            </div>
          </td>
          <td
            className={cn("truncate px-4 py-3 text-[var(--color-fg-muted)]", WIDE_ONLY)}
            title={d.shared_by.email || undefined}
          >
            {principalLabel(d.shared_by)}
          </td>
          <td
            className={cn(
              "whitespace-nowrap px-4 py-3 text-[var(--color-fg-muted)]",
              WIDE_ONLY,
            )}
          >
            <RelativeTime iso={d.shared_at} />
          </td>
        </tr>
      ))}
    </EntryTable>
  );
}

function EmptyBox({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-[var(--color-border)] px-6 py-6 text-center text-sm text-[var(--color-fg-muted)] dark:border-white/10">
      {children}
    </p>
  );
}
