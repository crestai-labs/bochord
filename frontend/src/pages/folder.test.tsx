import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api, APIError } from "@/api";
import { TooltipProvider } from "@/components/ui/tooltip";
import { FolderPage } from "./folder";

const reports = { id: "fld_reports", title: "Reports" };
const plan = { id: "doc_plan", title: "Q3 plan" };

function renderFolder() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <MemoryRouter initialEntries={["/app/folders/fld_reports"]}>
          <Routes>
            <Route path="/app/folders/:id" element={<FolderPage />} />
          </Routes>
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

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
  vi.spyOn(api, "getFolder").mockResolvedValue(reports);
  vi.spyOn(api, "listFolders").mockResolvedValue({
    items: [{ type: "document", document: plan }],
    has_more: false,
  });
});
afterEach(cleanup);

const unavailable = new APIError(503, "unavailable", "unavailable");

it("keeps the folder when only its contents fail, and does not call it empty", async () => {
  const user = userEvent.setup();
  vi.mocked(api.listFolders).mockRejectedValueOnce(unavailable);
  renderFolder();
  expect(
    await screen.findByText("Could not load what is in this folder"),
  ).toBeVisible();
  expect(screen.getByRole("heading", { name: "Reports" })).toBeVisible();
  expect(screen.getByText("Check your connection, then try again.")).toBeVisible();
  expect(screen.queryByText("Empty folder")).toBeNull();

  await user.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByRole("link", { name: /Q3 plan/ })).toBeVisible();
});

it.each([
  ["a 503", unavailable],
  ["a lost network", new TypeError("Failed to fetch")],
])("says that the folder did not load with %s, with Retry", async (_, error) => {
  const user = userEvent.setup();
  vi.mocked(api.getFolder).mockRejectedValueOnce(error);
  renderFolder();
  expect(await screen.findByText("Could not load folder")).toBeVisible();
  expect(screen.getByText("Check your connection, then try again.")).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByRole("heading", { name: "Reports" })).toBeVisible();
});

it("tells a missing folder and a denied one apart", async () => {
  vi.mocked(api.getFolder).mockRejectedValueOnce(new APIError(404, "not_found", "x"));
  renderFolder();
  expect(await screen.findByText("Folder not found")).toBeVisible();
  cleanup();
  vi.mocked(api.getFolder).mockRejectedValueOnce(new APIError(403, "forbidden", "x"));
  renderFolder();
  expect(await screen.findByText("You don't have access to this folder")).toBeVisible();
});

it("reads numbered documents in order, and by the latest when asked", async () => {
  const user = userEvent.setup();
  vi.mocked(api.listFolders).mockResolvedValue({
    items: [
      {
        type: "document",
        document: { id: "d10", title: "10 · Agents" },
        last_active: "2026-03-02T00:00:00Z",
      },
      {
        type: "document",
        document: { id: "d2", title: "2 · Prompts" },
        last_active: "2026-03-01T00:00:00Z",
      },
    ],
    has_more: false,
  });
  renderFolder();
  const order = async () =>
    (await screen.findAllByRole("link", { name: /Agents|Prompts/ })).map(
      (l) => l.textContent,
    );
  // An entry keeps its place by name, until the reader asks for the latest.
  expect((await order())[0]).toMatch(/Prompts/);
  await user.click(screen.getByRole("button", { name: "Sort by recent activity" }));
  expect((await order())[0]).toMatch(/Agents/);
  // The folder keeps the choice, so set it back for the next test.
  await user.click(screen.getByRole("button", { name: "Sort by name" }));
});

// Access is given on a project, by its admins: an admin has Members and
// Settings, an editor has neither, and a folder in a project has no Members.
it.each([
  ["an admin of the project", undefined, "admin", true],
  ["an editor of the project", undefined, "editor", false],
  ["an admin, in a folder of the project", "fld_project", "admin", false],
])("shows Members to %s: %s", async (_, parent, role, members) => {
  const user = userEvent.setup();
  vi.mocked(api.getFolder).mockResolvedValue({ ...reports, parent_folder_id: parent });
  vi.spyOn(api, "folderAccess").mockResolvedValue({ items: [], current_role: role });
  vi.mocked(api.me).mockResolvedValue({
    principal: { type: "user", id: "usr_me" },
  } as Awaited<ReturnType<typeof api.me>>);
  renderFolder();
  await screen.findByRole("heading", { name: "Reports" });
  await vi.waitFor(() => expect(api.folderAccess).toHaveBeenCalled());
  if (members)
    expect(
      await screen.findByRole("button", { name: "Project members" }),
    ).toBeVisible();
  else expect(screen.queryByRole("button", { name: "Project members" })).toBeNull();
  await user.click(screen.getByRole("button", { name: "More folder actions" }));
  await screen.findByRole("menuitem", { name: "New subfolder" });
  expect(!!screen.queryByRole("menuitem", { name: "Settings" })).toBe(members);
});

// My project takes no members and keeps its name: its owner has neither
// Members nor Settings, and it says that only they see it.
it("shows My project to its owner without Members or Settings", async () => {
  const user = userEvent.setup();
  const me = { type: "user" as const, id: "usr_me" };
  vi.mocked(api.getFolder).mockResolvedValue({
    id: "fld_reports",
    title: "My project",
    personal: true,
    owner: me,
  });
  vi.mocked(api.me).mockResolvedValue({ principal: me });
  renderFolder();
  await screen.findByRole("heading", { name: "My project" });
  expect(screen.getByText(/Only you see it/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Project members" })).toBeNull();
  await user.click(screen.getByRole("button", { name: "More folder actions" }));
  await screen.findByRole("menuitem", { name: "New subfolder" });
  expect(
    screen.getByRole("menuitem", { name: "Upload an HTML file" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("menuitem", { name: "Settings" })).toBeNull();
  expect(screen.queryByRole("menuitem", { name: /Delete/ })).toBeNull();
});
