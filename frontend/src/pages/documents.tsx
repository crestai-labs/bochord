import { useTitle } from "@/lib/use-title";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { errorMessage } from "@/lib/errors";
import { useDebounced } from "@/lib/hooks";
import { Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Page } from "@/components/layout/page";
import { beat } from "@/lib/enter";
import { Skeleton, EmptyState } from "@/components/ui/misc";
import { LoadError, LoadErrorLine } from "@/components/error-state";
import { api, APIError, type Folder, type FolderEntry, type Principal } from "@/api";
import { queryKeys } from "@/lib/queryKeys";
import { viewModeStore } from "@/lib/view-mode";
import { UnifiedGrid } from "@/components/browse/unified-grid";
import { UnifiedTable } from "@/components/browse/unified-table";
import { ViewModeToggle } from "@/components/browse/view-mode-toggle";
import { NewFolderDialog } from "@/components/browse/dialogs";
import { DocumentSearchInput } from "@/components/browse/document-search-input";
import { FavoritesList } from "@/components/browse/favorites-list";
import { ProjectTable } from "@/components/browse/project-table";
import {
  MyProjectSection,
  SectionHeading,
  SharedWithMeSection,
} from "@/components/browse/home-sections";
import {
  folderSearchText,
  hasDocumentSearchOperators,
  searchTokens,
} from "@/lib/search-query";
import { t, useT } from "@/i18n";

// useDocumentPages is the documents of a search, a page at a time.
function useDocumentPages(q: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: [...queryKeys.documents(), q],
    queryFn: ({ pageParam }) => api.listDocuments(q, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) =>
      last.has_more ? pages.reduce((n, page) => n + page.items.length, 0) : undefined,
    placeholderData: (prev) => prev,
    enabled,
    // The page shows the error.
    meta: { suppressGlobalError: true },
  });
}

