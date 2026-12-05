import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api, APIError, type FolderEntry } from "@/api";
import { TooltipProvider } from "@/components/ui/tooltip";
import { FolderTree } from "./folder-tree";

const folder = (id: string, title: string): FolderEntry => ({
  type: "folder",
  folder: { id, title },
});
const doc = (id: string, title: string): FolderEntry => ({
  type: "document",
  document: { id, title },
});

// strategies / mm / report, with a document at each level.
const levels: Record<string, FolderEntry[]> = {
  fld_mm: [folder("fld_report", "report"), doc("doc_notes", "Notes")],
  fld_report: [doc("doc_ch10", "Chapter 10"), doc("doc_ch2", "Chapter 2")],
  fld_empty: [],
};

function renderTree(entries: FolderEntry[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <MemoryRouter>
          <FolderTree entries={entries} order="name" favoriteIds={new Set()} />
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.spyOn(api, "managedAccessRequests").mockResolvedValue({ items: [] });
  vi.spyOn(api, "listFolders").mockImplementation(async (id) => ({
    items: levels[id || ""] || [],
    has_more: false,
  }));
});
afterEach(cleanup);

it("opens every level, with links to the folders and the documents", async () => {
  renderTree([folder("fld_mm", "mm"), doc("doc_top", "Overview")]);

  expect(await screen.findByRole("link", { name: "Chapter 2" })).toHaveAttribute(
    "href",
    "/app/d/doc_ch2",
  );
  expect(screen.getByRole("link", { name: "report" })).toHaveAttribute(
    "href",
    "/app/folders/fld_report",
  );
  // Each level takes the order of the page.
  expect(screen.getAllByRole("link").map((l) => l.textContent)).toEqual([
    "mm",
    "report",
    "Chapter 2",
    "Chapter 10",
    "Notes",
    "Overview",
  ]);
});

it("collapses and expands a folder with its chevron", async () => {
  const user = userEvent.setup();
  renderTree([folder("fld_mm", "mm")]);
  await screen.findByRole("link", { name: "Chapter 2" });

  await user.click(screen.getByRole("button", { name: "Collapse mm" }));
  expect(screen.queryByRole("link", { name: "Notes" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Chapter 2" })).toBeNull();
  expect(screen.getByRole("link", { name: "mm" })).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Expand mm" }));
  expect(await screen.findByRole("link", { name: "Chapter 2" })).toBeVisible();
});

it("says that a folder is empty", async () => {
  renderTree([folder("fld_empty", "drafts")]);
  expect(await screen.findByText("Empty")).toBeVisible();
});

it("keeps the rest of the tree when one folder fails, and retries it", async () => {
  const user = userEvent.setup();
  const list = vi.mocked(api.listFolders).getMockImplementation()!;
  let fail = true;
  vi.mocked(api.listFolders).mockImplementation(async (id, ...rest) => {
    if (id === "fld_report" && fail) throw new APIError(503, "unavailable", "x");
    return list(id, ...rest);
  });
  renderTree([folder("fld_mm", "mm")]);

  expect(await screen.findByText("Could not load what is in “report”.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Notes" })).toBeVisible();

  fail = false;
  await user.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByRole("link", { name: "Chapter 2" })).toBeVisible();
});
