import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api, type FolderEntry } from "@/api";
import { closedFoldersStore } from "@/lib/doc-prefs";
import { DocTree } from "./doc-tree";

const folder = (id: string, title: string): FolderEntry => ({
  type: "folder",
  folder: { id, title },
});
const doc = (id: string, title: string): FolderEntry => ({
  type: "document",
  document: { id, title },
});

const levels: Record<string, FolderEntry[]> = {
  "": [folder("fld_mm", "mm")],
  fld_mm: [folder("fld_report", "report"), doc("doc_notes", "Notes")],
  fld_report: [doc("doc_ch2", "Chapter 2")],
};

function renderTree(currentId?: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DocTree currentId={currentId} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  closedFoldersStore.write([]);
  // The top level takes its documents from the list of all documents.
  vi.spyOn(api, "listDocuments").mockResolvedValue({
    items: [
      { id: "doc_top", title: "Overview" },
      { id: "doc_notes", title: "Notes", parent_folder_id: "fld_mm" },
    ],
    has_more: false,
  });
  vi.spyOn(api, "listFolders").mockImplementation(async (id) => ({
    items: levels[id || ""] || [],
    has_more: false,
  }));
});
afterEach(cleanup);

it("shows every level from the top, and marks the open document", async () => {
  renderTree("doc_ch2");

  const current = await screen.findByRole("link", { name: "Chapter 2" });
  expect(current).toHaveAttribute("href", "/app/d/doc_ch2");
  expect(current).toHaveAttribute("aria-current", "page");
  // A document in a folder shows in its folder only.
  expect(screen.getAllByRole("link", { name: "Notes" })).toHaveLength(1);
  expect(screen.getByRole("link", { name: "Notes" })).not.toHaveAttribute(
    "aria-current",
  );
  expect(screen.getByRole("link", { name: "report" })).toHaveAttribute(
    "href",
    "/app/folders/fld_report",
  );
});

it("keeps a folder closed after the reader closes it", async () => {
  renderTree();
  await screen.findByRole("link", { name: "Chapter 2" });

  await userEvent.click(screen.getByRole("button", { name: "Collapse mm" }));

  expect(screen.queryByRole("link", { name: "Notes" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Overview" })).toBeInTheDocument();
  expect(closedFoldersStore.read()).toEqual(["fld_mm"]);
  cleanup();
  // The next document shows the tree as the reader left it.
  renderTree();
  await screen.findByRole("link", { name: "Overview" });
  expect(screen.getByRole("button", { name: "Expand mm" })).toBeInTheDocument();
});
