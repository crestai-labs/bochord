import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "@/api";
import { AccountMenu } from "@/components/layout/topbar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { documentIDOf } from "@/lib/document-id";
import { AdminPage } from "./admin";

const now = new Date().toISOString();
const ana = { id: "usr_ana", email: "ana@example.com", name: "Ana", disabled: false };
const raj = { id: "usr_raj", email: "raj@example.com", name: "Raj", disabled: true };

function stubMe(admin: boolean) {
  vi.spyOn(api, "me").mockResolvedValue({
    principal: { type: "user", id: ana.id },
    user: { type: "user", id: ana.id, email: ana.email, name: ana.name },
    ...(admin ? { admin: true } : {}),
  });
}

function stubLists() {
  vi.spyOn(api, "adminUsers").mockResolvedValue({
    items: [
      {
        ...ana,
        first_login_at: now,
        last_login_at: now,
        admin: true,
        projects: 1,
        service_accounts: 0,
      },
      {
        ...raj,
        first_login_at: now,
        last_login_at: now,
        disabled_at: now,
        admin: false,
        projects: 2,
        service_accounts: 1,
      },
    ],
  });
  vi.spyOn(api, "adminServiceAccounts").mockResolvedValue({
    items: [
      {
        id: "sa_1",
        name: "job@raj.bot",
        owner: raj,
        created_at: now,
        disabled: true,
        admin_disabled: true,
        last_used_at: now,
      },
    ],
  });
  vi.spyOn(api, "adminProjects").mockResolvedValue({
    items: [
      {
        id: "fld_team",
        title: "Team",
        personal: false,
        owner: { type: "user", ...ana },
        members: 3,
        everyone: false,
        documents: 4,
        last_updated: now,
      },
      {
        id: "fld_old",
        title: "Old team",
        personal: false,
        owner: { type: "user", ...raj },
        members: 2,
        everyone: true,
        documents: 1,
        last_updated: now,
      },
      {
        id: "fld_mine",
        personal: true,
        owner: { type: "user", ...raj },
        everyone: false,
        documents: 5,
      },
    ],
  });
  vi.spyOn(api, "adminScripts").mockResolvedValue({
    per_document: true,
    items: [
      {
        document_id: "doc_secret",
        readable: false,
        project_id: "fld_old",
        project_title: "Old team",
        project_personal: false,
        owner: { type: "user", ...raj },
        allowed_at: now,
      },
      {
        document_id: "doc_chart",
        readable: true,
        title: "Chart",
        project_id: "fld_team",
        project_title: "Team",
        project_personal: false,
        owner: { type: "user", ...ana },
      },
    ],
  });
  vi.spyOn(api, "adminActions").mockResolvedValue({
    items: [
      {
        id: "adm_1",
        actor: ana,
        action: "user.disable",
        target_type: "user",
        target_id: raj.id,
        target_label: raj.email,
        at: now,
      },
    ],
  });
}

function renderWith(node: React.ReactNode) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <TooltipProvider>
        <MemoryRouter>{node}</MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

const section = (name: string) => screen.findByRole("region", { name });

async function openRowMenu(name: string) {
  await userEvent.click(
    await screen.findByRole("button", { name: `Actions for ${name}` }),
  );
}

