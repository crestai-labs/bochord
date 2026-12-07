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
import { roleLabel } from "@/lib/constants";
import { useMe } from "@/lib/hooks";
import { queryKeys } from "@/lib/queryKeys";
import { useTitle } from "@/lib/use-title";
import { NotFoundPage } from "./not-found";
import { t as gt, useT } from "@/i18n";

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
  const t = useT();
  useTitle(t("admin.title"));
  return (
    <Page>
      <PageHeader title={t("admin.title")} description={t("admin.description")} />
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
    onError: (e) => toast.error(errorMessage(e, gt("admin.actionFailed"))),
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
  failed,
  empty,
  children,
}: {
  query: ReturnType<typeof useAdminList<T>>;
  failed: string;
  empty: string;
  children: (data: T) => ReactNode;
}) {
  if (query.isLoading) return <Skeleton className="h-24 w-full" />;
  if (!query.data) {
    return (
      <LoadErrorLine boxed query={query}>
        {failed}
      </LoadErrorLine>
    );
  }
  if (!query.data.items.length) {
    return <p className="text-sm text-[var(--color-fg-muted)]">{empty}</p>;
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
  const t = useT();
  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("admin.actionsFor", { name: label })}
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
  const t = useT();
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("admin.cancel")}</AlertDialogCancel>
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
  const t = useT();
  const label =
    "type" in p && p.type === "anyone" ? t("admin.everyone") : personLabel(p);
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-2 [overflow-wrap:anywhere]">
        {label}
        {p.disabled && <Badge variant="warning">{t("admin.suspended")}</Badge>}
      </div>
      {p.email && p.email !== label && (
        <div className="truncate text-xs text-[var(--color-fg-muted)]">{p.email}</div>
      )}
    </div>
  );
}