export function DocumentsPage() {
  const t = useT();
  useTitle(t("browse.projects"));
  // The search is in the URL, so Back from a result returns to the results.
  // Each key writes the field to the URL at once, in place of the history
  // entry, so that a result opened at once keeps the whole query, and Back
  // does not step through letters. The search waits for a pause. The URL
  // shows a write after the next key can come, so the field keeps its own
  // value: a query that the field did not write, from Back, forward or a
  // link, replaces it.
  const [params, setParams] = useSearchParams();
  const urlQ = params.get("q") || "";
  const [q, setQ] = useState(urlQ);
  const [seen, setSeen] = useState({ url: urlQ, written: [] as string[] });
  if (urlQ !== seen.url) {
    const i = seen.written.lastIndexOf(urlQ);
    setSeen({ url: urlQ, written: i < 0 ? [] : seen.written.slice(i + 1) });
    if (i < 0) setQ(urlQ);
  }
  const search = (next: string) => {
    setQ(next);
    setSeen((s) => ({ ...s, written: [...s.written, next] }));
    setParams(next ? { q: next } : {}, { replace: true });
  };
  const pausedQ = useDebounced(q, 250);
  const debouncedQ = pausedQ.trim();
  const searching = debouncedQ.length > 0;
  const me = useQuery({ queryKey: queryKeys.me(), queryFn: api.me });
  // The top page lists the projects. A search finds documents and folders,
  // and the server sends documents a page at a time.
  const projects = useQuery({
    queryKey: queryKeys.projects(),
    queryFn: api.listProjects,
    enabled: !searching,
    // The page shows the error.
    meta: { suppressGlobalError: true },
  });
  const docs = useDocumentPages(debouncedQ, searching);
  const favorites = useQuery({
    queryKey: queryKeys.favorites(),
    queryFn: api.listFavorites,
  });
  const structuredSearch = hasDocumentSearchOperators(debouncedQ);
  const folderResults = useQuery({
    queryKey: [...queryKeys.folders(), debouncedQ],
    queryFn: () =>
      api.listFolders(undefined, undefined, folderSearchText(debouncedQ) || undefined),
    placeholderData: (prev) => prev,
    enabled: searching && !structuredSearch,
    // The page shows the error.
    meta: { suppressGlobalError: true },
  });
  // Folders that did not load are not an empty list: the page says so.
  const foldersFailed = searching && !structuredSearch && folderResults.isError;
  const documents = useMemo(
    () => docs.data?.pages.flatMap((page) => page.items) || [],
    [docs.data],
  );
  const folders = (structuredSearch ? [] : folderResults.data?.items || []).filter(
    (e): e is FolderEntry & { folder: Folder } => e.type === "folder" && !!e.folder,
  );

  const favoriteIds = useMemo(
    () => new Set((favorites.data?.items || []).map((p) => p.resource_id)),
    [favorites.data],
  );

  // Search results keep the server's order: documents with the words in the
  // title first, then the latest.
  const entries = useMemo<FolderEntry[]>(
    () => [
      ...folders.map((e) => ({
        type: "folder" as const,
        folder: e.folder,
        last_active: e.last_active,
      })),
      ...documents.map((d) => ({
        type: "document" as const,
        document: d,
        last_active: d.updated_at,
      })),
    ],
    [folders, documents],
  );

  const viewMode = viewModeStore.useStore();
  const [newProjectOpen, setNewProjectOpen] = useState(false);

  if (searching ? docs.isLoading : projects.isLoading) {
    return (
      <Page>
        <Skeleton className="mx-auto mb-8 mt-16 h-14 max-w-2xl rounded-[18px]" />
        <Skeleton className="h-64 w-full" />
      </Page>
    );
  }
  // The server rejects a search it cannot read with a 400 and says why.
  const invalidSearch =
    searching && docs.error instanceof APIError && docs.error.status === 400;

  const name = (me.data?.user || me.data?.principal)?.name?.split(" ")[0];
  const projectList = projects.data?.items || [];

  return (
    <Page>
      <section className="pb-12 pt-8 text-center md:pb-16 md:pt-16">
        <p className="enter text-lg text-[var(--color-fg-muted)]">
          {name ? t("browse.greeting", { name }) : t("browse.welcomeBack")}
        </p>
        <h1
          className="enter mt-2 text-[32px] font-normal leading-tight tracking-[-0.02em] md:text-[44px]"
          style={beat(1)}
        >
          {t("browse.heroTitle")}
        </h1>
        <div className="enter mx-auto mt-8 max-w-2xl" style={beat(2)}>
          <DocumentSearchInput value={q} onChange={search} />
        </div>
      </section>
      {searching ? (
        <>
          <div
            className="enter mb-4 flex items-center justify-between gap-2"
            style={beat(3)}
          >
            <h2 className="text-base font-semibold">{t("browse.results")}</h2>
            <ViewModeToggle />
          </div>
          <SearchResults
            q={debouncedQ}
            docs={docs}
            invalidSearch={invalidSearch}
            foldersFailed={foldersFailed}
            folderResults={folderResults}
            entries={entries}
            viewMode={viewMode}
            principal={me.data?.principal}
            favoriteIds={favoriteIds}
            clear={() => search("")}
          />
        </>
      ) : (
        <>
          <FavoritesList
            className="enter mb-8"
            listClassName="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-3"
            heading={
              <h2 className="mb-2 text-base font-semibold">{t("browse.favorites")}</h2>
            }
          />
          {favorites.isError ? (
            <LoadErrorLine boxed query={favorites}>
              {t("browse.favoritesFailedStars")}
            </LoadErrorLine>
          ) : null}
          {/* A bot has no My project. */}
          {me.data?.principal?.type === "user" ? (
            <MyProjectSection
              className="enter mb-10"
              principal={me.data.principal}
              favoriteIds={favoriteIds}
            />
          ) : null}
          <section
            className="enter mb-10"
            style={beat(3)}
            aria-label={t("browse.projects")}
          >
            <SectionHeading title={t("browse.projects")}>
              <Button
                variant="outline"
                size="md"
                aria-label={t("browse.newProject")}
                onClick={() => setNewProjectOpen(true)}
                className="shrink-0 px-3 sm:px-4"
              >
                <Plus className="h-3.5 w-3.5 sm:mr-1.5" />{" "}
                <span className="hidden sm:inline">{t("browse.newProject")}</span>
              </Button>
            </SectionHeading>
            {projects.error && !projects.data ? (
              <LoadError
                title={t("browse.projectsFailed")}
                error={projects.error}
                query={projects}
              />
            ) : projectList.length === 0 ? (
              <EmptyDocs onNewProject={() => setNewProjectOpen(true)} />
            ) : (
              <ProjectTable projects={projectList} favoriteIds={favoriteIds} />
            )}
          </section>
          <SharedWithMeSection className="enter mb-8" favoriteIds={favoriteIds} />
        </>
      )}

      <NewFolderDialog open={newProjectOpen} onOpenChange={setNewProjectOpen} />
    </Page>
  );
}