describe("AdminPage", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("is not found for anyone but an administrator", async () => {
    stubMe(false);
    const users = vi.spyOn(api, "adminUsers");
    renderWith(<AdminPage />);
    expect(await screen.findByText("Page not found")).toBeTruthy();
    expect(users).not.toHaveBeenCalled();
  });

  it("shows the users, bots, projects, scripts and the record", async () => {
    stubMe(true);
    stubLists();
    renderWith(<AdminPage />);
    for (const name of [
      "Users",
      "Service accounts",
      "Projects",
      "Scripts",
      "Activity",
    ]) {
      expect(await section(name)).toBeTruthy();
    }
    const users = await section("Users");
    expect(await within(users).findByText("Administrator")).toBeTruthy();
    expect(within(users).getAllByText("Suspended").length).toBeGreaterThan(0);
    const bots = await section("Service accounts");
    expect(await within(bots).findByText("job@raj.bot")).toBeTruthy();
    // My project names its owner, never a title.
    const projects = await section("Projects");
    expect(await within(projects).findByText("My project of Raj")).toBeTruthy();
    expect(within(projects).getAllByText("Everyone").length).toBeGreaterThan(0);
    // A document the administrator may not open shows by its ID.
    const scripts = await section("Scripts");
    expect(await within(scripts).findByText("doc_secret")).toBeTruthy();
    expect(within(scripts).getByText("You are not a member")).toBeTruthy();
    expect(within(scripts).getByRole("link", { name: "Chart" })).toBeTruthy();
    const activity = await section("Activity");
    expect(await within(activity).findByText("Suspended user")).toBeTruthy();
  });

  it("does not let an administrator suspend themselves, and asks before suspending", async () => {
    stubMe(true);
    stubLists();
    const toggle = vi.spyOn(api, "adminSetUserDisabled").mockResolvedValue(undefined);
    renderWith(<AdminPage />);
    await openRowMenu("Ana");
    const self = await screen.findByRole("menuitem", {
      name: "You cannot suspend yourself",
    });
    expect(self.getAttribute("aria-disabled")).toBe("true");
    await userEvent.keyboard("{Escape}");
    await openRowMenu("Raj");
    await userEvent.click(await screen.findByRole("menuitem", { name: "Restore" }));
    await userEvent.click(await screen.findByRole("button", { name: "Restore" }));
    await waitFor(() => expect(toggle).toHaveBeenCalledWith(raj.id, false));
  });

  it("moves only the project of a suspended owner", async () => {
    stubMe(true);
    stubLists();
    const transfer = vi.spyOn(api, "adminTransferProject").mockResolvedValue(undefined);
    renderWith(<AdminPage />);
    await openRowMenu("Team");
    const active = await screen.findByRole("menuitem", {
      name: "Transfer (owner is active)",
    });
    expect(active.getAttribute("aria-disabled")).toBe("true");
    await userEvent.keyboard("{Escape}");
    await openRowMenu("Old team");
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Transfer ownership" }),
    );
    await userEvent.type(
      await screen.findByRole("textbox", { name: "Email of the new owner" }),
      "ana@example.com",
    );
    await userEvent.click(screen.getByRole("button", { name: "Transfer ownership" }));
    await waitFor(() =>
      expect(transfer).toHaveBeenCalledWith("fld_old", "ana@example.com"),
    );
  });

  it("revokes the scripts of a document it cannot open", async () => {
    stubMe(true);
    stubLists();
    const set = vi.spyOn(api, "adminSetScriptsAllowed").mockResolvedValue(undefined);
    renderWith(<AdminPage />);
    await openRowMenu("doc_secret");
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Revoke scripts" }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Revoke" }));
    await waitFor(() => expect(set).toHaveBeenCalledWith("doc_secret", false));
  });

  it("has no My project actions", async () => {
    stubMe(true);
    stubLists();
    renderWith(<AdminPage />);
    await screen.findByText("My project of Raj");
    expect(
      screen.queryByRole("button", { name: "Actions for My project of Raj" }),
    ).toBeNull();
  });
});

describe("AccountMenu", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it.each([true, false])(
    "links the administration for an administrator: %s",
    async (admin) => {
      stubMe(admin);
      renderWith(<AccountMenu user={{ type: "user", id: ana.id, name: ana.name }} />);
      await waitFor(() => expect(api.me).toHaveBeenCalled());
      await userEvent.click(screen.getByRole("button", { name: "Account menu" }));
      await screen.findByRole("menuitem", { name: "Profile" });
      if (admin) {
        expect(
          await screen.findByRole("menuitem", { name: "Administration" }),
        ).toBeTruthy();
      } else {
        expect(screen.queryByRole("menuitem", { name: "Administration" })).toBeNull();
      }
    },
  );
});

describe("documentIDOf", () => {
  it("takes the ID from a link or the ID", () => {
    expect(documentIDOf(" doc_abc ")).toBe("doc_abc");
    expect(documentIDOf("https://bochord.example/app/d/doc_abc?c=1")).toBe("doc_abc");
  });
});
