import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, APIError, type Document } from "@/api";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DocumentsPage } from "./documents";

const plan: Document = { id: "doc_plan", title: "Q3 plan" };

function Search() {
  return <div data-testid="search">{useLocation().search}</div>;
}

// A stand-in for the document page, with the Back of the browser.
function DocumentStub() {
  const nav = useNavigate();
  return <button onClick={() => nav(-1)}>Back</button>;
}

function renderDocuments(entry: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <MemoryRouter initialEntries={[entry]}>
          <Routes>
            <Route
              path="/app/documents"
              element={
                <>
                  <DocumentsPage />
                  <Search />
                </>
              }
            />
            <Route path="/app/d/:id" element={<DocumentStub />} />
          </Routes>
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe("DocumentsPage search", () => {
  beforeEach(() => {
    // jsdom has no media queries.
    window.matchMedia = () =>
      ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
      }) as unknown as MediaQueryList;
    vi.spyOn(api, "me").mockResolvedValue({} as Awaited<ReturnType<typeof api.me>>);
    vi.spyOn(api, "listFavorites").mockResolvedValue({ items: [] });
    vi.spyOn(api, "listFolders").mockResolvedValue({ items: [], has_more: false });
    vi.spyOn(api, "listProjects").mockResolvedValue({
      items: [
        {
          id: "fld_team",
          title: "Team",
          role: "viewer",
          members: 3,
          everyone: false,
          documents: 4,
        },
      ],
    });
    vi.spyOn(api, "listDocuments").mockImplementation(async (q) => ({
      items: q ? [{ ...plan, snippet: "the \u0002plan\u0003" }] : [plan],
      has_more: false,
    }));
  });
  afterEach(cleanup);

  it("keeps the query in the URL, so Back from a result shows the results", async () => {
    const user = userEvent.setup();
    renderDocuments("/app/documents");
    const input = await screen.findByRole("combobox", { name: "Search documents" });
    await user.type(input, "plan");
    await waitFor(() =>
      expect(screen.getByTestId("search")).toHaveTextContent("?q=plan"),
    );
    await waitFor(() => expect(api.listDocuments).toHaveBeenLastCalledWith("plan", 0));

    await user.click(await screen.findByRole("link", { name: /Q3 plan/ }));
    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(
      await screen.findByRole("combobox", { name: "Search documents" }),
    ).toHaveValue("plan");
    expect(screen.getByRole("heading", { name: "Results" })).toBeInTheDocument();
  });

  it("writes each key to the URL at once, so that a result opened at once keeps the query", async () => {
    const user = userEvent.setup({ delay: null });
    renderDocuments("/app/documents?q=plan");
    const input = await screen.findByRole("combobox", { name: "Search documents" });
    await screen.findByRole("link", { name: /Q3 plan/ });
    await user.type(input, " altered");
    expect(screen.getByTestId("search")).toHaveTextContent("?q=plan+altered");
    await user.click(screen.getByRole("link", { name: /Q3 plan/ }));
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(
      await screen.findByRole("combobox", { name: "Search documents" }),
    ).toHaveValue("plan altered");
  });

  it.each([
    [
      "from:nobody@example.com",
      "No documents match the filter from:nobody@example.com.",
    ],
    [
      "budget from:nobody@example.com",
      'No documents that match the filter from:nobody@example.com have "budget" on a page.',
    ],
    ["budget", 'We read every page of every document. "budget" is not on any of them.'],
  ])("says what a search for %s found nothing for", async (q, said) => {
    vi.mocked(api.listDocuments).mockResolvedValue({ items: [], has_more: false });
    renderDocuments(`/app/documents?q=${encodeURIComponent(q)}`);
    expect(await screen.findByText("No matches")).toBeInTheDocument();
    expect(screen.getByText(said)).toBeInTheDocument();
  });

  it("keeps every letter of fast typing", async () => {
    const user = userEvent.setup({ delay: null });
    renderDocuments("/app/documents");
    const input = await screen.findByRole("combobox", { name: "Search documents" });
    await user.type(input, "abcdefghij");
    expect(input).toHaveValue("abcdefghij");
    await waitFor(() =>
      expect(screen.getByTestId("search")).toHaveTextContent("?q=abcdefghij"),
    );
    expect(input).toHaveValue("abcdefghij");
  });

  it("says when the folders do not load, beside the documents", async () => {
    const user = userEvent.setup();
    vi.mocked(api.listFolders)
      .mockRejectedValueOnce(new Error("503"))
      .mockResolvedValue({
        items: [{ type: "folder", folder: { id: "fld_1", title: "Reports" } }],
        has_more: false,
      });
    renderDocuments("/app/documents?q=plan");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load folders",
    );
    expect(screen.getByRole("link", { name: /Q3 plan/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("link", { name: /Reports/ })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("lists the favorites above the projects, and not above search results", async () => {
    vi.mocked(api.listFavorites).mockResolvedValue({
      items: [{ resource_type: "folder", resource_id: "fld_1" }],
    });
    vi.spyOn(api, "getFolder").mockResolvedValue({ id: "fld_1", title: "Reports" });
    renderDocuments("/app/documents");
    const favorites = await screen.findByRole("navigation", { name: "Favorites" });
    expect(within(favorites).getByRole("link", { name: "Reports" })).toHaveAttribute(
      "href",
      "/app/folders/fld_1",
    );
    expect(
      favorites.compareDocumentPosition(
        screen.getByRole("heading", { name: "Projects" }),
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    cleanup();

    renderDocuments("/app/documents?q=plan");
    expect(await screen.findByRole("heading", { name: "Results" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Favorites" })).toBeNull();
  });

  it("says when the favorites do not load, and loads them on Retry", async () => {
    const user = userEvent.setup();
    vi.mocked(api.listFavorites).mockRejectedValue(new Error("503"));
    renderDocuments("/app/documents");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load your favorites",
    );

    vi.mocked(api.listFavorites).mockResolvedValue({ items: [] });
    await user.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it.each([
    ["a 503", new APIError(503, "unavailable", "unavailable")],
    ["a lost network", new TypeError("Failed to fetch")],
  ])(
    "says that a search failed with %s, with the shared error and Retry",
    async (_, error) => {
      const user = userEvent.setup();
      vi.mocked(api.listDocuments).mockRejectedValueOnce(error);
      renderDocuments("/app/documents?q=plan");
      expect(await screen.findByText("Could not search documents")).toBeInTheDocument();
      expect(
        screen.getByText("Check your connection, then try again."),
      ).toBeInTheDocument();
      expect(screen.queryByText("No matches")).toBeNull();

      await user.click(screen.getByRole("button", { name: "Retry" }));
      expect(await screen.findByRole("link", { name: /Q3 plan/ })).toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: "Search documents" })).toHaveValue(
        "plan",
      );
    },
  );

  it("tells a search that the server cannot read apart from a failure", async () => {
    vi.mocked(api.listDocuments).mockRejectedValue(
      new APIError(400, "invalid_query", "Unknown operator nope:"),
    );
    renderDocuments("/app/documents?q=nope:x");
    expect(await screen.findByText("Search query not valid")).toBeInTheDocument();
    expect(screen.getByText("Unknown operator nope:")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it("keeps the earlier documents when Show more fails, with Retry", async () => {
    const user = userEvent.setup();
    const more: Document = { id: "doc_more", title: "Later notes" };
    vi.mocked(api.listDocuments)
      .mockResolvedValueOnce({ items: [plan], has_more: true })
      .mockRejectedValueOnce(new APIError(503, "unavailable", "unavailable"))
      .mockResolvedValue({ items: [more], has_more: false });
    renderDocuments("/app/documents?q=plan");
    await user.click(
      await screen.findByRole("button", { name: "Show more documents" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load more documents",
    );
    expect(screen.getByRole("link", { name: /Q3 plan/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(
      await screen.findByRole("link", { name: /Later notes/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Q3 plan/ })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("lists the projects with their members, documents and menu", async () => {
    const user = userEvent.setup();
    vi.mocked(api.listProjects).mockResolvedValue({
      items: [
        {
          id: "fld_a",
          title: "Admins",
          role: "admin",
          members: 2,
          everyone: false,
          documents: 1,
        },
        {
          id: "fld_o",
          title: "Open",
          role: "viewer",
          members: 5,
          everyone: true,
          documents: 0,
        },
      ],
    });
    renderDocuments("/app/documents");
    const admins = (await screen.findByRole("link", { name: "Admins" })).closest("tr")!;
    expect(within(admins).getAllByText("2").length).toBeGreaterThan(0);
    const open = screen.getByRole("link", { name: "Open" }).closest("tr")!;
    expect(within(open).getAllByText(/Everyone/).length).toBeGreaterThan(0);

    // An admin has Members and Settings; a viewer has only the favorites.
    await user.click(
      within(admins).getByRole("button", { name: "Actions for Admins" }),
    );
    expect(
      await screen.findByRole("menuitem", { name: "Members" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Settings" })).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "Add to favorites" }),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await user.click(within(open).getByRole("button", { name: "Actions for Open" }));
    expect(
      await screen.findByRole("menuitem", { name: "Add to favorites" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Members" })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: "Settings" })).toBeNull();
  });
});
