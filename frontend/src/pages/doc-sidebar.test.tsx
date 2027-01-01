import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api, APIError, type Document, type Folder, type FolderEntry } from "@/api";
import { closedFoldersStore, docSidebarStore } from "@/lib/doc-prefs";
import { DocSidebar } from "./doc-sidebar";

const folder = (id: string, title: string): FolderEntry => ({
  type: "folder",
  folder: { id, title },
});
const doc = (id: string, title: string): FolderEntry => ({
  type: "document",
  document: { id, title },
});

// Two shared projects, Apollo with a folder in it, and My project.
const levels: Record<string, { folder?: Folder; items: FolderEntry[] }> = {
  "": { items: [folder("apollo", "Apollo"), folder("gemini", "Gemini")] },
  apollo: {
    folder: { id: "apollo", title: "Apollo" },
    items: [folder("plans", "Plans"), doc("doc_overview", "Overview")],
  },
  plans: {
    folder: {
      id: "plans",
      title: "Plans",
      parent_folder_id: "apollo",
      ancestors: [{ id: "apollo", title: "Apollo" }],
    },
    items: [doc("doc_launch", "Launch")],
  },
  gemini: {
    folder: { id: "gemini", title: "Gemini" },
    items: [doc("doc_docking", "Docking")],
  },
  mine: {
    folder: { id: "mine", title: "My project", personal: true },
    items: [doc("doc_diary", "Diary")],
  },
};
const parents: Record<string, string> = {
  doc_overview: "apollo",
  doc_launch: "plans",
  doc_docking: "gemini",
  doc_diary: "mine",
};

const sidebar = (docId: string, client: QueryClient) => (
  <QueryClientProvider client={client}>
    <MemoryRouter>
      <DocSidebar docId={docId} />
    </MemoryRouter>
  </QueryClientProvider>
);
function renderSidebar(docId: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { rerender } = render(sidebar(docId, client));
  return (next: string) => rerender(sidebar(next, client));
}

async function choose(from: string, to: string) {
  await userEvent.click(
    await screen.findByRole("button", { name: `Project: ${from}. Switch project` }),
  );
  await userEvent.click(screen.getByRole("menuitem", { name: to }));
}

beforeEach(() => {
  docSidebarStore.write(true);
  closedFoldersStore.write([]);
  vi.spyOn(api, "listFavorites").mockResolvedValue({ items: [] });
  vi.spyOn(api, "personalProject").mockResolvedValue(levels.mine.folder!);
  vi.spyOn(api, "listProjects").mockResolvedValue({
    items: ["apollo", "gemini"].map((id) => ({
      id,
      title: levels[id].folder!.title,
      role: "viewer",
      members: 1,
      everyone: false,
      documents: 1,
    })),
  });
  vi.spyOn(api, "getDocument").mockImplementation(
    async (id) => ({ id, title: id, parent_folder_id: parents[id] }) as Document,
  );
  vi.spyOn(api, "listFolders").mockImplementation(async (id) => ({
    ...levels[id || ""],
    has_more: false,
  }));
});
afterEach(cleanup);

it("shows only the project of the document, from a folder deep in it", async () => {
  renderSidebar("doc_launch");

  expect(await screen.findByRole("link", { name: "Launch" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(screen.getByRole("navigation", { name: "Apollo" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute(
    "href",
    "/app/d/doc_overview",
  );
  for (const name of ["Gemini", "Docking", "Diary"])
    expect(screen.queryByRole("link", { name })).not.toBeInTheDocument();
  expect(api.listFolders).not.toHaveBeenCalledWith(undefined);
});

it("shows only My project for a document in it", async () => {
  renderSidebar("doc_diary");
  expect(await screen.findByRole("link", { name: "Diary" })).toBeInTheDocument();
  expect(screen.getByRole("navigation", { name: "My project" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Apollo" })).not.toBeInTheDocument();
});

it("switches to another project and to all of them, until the next document", async () => {
  const show = renderSidebar("doc_overview");

  await choose("Apollo", "Gemini");
  expect(await screen.findByRole("link", { name: "Docking" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Overview" })).not.toBeInTheDocument();

  await choose("Gemini", "All projects");
  expect(await screen.findByRole("link", { name: "Apollo" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Gemini" })).toBeInTheDocument();
  expect(await screen.findByRole("link", { name: "Diary" })).toBeInTheDocument();

  show("doc_docking");
  expect(
    await screen.findByRole("button", { name: "Project: Gemini. Switch project" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Apollo" })).not.toBeInTheDocument();
});

it("forgets the choice once the reader leaves the document", async () => {
  const show = renderSidebar("doc_overview");
  await choose("Apollo", "All projects");
  show("doc_docking");
  await screen.findByRole("button", { name: "Project: Gemini. Switch project" });

  show("doc_overview");
  expect(
    await screen.findByRole("button", { name: "Project: Apollo. Switch project" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Gemini" })).not.toBeInTheDocument();
});

it("shows every project beside a document that is shared alone", async () => {
  renderSidebar("doc_alone");
  expect(await screen.findByRole("link", { name: "Apollo" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Gemini" })).toBeInTheDocument();
});

it("shows the project of the document to a bot, which has no My project", async () => {
  vi.mocked(api.personalProject).mockRejectedValue(new APIError(403, "forbidden", "x"));
  renderSidebar("doc_overview");
  expect(await screen.findByRole("link", { name: "Overview" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Gemini" })).not.toBeInTheDocument();
});
