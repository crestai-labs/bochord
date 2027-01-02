import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, PanelLeft } from "lucide-react";
import { api } from "@/api";
import { Button } from "@/components/ui/button";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
} from "@/components/ui/dropdown";
import { Skeleton } from "@/components/ui/misc";
import { DocTree } from "@/components/browse/doc-tree";
import { FavoritesList } from "@/components/browse/favorites-list";
import { usePersonalProject } from "@/components/browse/use-personal-project";
import { docSidebarStore } from "@/lib/doc-prefs";
import { queryKeys } from "@/lib/queryKeys";
import { useT } from "@/i18n";

// The choice of every project in the menu of the tree.
const ALL = "all";

// DocSidebar is the list at the left of an open document: the reader's
// favorites, and the tree of the project of the document. They go from one
// document to the next without the folder page. A narrow screen has no room
// for it.
export function DocSidebar({ docId }: { docId: string }) {
  const t = useT();
  const open = docSidebarStore.useStore();
  const { projects, own, loading } = useDocProject(docId, open);
  // What the reader chose in the menu. It holds for this document only: the
  // next one shows its own project.
  const [choice, setChoice] = useState<{ docId: string; id: string }>();
  if (choice && choice.docId !== docId) setChoice(undefined);
  if (!open) return null;
  const chosen = choice?.docId === docId ? choice.id : undefined;
  const project = projects.find((p) => p.id === (chosen ?? own));
  const personal = projects.find((p) => p.personal);
  return (
    <aside
      aria-label={t("doc.documents")}
      className="hidden w-[272px] shrink-0 overflow-y-auto border-r border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 pb-4 pt-1 lg:block dark:border-white/10"
    >
      <FavoritesList
        heading={<SectionTitle>{t("doc.favorites")}</SectionTitle>}
        className="mb-3"
      />
      {loading && !chosen ? (
        <Skeleton className="mx-2.5 my-2 h-5 w-40" />
      ) : (
        <>
          <ProjectMenu
            projects={projects}
            project={project}
            onChoose={(id) => setChoice({ docId, id })}
          />
          {project ? (
            <DocTree
              key={project.id}
              currentId={docId}
              rootId={project.id}
              label={project.title}
            />
          ) : (
            <>
              {personal ? (
                <div className="mb-3">
                  <SectionTitle>{personal.title}</SectionTitle>
                  <DocTree
                    currentId={docId}
                    rootId={personal.id}
                    label={personal.title}
                  />
                </div>
              ) : null}
              <SectionTitle>{t("doc.projects")}</SectionTitle>
              <DocTree currentId={docId} />
            </>
          )}
        </>
      )}
    </aside>
  );
}

type ProjectChoice = { id: string; title: string; personal?: boolean };

// useDocProject gives the projects that the reader can open, My project
// first, and the ID of the one that the document is in. A document that is
// shared alone is in none of them.
function useDocProject(docId: string, enabled: boolean) {
  const t = useT();
  // A bot has no My project: the menu does not show it.
  const personal = usePersonalProject(enabled);
  const shared = useQuery({
    queryKey: queryKeys.projects(),
    queryFn: api.listProjects,
    enabled,
    meta: { suppressGlobalError: true },
  });
  const doc = useQuery({
    queryKey: queryKeys.document(docId),
    queryFn: () => api.getDocument(docId),
    enabled,
    meta: { suppressGlobalError: true },
  });
  const parentId = doc.data?.parent_folder_id;
  // The listing of the folder, which the tree loads too, names the folders
  // above it. A get of the folder would count as a visit of the reader.
  const parent = useQuery({
    queryKey: queryKeys.folders(parentId),
    queryFn: () => api.listFolders(parentId),
    enabled: enabled && !!parentId,
    meta: { suppressGlobalError: true },
  });
  const projects: ProjectChoice[] = [
    ...(personal.data
      ? [{ id: personal.data.id, title: t("common.myProject"), personal: true }]
      : []),
    ...(shared.data?.items || []).map(({ id, title }) => ({ id, title })),
  ];
  return {
    projects,
    own: parentId && (parent.data?.folder?.ancestors?.[0]?.id ?? parentId),
    loading:
      personal.isLoading || shared.isLoading || doc.isLoading || parent.isLoading,
  };
}

// ProjectMenu is the heading of the tree: the project that it shows, and the
// way to another one.
function ProjectMenu({
  projects,
  project,
  onChoose,
}: {
  projects: ProjectChoice[];
  project?: ProjectChoice;
  onChoose: (id: string) => void;
}) {
  const t = useT();
  const title = project?.title ?? t("doc.allProjects");
  const item = (id: string, label: string, current: boolean) => (
    <DropdownItem
      key={id}
      aria-current={current || undefined}
      onSelect={() => onChoose(id)}
    >
      <span className="min-w-0 truncate">{label}</span>
      {current && <Check className="ml-auto h-4 w-4 shrink-0" />}
    </DropdownItem>
  );
  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <button
          type="button"
          aria-label={t("doc.switchProject", { title })}
          title={title}
          className="flex h-9 w-full items-center gap-1.5 rounded-md px-2.5 text-left text-sm font-medium hover:bg-[var(--color-surface-muted)]"
        >
          <span className="min-w-0 flex-1 truncate">{title}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-[var(--color-fg-muted)]" />
        </button>
      </DropdownTrigger>
      <DropdownContent align="start" className="max-h-[70vh] w-64 overflow-y-auto">
        {projects.map((p) => item(p.id, p.title, p.id === project?.id))}
        {projects.length ? <DropdownSeparator /> : null}
        {item(ALL, t("doc.allProjects"), !project)}
      </DropdownContent>
    </Dropdown>
  );
}

// DocSidebarToggle shows and hides the sidebar, from the bar of the document.
export function DocSidebarToggle() {
  const t = useT();
  const open = docSidebarStore.useStore();
  return (
    <Button
      variant="chrome"
      size="icon-sm"
      aria-label={t("doc.documents")}
      aria-expanded={open}
      tooltip={open ? t("doc.hideDocuments") : t("doc.showDocuments")}
      className="hidden shrink-0 lg:inline-flex"
      onClick={() => docSidebarStore.write(!open)}
    >
      <PanelLeft className="size-4" />
    </Button>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <div className="flex h-9 items-center px-2.5 text-xs font-medium uppercase tracking-wide text-[var(--color-fg-muted)]">
      {children}
    </div>
  );
}
