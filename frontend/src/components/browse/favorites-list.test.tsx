import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { api, APIError, type Document, type Folder } from "@/api";
import { FavoritesList } from "./favorites-list";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderList() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <FavoritesList heading={<h2>Favorites</h2>} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it("lists the favorite documents and folders by title, each a link", async () => {
  vi.spyOn(api, "listFavorites").mockResolvedValue({
    items: [
      { resource_type: "document", resource_id: "doc_1" },
      { resource_type: "folder", resource_id: "fld_1" },
    ],
  });
  vi.spyOn(api, "getDocument").mockResolvedValue({
    id: "doc_1",
    title: "Q3 plan",
  } as Document);
  vi.spyOn(api, "getFolder").mockResolvedValue({
    id: "fld_1",
    title: "Reports",
  } as Folder);
  renderList();

  expect(await screen.findByRole("link", { name: "Q3 plan" })).toHaveAttribute(
    "href",
    "/app/d/doc_1",
  );
  expect(await screen.findByRole("link", { name: "Reports" })).toHaveAttribute(
    "href",
    "/app/folders/fld_1",
  );
  expect(screen.getByRole("heading", { name: "Favorites" })).toBeInTheDocument();
});

it("leaves out a favorite that does not load", async () => {
  vi.spyOn(api, "listFavorites").mockResolvedValue({
    items: [
      { resource_type: "document", resource_id: "doc_gone" },
      { resource_type: "folder", resource_id: "fld_1" },
    ],
  });
  const gone = vi
    .spyOn(api, "getDocument")
    .mockRejectedValue(new APIError(404, "not_found", "Not found"));
  vi.spyOn(api, "getFolder").mockResolvedValue({
    id: "fld_1",
    title: "Reports",
  } as Folder);
  renderList();

  expect(await screen.findByRole("link", { name: "Reports" })).toBeInTheDocument();
  await vi.waitFor(() => expect(gone).toHaveBeenCalled());
  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("shows nothing, the heading included, with no favorites", async () => {
  const list = vi.spyOn(api, "listFavorites").mockResolvedValue({ items: [] });
  const { container } = renderList();
  await vi.waitFor(() => expect(list).toHaveBeenCalled());
  expect(container).toBeEmptyDOMElement();
});
