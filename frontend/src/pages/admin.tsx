import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowRightLeft,
  Code,
  Lock,
  MoreHorizontal,
  Power,
  RotateCcw,
  ShieldOff,
  Users,
} from "lucide-react";
import { Page, PageHeader } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/misc";
import { RelativeTime } from "@/components/ui/relative-time";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
} from "@/components/ui/dropdown";
import { LoadErrorLine } from "@/components/error-state";
import { SectionHeading } from "@/components/browse/home-sections";
import { ENTRY_ROW, EntryTable, WIDE_ONLY } from "@/components/browse/entry-table";
import {
  api,
  APIError,
  type AdminAction,
  type AdminPrincipal,
  type AdminProject,
  type AdminScript,
  type AdminServiceAccount,
  type AdminUser,
} from "@/api";
import { cn } from "@/lib/cn";
import { documentIDOf } from "@/lib/document-id";
import { beat } from "@/lib/enter";
import { errorMessage } from "@/lib/errors";
import { useMe } from "@/lib/hooks";
import { queryKeys } from "@/lib/queryKeys";
import { useTitle } from "@/lib/use-title";
import { NotFoundPage } from "./not-found";

// The administration of the server, for its administrators: who can reach
// what, and the record of what the administrators did. It never shows what is
// in a project, as the server never sends it.
export function AdminPage() {
  const me = useMe();
  if (me.isLoading) {
    return (
      <Page>
        <Skeleton className="mb-8 h-8 w-48" />
        <Skeleton className="h-40 w-full" />
      </Page>
    );
  }
  if (!me.data?.admin) return <NotFoundPage />;
  return <Administration self={me.data.principal.id} />;
}

function Administration({ self }: { self: string }) {
  useTitle("Administration");
  return (
    <Page>
      <PageHeader
        title="Administration"
        description="Who can reach what on this server. Administrators do not see what is in a project they are not a member of."
      />
      <div className="enter space-y-12" style={beat(2)}>
        <UsersSection self={self} />
        <BotsSection />
        <ProjectsSection />
        <ScriptsSection />
        <ActivitySection />
      </div>
    </Page>
  );
}

// useAdminList reads one list of the administration.
function useAdminList<T>(list: string, fn: () => Promise<T>) {
  return useQuery({
    queryKey: queryKeys.admin(list),
    queryFn: fn,
    meta: { suppressGlobalError: true },
  });
}

// useAdminAction runs an action of the administration, then reads every list
// again: an action shows in the record, and a stopped person in the lists of
// bots and projects.
function useAdminAction<V>(fn: (v: V) => Promise<unknown>, done: (v: V) => string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (_, v) => {
      toast.success(done(v));
      qc.invalidateQueries({ queryKey: queryKeys.adminAll() });
    },
    onError: (e) => toast.error(errorMessage(e, "That did not work")),
  });
}

function AdminSection({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={title}>
      <SectionHeading title={title}>{actions}</SectionHeading>
      <p className="-mt-2 mb-4 max-w-[72ch] text-sm text-[var(--color-fg-muted)]">
        {description}
      </p>
      {children}
    </section>
  );
}

// ListBody shows a list that loads, failed or is empty, else its table.
function ListBody<T extends { items: unknown[] }>({
  query,
  what,
  children,
}: {
  query: ReturnType<typeof useAdminList<T>>;
  what: string;
  children: (data: T) => ReactNode;
}) {
  if (query.isLoading) return <Skeleton className="h-24 w-full" />;
  if (!query.data) {
    return (
      <LoadErrorLine boxed query={query}>
        Could not load the {what}.
      </LoadErrorLine>
    );
  }
  if (!query.data.items.length) {
    return <p className="text-sm text-[var(--color-fg-muted)]">No {what}.</p>;
  }
  return <>{children(query.data)}</>;
}