function UsersSection({ self }: { self: string }) {
  const t = useT();
  const users = useAdminList("users", api.adminUsers);
  const status = t("admin.colStatus");
  const projects = t("admin.colProjects");
  const bots = t("admin.colBots");
  const firstSignIn = t("admin.colFirstSignIn");
  const lastSignIn = t("admin.colLastSignIn");
  return (
    <AdminSection title={t("admin.users")} description={t("admin.usersDescription")}>
      <ListBody
        query={users}
        failed={t("admin.usersLoadFailed")}
        empty={t("admin.usersEmpty")}
      >
        {(data) => (
          <EntryTable
            columns={[
              t("admin.colUser"),
              status,
              projects,
              bots,
              firstSignIn,
              lastSignIn,
              "",
            ]}
            widths={{ [status]: "w-28", [projects]: "w-28", [bots]: "w-20" }}
            wideOnly={[status, projects, bots, firstSignIn, lastSignIn]}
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
  const t = useT();
  const [confirm, setConfirm] = useState(false);
  const label = personLabel(user);
  const toggle = useAdminAction(
    (off: boolean) => api.adminSetUserDisabled(user.id, off),
    (off) => t(off ? "admin.suspendedName" : "admin.restored", { name: label }),
  );
  const status = user.disabled ? t("admin.suspended") : t("admin.active");
  return (
    <tr className={cn("border-t", ENTRY_ROW)}>
      <td className={CELL}>
        <Name>
          {label}
          {user.admin && <Badge variant="accent">{t("admin.administrator")}</Badge>}
          {user.disabled && (
            <Badge variant="warning" className="sm:hidden">
              {t("admin.suspended")}
            </Badge>
          )}
        </Name>
        {user.email !== label && <Muted>{user.email}</Muted>}
        <Muted narrow>
          {t("admin.projectCount", { count: user.projects })} ·{" "}
          {t("admin.botCount", { count: user.service_accounts })} ·{" "}
          {t("admin.lastSignIn")} <When iso={user.last_login_at} />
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
              <RotateCcw className="h-4 w-4" /> {t("admin.restore")}
            </DropdownItem>
          ) : (
            <DropdownItem disabled={self} onSelect={() => setConfirm(true)}>
              <Power className="h-4 w-4" />
              {self ? t("admin.cannotSuspendSelf") : t("admin.suspend")}
            </DropdownItem>
          )}
        </RowMenu>
        <Confirm
          open={confirm}
          onOpenChange={setConfirm}
          title={t(user.disabled ? "admin.restoreAsk" : "admin.suspendAsk", {
            name: label,
          })}
          description={
            user.disabled ? t("admin.restoreUserText") : t("admin.suspendUserText")
          }
          action={user.disabled ? t("admin.restore") : t("admin.suspend")}
          onConfirm={() => toggle.mutate(!user.disabled)}
        />
      </td>
    </tr>
  );
}

function botStatus(b: AdminServiceAccount) {
  if (b.admin_disabled)
    return { label: gt("admin.suspended"), variant: "warning" as const };
  if (b.disabled)
    return { label: gt("admin.disabledByOwner"), variant: "muted" as const };
  return { label: gt("admin.active"), variant: "muted" as const };
}

function BotsSection() {
  const t = useT();
  const bots = useAdminList("service-accounts", api.adminServiceAccounts);
  const owner = t("admin.colOwner");
  const status = t("admin.colStatus");
  const created = t("admin.colCreated");
  const lastUsed = t("admin.colLastUsed");
  return (
    <AdminSection title={t("admin.bots")} description={t("admin.botsDescription")}>
      <ListBody
        query={bots}
        failed={t("admin.botsLoadFailed")}
        empty={t("admin.botsEmpty")}
      >
        {(data) => (
          <EntryTable
            columns={[t("admin.colBot"), owner, status, created, lastUsed, ""]}
            widths={{
              [owner]: "w-48",
              [status]: "w-36",
              [created]: "w-32",
              [lastUsed]: "w-32",
            }}
            wideOnly={[owner, status, created, lastUsed]}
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
  const t = useT();
  const [confirm, setConfirm] = useState(false);
  const status = botStatus(bot);
  const toggle = useAdminAction(
    (off: boolean) => api.adminSetServiceAccountDisabled(bot.id, off),
    (off) => t(off ? "admin.suspendedName" : "admin.restored", { name: bot.name }),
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
          {personLabel(bot.owner)} · {t("admin.lastUsed")}{" "}
          <When iso={bot.last_used_at} />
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
              <RotateCcw className="h-4 w-4" /> {t("admin.restore")}
            </DropdownItem>
          ) : (
            <DropdownItem onSelect={() => setConfirm(true)}>
              <Power className="h-4 w-4" /> {t("admin.suspend")}
            </DropdownItem>
          )}
        </RowMenu>
        <Confirm
          open={confirm}
          onOpenChange={setConfirm}
          title={t(bot.admin_disabled ? "admin.restoreAsk" : "admin.suspendAsk", {
            name: bot.name,
          })}
          description={
            bot.admin_disabled ? t("admin.restoreBotText") : t("admin.suspendBotText")
          }
          action={bot.admin_disabled ? t("admin.restore") : t("admin.suspend")}
          onConfirm={() => toggle.mutate(!bot.admin_disabled)}
        />
      </td>
    </tr>
  );
}

function ProjectsSection() {
  const t = useT();
  const projects = useAdminList("projects", api.adminProjects);
  const owner = t("admin.colOwner");
  const members = t("admin.colMembers");
  const documents = t("admin.colDocuments");
  const updated = t("admin.colUpdated");
  return (
    <AdminSection
      title={t("admin.projects")}
      description={t("admin.projectsDescription")}
    >
      <ListBody
        query={projects}
        failed={t("admin.projectsLoadFailed")}
        empty={t("admin.projectsEmpty")}
      >
        {(data) => (
          <EntryTable
            columns={[t("admin.colProject"), owner, members, documents, updated, ""]}
            widths={{
              [owner]: "w-48",
              [members]: "w-28",
              [documents]: "w-28",
              [updated]: "w-32",
            }}
            wideOnly={[owner, members, documents, updated]}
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
  return p.personal
    ? gt("admin.myProjectOf", { name: personLabel(p.owner) })
    : p.title || p.id;
}

function membersLabel(p: AdminProject) {
  if (p.personal) return gt("admin.onlyOwner");
  return p.everyone ? gt("admin.everyone") : String(p.members ?? 1);
}

function ProjectRow({ project }: { project: AdminProject }) {
  const t = useT();
  const [membersOpen, setMembersOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const name = projectName(project);
  const movable =
    !project.personal && project.owner.type === "user" && project.owner.disabled;
  const documents = t("admin.documentCount", { count: project.documents });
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
            : t("admin.memberCount", { count: project.members ?? 1 })}{" "}
          · {documents}
          {project.owner.disabled ? ` · ${t("admin.ownerSuspended")}` : ""}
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
                <Users className="h-4 w-4" /> {t("admin.members")}
              </DropdownItem>
              <DropdownItem disabled={!movable} onSelect={() => setTransferOpen(true)}>
                <ArrowRightLeft className="h-4 w-4" />
                {movable
                  ? t("admin.transferOwnership")
                  : t("admin.transferOwnerActive")}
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
  const t = useT();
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
          <DialogTitle>{t("admin.members")}</DialogTitle>
          <DialogDescription>{projectName(project)}</DialogDescription>
        </DialogHeader>
        {members.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : !members.data ? (
          <LoadErrorLine query={members}>{t("admin.membersLoadFailed")}</LoadErrorLine>
        ) : (
          <ul className="divide-y divide-[var(--color-border)] text-left text-sm">
            {members.data.items.map((m) => (
              <li
                key={`${m.principal.type}:${m.principal.id}`}
                className="flex items-center justify-between gap-3 py-2"
              >
                <Who p={m.principal} />
                <Badge variant="muted" className="shrink-0 capitalize">
                  {roleLabel(m.role)}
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
  const t = useT();
  const [address, setAddress] = useState("");
  const name = projectName(project);
  const transfer = useAdminAction(
    (to: string) => api.adminTransferProject(project.id, to),
    (to) => t("admin.transferred", { name: to, title: name }),
  );
  const to = address.trim();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("admin.transferOwnership")}</DialogTitle>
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
            {t("admin.transferText", { owner: personLabel(project.owner) })}
          </p>
          <Field label={t("admin.newOwner")}>
            <Input
              aria-label={t("admin.newOwnerEmail")}
              placeholder="name@example.com"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={!to} busy={transfer.isPending}>
              {t("admin.transferOwnership")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ScriptsSection() {
  const t = useT();
  const scripts = useAdminList("scripts", api.adminScripts);
  const [allowOpen, setAllowOpen] = useState(false);
  const project = t("admin.colProject");
  const owner = t("admin.colOwner");
  const allowed = t("admin.colAllowed");
  return (
    <AdminSection
      title={t("admin.scripts")}
      description={t("admin.scriptsDescription")}
      actions={
        <Button variant="outline" size="md" onClick={() => setAllowOpen(true)}>
          <Code className="h-4 w-4" /> {t("admin.allowScripts")}
        </Button>
      }
    >
      {scripts.data && !scripts.data.per_document && (
        <p className="mb-4 text-sm text-[var(--color-fg-muted)]">
          {t("admin.scriptsEverywhere")}
        </p>
      )}
      <ListBody
        query={scripts}
        failed={t("admin.scriptsLoadFailed")}
        empty={t("admin.scriptsEmpty")}
      >
        {(data) => (
          <EntryTable
            columns={[t("admin.colDocument"), project, owner, allowed, ""]}
            widths={{ [project]: "w-44", [owner]: "w-48", [allowed]: "w-32" }}
            wideOnly={[project, owner, allowed]}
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
  return s.project_personal ? gt("admin.myProject") : s.project_title || "—";
}

function ScriptRow({ script }: { script: AdminScript }) {
  const t = useT();
  const [confirm, setConfirm] = useState(false);
  const label = script.readable && script.title ? script.title : script.document_id;
  const revoke = useAdminAction(
    () => api.adminSetScriptsAllowed(script.document_id, false),
    () => t("admin.scriptsRevoked", { name: label }),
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
          <Muted>{t("admin.notMember")}</Muted>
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
            <ShieldOff className="h-4 w-4" /> {t("admin.revokeScripts")}
          </DropdownItem>
        </RowMenu>
        <Confirm
          open={confirm}
          onOpenChange={setConfirm}
          title={t("admin.revokeScriptsAsk", { name: label })}
          description={t("admin.revokeScriptsText")}
          action={t("admin.revoke")}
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
  const t = useT();
  const [input, setInput] = useState("");
  const doc = documentIDOf(input);
  const qc = useQueryClient();
  const allow = useMutation({
    mutationFn: (id: string) => api.adminSetScriptsAllowed(id, true),
    onSuccess: () => {
      toast.success(gt("admin.scriptsAllowed"));
      qc.invalidateQueries({ queryKey: queryKeys.adminAll() });
      setInput("");
      onOpenChange(false);
    },
    onError: (e) =>
      toast.error(
        e instanceof APIError && e.status === 404
          ? gt("admin.noSuchDocument")
          : errorMessage(e, gt("admin.allowFailed")),
      ),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("admin.allowScripts")}</DialogTitle>
          <DialogDescription>{t("admin.allowText")}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (doc && !allow.isPending) allow.mutate(doc);
          }}
        >
          <Field label={t("admin.document")}>
            <Input
              aria-label={t("admin.documentIdOrLink")}
              placeholder={t("admin.documentPlaceholder")}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={!doc} busy={allow.isPending}>
              {t("admin.allowScripts")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const ACTIONS = {
  "user.disable": "admin.actionUserDisable",
  "user.enable": "admin.actionUserEnable",
  "service_account.disable": "admin.actionBotDisable",
  "service_account.enable": "admin.actionBotEnable",
  "project.transfer": "admin.actionProjectTransfer",
  "scripts.allow": "admin.actionScriptsAllow",
  "scripts.revoke": "admin.actionScriptsRevoke",
} as const;

const actionLabel = (action: string) =>
  action in ACTIONS ? gt(ACTIONS[action as keyof typeof ACTIONS]) : action;

function ActivitySection() {
  const t = useT();
  const actions = useAdminList("actions", api.adminActions);
  const by = t("admin.colBy");
  const when = t("admin.colWhen");
  return (
    <AdminSection
      title={t("admin.activity")}
      description={t("admin.activityDescription")}
    >
      <ListBody
        query={actions}
        failed={t("admin.activityLoadFailed")}
        empty={t("admin.activityEmpty")}
      >
        {(data) => (
          <EntryTable
            columns={[t("admin.colAction"), by, when]}
            widths={{ [by]: "w-48", [when]: "w-32" }}
            wideOnly={[by, when]}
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
          <span className="font-medium">{actionLabel(action.action)}</span>{" "}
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