// The results of a search: the documents and folders that match, a page of
// documents at a time.
function SearchResults({
  q,
  docs,
  invalidSearch,
  foldersFailed,
  folderResults,
  entries,
  viewMode,
  principal,
  favoriteIds,
  clear,
}: {
  q: string;
  docs: ReturnType<typeof useDocumentPages>;
  invalidSearch: boolean;
  foldersFailed: boolean;
  folderResults: { isFetching: boolean; refetch: () => unknown };
  entries: FolderEntry[];
  viewMode: string;
  principal?: Principal;
  favoriteIds: Set<string>;
  clear: () => void;
}) {
  const t = useT();
  return (
    <>
      {foldersFailed ? (
        <LoadErrorLine boxed query={folderResults}>
          {t("browse.foldersFailedDocsBelow")}
        </LoadErrorLine>
      ) : null}
      {docs.isRefetchError ? (
        <LoadErrorLine boxed query={docs}>
          {t("browse.refreshFailed")}
        </LoadErrorLine>
      ) : null}
      {docs.error && !docs.data ? (
        invalidSearch ? (
          <EmptyState
            title={t("browse.invalidQuery")}
            description={errorMessage(docs.error)}
          />
        ) : (
          <LoadError title={t("browse.searchFailed")} error={docs.error} query={docs} />
        )
      ) : entries.length === 0 ? (
        <EmptyState
          title={t("browse.noMatches")}
          description={noMatches(q)}
          action={
            <Button variant="outline" onClick={clear}>
              {t("browse.clearSearch")}
            </Button>
          }
        />
      ) : viewMode === "list" ? (
        <UnifiedTable
          entries={entries}
          principal={principal}
          favoriteIds={favoriteIds}
        />
      ) : (
        <UnifiedGrid entries={entries} favoriteIds={favoriteIds} />
      )}
      {/* The pages of the last search show while a new search loads. */}
      {docs.isFetchNextPageError ? (
        <LoadErrorLine
          query={{ isFetching: docs.isFetchingNextPage, refetch: docs.fetchNextPage }}
          className="mx-auto mt-6 max-w-md"
        >
          {t("browse.moreFailed")}
        </LoadErrorLine>
      ) : docs.hasNextPage && !docs.isPlaceholderData ? (
        <div className="mt-6 flex justify-center">
          <Button
            variant="outline"
            disabled={docs.isFetchingNextPage}
            onClick={() => docs.fetchNextPage()}
          >
            {t("browse.showMore")}
          </Button>
        </div>
      ) : null}
    </>
  );
}

// The page of a reader with no project: a project holds the documents, and
// the agent publishes into one.
function EmptyDocs({ onNewProject }: { onNewProject: () => void }) {
  const t = useT();
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <EmptyState
        title={t("browse.noProjects")}
        description={t("browse.noProjectsText")}
        action={
          <Button variant="outline" onClick={onNewProject}>
            <Plus className="h-4 w-4" /> {t("browse.newProject")}
          </Button>
        }
      />
      <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-md bg-[var(--color-accent-muted)] text-[var(--color-accent)]">
          <Sparkles className="h-5 w-5" />
        </div>
        <h3 className="text-base font-semibold">{t("browse.setUpAgent")}</h3>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          {t("browse.setUpAgentText")}
        </p>
        <div className="mt-4">
          <Button asChild>
            <Link to="/app/settings/developers">{t("browse.setUpCli")}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

// noMatches says what a search with no results looked for: its words on the
// pages, the documents that its filters name, or both.
function noMatches(q: string) {
  const tokens = searchTokens(q);
  const words = tokens
    .filter((tk) => !tk.key)
    .map((tk) => tk.text)
    .join(" ");
  const filters = tokens.filter((tk) => tk.key).map((tk) => tk.text);
  if (!filters.length) return t("browse.noMatchWords", { words });
  const named = { count: filters.length, filters: filters.join(" ") };
  if (!words) return t("browse.noMatchFilters", named);
  return t("browse.noMatchBoth", { ...named, words });
}