// Muted is the second line of a cell, and the line that narrow screens show
// in place of the hidden columns.
function Muted({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
  return (
    <div
      className={cn(
        "mt-0.5 truncate text-xs text-[var(--color-fg-muted)]",
        narrow && "sm:hidden",
      )}
    >
      {children}
    </div>
  );
}

function Name({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-medium [overflow-wrap:anywhere]">
      {children}
    </div>
  );
}

const CELL = "px-4 py-3";
const MUTED_CELL = cn(CELL, "text-[var(--color-fg-muted)]", WIDE_ONLY);

function When({ iso }: { iso?: string }) {
  return iso ? <RelativeTime iso={iso} /> : <span>—</span>;
}

function RowMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Actions for ${label}`}
          className="text-[var(--color-fg-muted)]"
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownTrigger>
      <DropdownContent align="end">{children}</DropdownContent>
    </Dropdown>
  );
}

// Confirm asks before an action of the administration.
function Confirm({
  open,
  onOpenChange,
  title,
  description,
  action,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  action: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{action}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function personLabel(p: { name?: string; email?: string; id: string }) {
  return p.name || p.email || p.id;
}

// Who names a person or a bot: the name, and the email under it.
function Who({ p }: { p: AdminPrincipal | AdminServiceAccount["owner"] }) {
  const label = "type" in p && p.type === "anyone" ? "Everyone" : personLabel(p);
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-2 [overflow-wrap:anywhere]">
        {label}
        {p.disabled && <Badge variant="warning">Suspended</Badge>}
      </div>
      {p.email && p.email !== label && (
        <div className="truncate text-xs text-[var(--color-fg-muted)]">{p.email}</div>
      )}
    </div>
  );
}

function UsersSection({ self }: { self: string }) {
  const users = useAdminList("users", api.adminUsers);
  return (
    <AdminSection
      title="Users"
      description="Everyone who signed in, or whom a document was shared with. A suspended user cannot sign in, and their sessions and the keys of their bots stop working."
    >
      <ListBody query={users} what="users">
        {(data) => (
          <EntryTable
            columns={[
              "User",
              "Status",
              "Projects",
              "Bots",
              "First sign-in",
              "Last sign-in",
              "",
            ]}
            widths={{ Status: "w-28", Projects: "w-24", Bots: "w-20" }}
            wideOnly={["Status", "Projects", "Bots", "First sign-in", "Last sign-in"]}
          >
            {data.items.map((u) => (
              <UserRow key={u.id} user={u} self={u.id === self} />
            ))}
          </EntryTable>
        )}
      </ListBody>
    </AdminSection>
  );
}

function UserRow({ user, self }: { user: AdminUser; self: boolean }) {
  const [confirm, setConfirm] = useState(false);
  const label = personLabel(user);
  const toggle = useAdminAction(
    (off: boolean) => api.adminSetUserDisabled(user.id, off),
    (off) => `${off ? "Suspended" : "Restored"} ${label}.`,
  );
  const status = user.disabled ? "Suspended" : "Active";
  return (
    <tr className={cn("border-t", ENTRY_ROW)}>
      <td className={CELL}>
        <Name>
          {label}
          {user.admin && <Badge variant="accent">Administrator</Badge>}
          {user.disabled && (
            <Badge variant="warning" className="sm:hidden">
              Suspended
            </Badge>
          )}
        </Name>
        {user.email !== label && <Muted>{user.email}</Muted>}
        <Muted narrow>
          {count(user.projects, "project")} · {count(user.service_accounts, "bot")} ·
          last sign-in <When iso={user.last_login_at} />
        </Muted>
      </td>
      <td className={cn(CELL, WIDE_ONLY)}>
        <Badge variant={user.disabled ? "warning" : "muted"}>{status}</Badge>
      </td>
      <td className={cn(MUTED_CELL, "tabular-nums")}>{user.projects}</td>
      <td className={cn(MUTED_CELL, "tabular-nums")}>{user.service_accounts}</td>
      <td className={cn(MUTED_CELL, "whitespace-nowrap")}>
        <When iso={user.first_login_at} />
      </td>
      <td className={cn(MUTED_CELL, "whitespace-nowrap")}>
        <When iso={user.last_login_at} />
      </td>
      <td className="px-2 py-3 text-right">
        <RowMenu label={label}>
          {user.disabled ? (
            <DropdownItem onSelect={() => setConfirm(true)}>
              <RotateCcw className="h-4 w-4" /> Restore
            </DropdownItem>
          ) : (
            <DropdownItem disabled={self} onSelect={() => setConfirm(true)}>
              <Power className="h-4 w-4" />
              {self ? "You cannot suspend yourself" : "Suspend"}
            </DropdownItem>
          )}
        </RowMenu>
        <Confirm
          open={confirm}
          onOpenChange={setConfirm}
          title={`${user.disabled ? "Restore" : "Suspend"} ${label}?`}
          description={
            user.disabled
              ? "They can sign in again, and the keys of their bots work again. Their ended sessions stay ended."
              : "They are signed out everywhere and cannot sign in. Their CLI tokens end, and the keys of their bots stop working."
          }
          action={user.disabled ? "Restore" : "Suspend"}
          onConfirm={() => toggle.mutate(!user.disabled)}
        />
      </td>
    </tr>
  );
}

function botStatus(b: AdminServiceAccount) {
  if (b.admin_disabled) return { label: "Suspended", variant: "warning" as const };
  if (b.disabled) return { label: "Disabled by owner", variant: "muted" as const };
  return { label: "Active", variant: "muted" as const };
}

function BotsSection() {
  const bots = useAdminList("service-accounts", api.adminServiceAccounts);
  return (
    <AdminSection
      title="Service accounts"
      description="The bots of every user. A suspended bot's keys stop working, and only an administrator restores it."
    >
      <ListBody query={bots} what="service accounts">
        {(data) => (
          <EntryTable
            columns={["Bot", "Owner", "Status", "Created", "Last used", ""]}
            widths={{
              Owner: "w-48",
              Status: "w-36",
              Created: "w-32",
              "Last used": "w-32",
            }}
            wideOnly={["Owner", "Status", "Created", "Last used"]}
          >
            {data.items.map((b) => (
              <BotRow key={b.id} bot={b} />
            ))}
          </EntryTable>
        )}
      </ListBody>
    </AdminSection>
  );
}

function BotRow({ bot }: { bot: AdminServiceAccount }) {
  const [confirm, setConfirm] = useState(false);
  const status = botStatus(bot);
  const toggle = useAdminAction(
    (off: boolean) => api.adminSetServiceAccountDisabled(bot.id, off),
    (off) => `${off ? "Suspended" : "Restored"} ${bot.name}.`,
  );
  return (
    <tr className={cn("border-t", ENTRY_ROW)}>
      <td className={CELL}>
        <Name>
          <span className="font-mono text-[13px]">{bot.name}</span>
          {bot.disabled && (
            <Badge variant={status.variant} className="sm:hidden">
              {status.label}
            </Badge>
          )}
        </Name>
        <Muted narrow>
          {personLabel(bot.owner)} · last used <When iso={bot.last_used_at} />
        </Muted>
      </td>
      <td className={cn(CELL, WIDE_ONLY)}>
        <Who p={bot.owner} />
      </td>
      <td className={cn(CELL, WIDE_ONLY)}>
        <Badge variant={status.variant}>{status.label}</Badge>
      </td>
      <td className={cn(MUTED_CELL, "whitespace-nowrap")}>
        <When iso={bot.created_at} />
      </td>
      <td className={cn(MUTED_CELL, "whitespace-nowrap")}>
        <When iso={bot.last_used_at} />
      </td>
      <td className="px-2 py-3 text-right">
        <RowMenu label={bot.name}>
          {bot.admin_disabled ? (
            <DropdownItem onSelect={() => setConfirm(true)}>
              <RotateCcw className="h-4 w-4" /> Restore
            </DropdownItem>
          ) : (
            <DropdownItem onSelect={() => setConfirm(true)}>
              <Power className="h-4 w-4" /> Suspend
            </DropdownItem>
          )}
        </RowMenu>
        <Confirm
          open={confirm}
          onOpenChange={setConfirm}
          title={`${bot.admin_disabled ? "Restore" : "Suspend"} ${bot.name}?`}
          description={
            bot.admin_disabled
              ? "Its keys work again, unless its owner is suspended."
              : "Its keys stop working at once. Its owner cannot restore it."
          }
          action={bot.admin_disabled ? "Restore" : "Suspend"}
          onConfirm={() => toggle.mutate(!bot.admin_disabled)}
        />
      </td>
    </tr>
  );
}

function ProjectsSection() {
  const projects = useAdminList("projects", api.adminProjects);
  return (
    <AdminSection
      title="Projects"
      description="Every project and who owns it. Of My project of each person, only that it exists and how many documents it holds. The project of a suspended person moves to another owner."
    >
      <ListBody query={projects} what="projects">
        {(data) => (
          <EntryTable
            columns={["Project", "Owner", "Members", "Documents", "Updated", ""]}
            widths={{
              Owner: "w-48",
              Members: "w-28",
              Documents: "w-28",
              Updated: "w-32",
            }}
            wideOnly={["Owner", "Members", "Documents", "Updated"]}
          >
            {data.items.map((p) => (
              <ProjectRow key={p.id} project={p} />
            ))}
          </EntryTable>
        )}
      </ListBody>
    </AdminSection>
  );
}

function projectName(p: AdminProject) {
  return p.personal ? `My project of ${personLabel(p.owner)}` : p.title || p.id;
}

// count is a number of things, as "1 bot" or "2 bots".
function count(n: number, thing: string) {
  return `${n} ${thing}${n === 1 ? "" : "s"}`;
}

function membersLabel(p: AdminProject) {
  if (p.personal) return "Only the owner";
  return p.everyone ? "Everyone" : String(p.members ?? 1);
}

function ProjectRow({ project }: { project: AdminProject }) {
  const [membersOpen, setMembersOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const name = projectName(project);
  const movable =
    !project.personal && project.owner.type === "user" && project.owner.disabled;
  const documents = count(project.documents, "document");
  return (
    <tr className={cn("border-t", ENTRY_ROW)}>
      <td className={CELL}>
        <Name>
          {project.personal ? (
            <span className="flex items-center gap-2 text-[var(--color-fg-muted)]">
              <Lock className="h-3.5 w-3.5 shrink-0" /> {name}
            </span>
          ) : (
            name
          )}
        </Name>
        <Muted narrow>
          {project.personal ? "" : `${personLabel(project.owner)} · `}
          {project.personal || project.everyone
            ? membersLabel(project)
            : count(project.members ?? 1, "member")}{" "}
          · {documents}
          {project.owner.disabled ? " · owner suspended" : ""}
        </Muted>
      </td>
      <td className={cn(CELL, WIDE_ONLY)}>
        <Who p={project.owner} />
      </td>
      <td className={MUTED_CELL}>{membersLabel(project)}</td>
      <td className={cn(MUTED_CELL, "tabular-nums")}>{project.documents}</td>
      <td className={cn(MUTED_CELL, "whitespace-nowrap")}>
        <When iso={project.last_updated} />
      </td>
      <td className="px-2 py-3 text-right">
        {project.personal ? null : (
          <>
            <RowMenu label={name}>
              <DropdownItem onSelect={() => setMembersOpen(true)}>
                <Users className="h-4 w-4" /> Members
              </DropdownItem>
              <DropdownItem disabled={!movable} onSelect={() => setTransferOpen(true)}>
                <ArrowRightLeft className="h-4 w-4" />
                {movable ? "Transfer ownership" : "Transfer (owner is active)"}
              </DropdownItem>
            </RowMenu>
            <MembersDialog
              open={membersOpen}
              onOpenChange={setMembersOpen}
              project={project}
            />
            <TransferDialog
              open={transferOpen}
              onOpenChange={setTransferOpen}
              project={project}
            />
          </>
        )}
      </td>
    </tr>
  );
}

function MembersDialog({
  open,
  onOpenChange,
  project,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: AdminProject;
}) {
  const members = useQuery({
    queryKey: queryKeys.admin(`members:${project.id}`),
    queryFn: () => api.adminProjectMembers(project.id),
    enabled: open,
    meta: { suppressGlobalError: true },
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Members</DialogTitle>
          <DialogDescription>{projectName(project)}</DialogDescription>
        </DialogHeader>
        {members.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : !members.data ? (
          <LoadErrorLine query={members}>Could not load the members.</LoadErrorLine>
        ) : (
          <ul className="divide-y divide-[var(--color-border)] text-left text-sm">
            {members.data.items.map((m) => (
              <li
                key={`${m.principal.type}:${m.principal.id}`}
                className="flex items-center justify-between gap-3 py-2"
              >
                <Who p={m.principal} />
                <Badge variant="muted" className="shrink-0 capitalize">
                  {m.role}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}

function TransferDialog({
  open,
  onOpenChange,
  project,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: AdminProject;
}) {
  const [address, setAddress] = useState("");
  const name = projectName(project);
  const transfer = useAdminAction(
    (to: string) => api.adminTransferProject(project.id, to),
    (to) => `${to} owns “${name}” now.`,
  );
  const to = address.trim();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Transfer ownership</DialogTitle>
          <DialogDescription>{name}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (to && !transfer.isPending)
              transfer.mutate(to, { onSuccess: () => onOpenChange(false) });
          }}
        >
          <p className="text-sm text-[var(--color-fg-muted)]">
            {personLabel(project.owner)} is suspended. Give the project to a person who
            signed in once. {personLabel(project.owner)} stays as an editor.
          </p>
          <Field label="New owner">
            <Input
              aria-label="Email of the new owner"
              placeholder="name@example.com"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={!to} busy={transfer.isPending}>
              Transfer ownership
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ScriptsSection() {
  const scripts = useAdminList("scripts", api.adminScripts);
  const [allowOpen, setAllowOpen] = useState(false);
  return (
    <AdminSection
      title="Scripts"
      description="The documents whose scripts run. You see the title only of a document you can open, and allow the scripts only of such a document."
      actions={
        <Button variant="outline" size="md" onClick={() => setAllowOpen(true)}>
          <Code className="h-4 w-4" /> Allow scripts
        </Button>
      }
    >
      {scripts.data && !scripts.data.per_document && (
        <p className="mb-4 text-sm text-[var(--color-fg-muted)]">
          This server runs the scripts of every document (BOCHORD_RENDER_SCRIPTS=allow).
        </p>
      )}
      <ListBody query={scripts} what="documents with scripts">
        {(data) => (
          <EntryTable
            columns={["Document", "Project", "Owner", "Allowed", ""]}
            widths={{ Project: "w-44", Owner: "w-48", Allowed: "w-32" }}
            wideOnly={["Project", "Owner", "Allowed"]}
          >
            {data.items.map((s) => (
              <ScriptRow key={s.document_id} script={s} />
            ))}
          </EntryTable>
        )}
      </ListBody>
      <AllowScriptsDialog open={allowOpen} onOpenChange={setAllowOpen} />
    </AdminSection>
  );
}

function scriptProject(s: AdminScript) {
  return s.project_personal ? "My project" : s.project_title || "—";
}

function ScriptRow({ script }: { script: AdminScript }) {
  const [confirm, setConfirm] = useState(false);
  const label = script.readable && script.title ? script.title : script.document_id;
  const revoke = useAdminAction(
    () => api.adminSetScriptsAllowed(script.document_id, false),
    () => `The scripts of ${label} no longer run.`,
  );
  return (
    <tr className={cn("border-t", ENTRY_ROW)}>
      <td className={CELL}>
        <Name>
          {script.readable ? (
            <Link to={`/app/d/${script.document_id}`} className="hover:underline">
              {label}
            </Link>
          ) : (
            <span className="font-mono text-[13px]">{script.document_id}</span>
          )}
        </Name>
        {script.readable ? (
          <Muted>{script.document_id}</Muted>
        ) : (
          <Muted>You are not a member</Muted>
        )}
        <Muted narrow>
          {scriptProject(script)} · {personLabel(script.owner)}
        </Muted>
      </td>
      <td className={cn(CELL, WIDE_ONLY, "[overflow-wrap:anywhere]")}>
        {scriptProject(script)}
      </td>
      <td className={cn(CELL, WIDE_ONLY)}>
        <Who p={script.owner} />
      </td>
      <td className={cn(MUTED_CELL, "whitespace-nowrap")}>
        <When iso={script.allowed_at} />
      </td>
      <td className="px-2 py-3 text-right">
        <RowMenu label={label}>
          <DropdownItem onSelect={() => setConfirm(true)}>
            <ShieldOff className="h-4 w-4" /> Revoke scripts
          </DropdownItem>
        </RowMenu>
        <Confirm
          open={confirm}
          onOpenChange={setConfirm}
          title={`Revoke the scripts of ${label}?`}
          description="The document renders without its scripts from the next time it opens."
          action="Revoke"
          onConfirm={() => revoke.mutate(undefined)}
        />
      </td>
    </tr>
  );
}

function AllowScriptsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [input, setInput] = useState("");
  const doc = documentIDOf(input);
  const qc = useQueryClient();
  const allow = useMutation({
    mutationFn: (id: string) => api.adminSetScriptsAllowed(id, true),
    onSuccess: () => {
      toast.success("The scripts of the document run now.");
      qc.invalidateQueries({ queryKey: queryKeys.adminAll() });
      setInput("");
      onOpenChange(false);
    },
    onError: (e) =>
      toast.error(
        e instanceof APIError && e.status === 404
          ? "No document you can open has that ID."
          : errorMessage(e, "Could not allow the scripts"),
      ),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Allow scripts</DialogTitle>
          <DialogDescription>
            Only of a document that you can open. Its scripts run for everyone who opens
            it.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (doc && !allow.isPending) allow.mutate(doc);
          }}
        >
          <Field label="Document">
            <Input
              aria-label="Document ID or link"
              placeholder="doc_… or a link to the document"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={!doc} busy={allow.isPending}>
              Allow scripts
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const ACTIONS: Record<string, string> = {
  "user.disable": "Suspended user",
  "user.enable": "Restored user",
  "service_account.disable": "Suspended bot",
  "service_account.enable": "Restored bot",
  "project.transfer": "Transferred project",
  "scripts.allow": "Allowed scripts",
  "scripts.revoke": "Revoked scripts",
};

function ActivitySection() {
  const actions = useAdminList("actions", api.adminActions);
  return (
    <AdminSection
      title="Activity"
      description="What the administrators did, the newest first."
    >
      <ListBody query={actions} what="actions yet">
        {(data) => (
          <EntryTable
            columns={["Action", "By", "When"]}
            widths={{ By: "w-48", When: "w-32" }}
            wideOnly={["By", "When"]}
          >
            {data.items.map((a) => (
              <ActionRow key={a.id} action={a} />
            ))}
          </EntryTable>
        )}
      </ListBody>
    </AdminSection>
  );
}

function ActionRow({ action }: { action: AdminAction }) {
  return (
    <tr className={cn("border-t", ENTRY_ROW)}>
      <td className={CELL}>
        <div className="[overflow-wrap:anywhere]">
          <span className="font-medium">{ACTIONS[action.action] || action.action}</span>{" "}
          {action.target_label || action.target_id}
        </div>
        {action.detail && <Muted>{action.detail}</Muted>}
        <Muted narrow>
          {personLabel(action.actor)} · <When iso={action.at} />
        </Muted>
      </td>
      <td className={cn(MUTED_CELL, "[overflow-wrap:anywhere]")}>
        {personLabel(action.actor)}
      </td>
      <td className={cn(MUTED_CELL, "whitespace-nowrap")}>
        <When iso={action.at} />
      </td>
    </tr>
  );
}
