import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bot,
  Check,
  Inbox,
  LogOut,
  Monitor,
  Moon,
  RotateCw,
  ShieldCheck,
  Sun,
  Terminal,
  User as UserIcon,
} from "lucide-react";
import { Logo } from "./logo";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator,
  DropdownTrigger,
} from "@/components/ui/dropdown";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/misc";
import { useSignOut } from "@/lib/auth-state";
import { RelativeTime } from "@/components/ui/relative-time";
import { useAccessRequests, useInbox, useMe } from "@/lib/hooks";
import { useTheme } from "@/lib/theme";
import { principalColor, principalLabel } from "@/lib/principals";
import type { Principal } from "@/api";
import { cn } from "@/lib/cn";
import { useT } from "@/i18n";

// The app bar sits on the page. The negative margin starts the page under it.
// The children are the actions on the right.
export function TopBar({
  home = "/app/documents",
  children,
}: {
  home?: string;
  children?: ReactNode;
}) {
  const t = useT();
  return (
    <header className="relative z-30 -mb-14 flex h-14 items-center justify-between px-4 md:px-6">
      <Link to={home} aria-label={t("common.home")}>
        <Logo className="h-[18px] w-auto" />
      </Link>
      <div className="flex items-center gap-2">{children}</div>
    </header>
  );
}

// InboxRow is one thing that waits on the reader, by the person it is from.
function InboxRow({
  from,
  title,
  detail,
  onSelect,
}: {
  from: Principal;
  title: ReactNode;
  detail: ReactNode;
  onSelect: () => void;
}) {
  return (
    <DropdownItem onSelect={onSelect}>
      <Avatar
        size={24}
        src={from.picture_url}
        name={principalLabel(from)}
        color={principalColor(from)}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate">{title}</span>
        <span className="block truncate text-xs text-[var(--color-fg-muted)]">
          {detail}
        </span>
      </span>
    </DropdownItem>
  );
}

// The inbox: what waits on the reader. Documents to approve, open threads
// with a message that they did not read, and the requests for access on every
// document that they share. Each one opens its place. With nothing, nothing
// shows. A list that did not load shows a quiet mark and Retry, not an empty
// list.
export function InboxMenu() {
  const t = useT();
  const nav = useNavigate();
  const inbox = useInbox();
  const requests = useAccessRequests();
  const queries = [inbox, requests];
  const items = inbox.data?.items ?? [];
  const approvals = items.filter((i) => i.kind === "approval");
  const threads = items.filter((i) => i.kind === "thread");
  const asks = requests.data?.items ?? [];
  const count = items.length + asks.length;
  // A failed list stays failed while Retry runs, so the menu stays open.
  const failed = queries.some((q) => !q.data && q.errorUpdatedAt > 0);
  if (!count && !failed) return null;
  const label = failed ? t("account.inboxFailed") : t("account.inboxItems", { count });
  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative min-h-10 min-w-10 rounded-full"
          tooltip={t("account.inbox")}
          aria-label={label}
        >
          <Inbox className="h-4 w-4" />
          <span
            data-state="open"
            className={cn(
              "pop absolute right-1 top-1 min-w-4 rounded-full px-1 text-[10px] font-medium leading-4 tabular-nums text-white",
              failed ? "bg-[var(--color-fg-muted)]" : "bg-[var(--color-accent)]",
            )}
          >
            {failed ? "!" : count}
          </span>
        </Button>
      </DropdownTrigger>
      <DropdownContent className="max-h-[70vh] w-80 overflow-y-auto">
        {failed ? (
          <>
            <p className="px-2 py-1 text-xs text-[var(--color-fg-muted)]">
              {t("account.inboxLoadFailed")}
            </p>
            <DropdownItem
              disabled={queries.some((q) => q.isFetching)}
              // The menu stays open, so the list shows when it loads.
              onSelect={(e) => {
                e.preventDefault();
                queries.forEach((q) => q.refetch());
              }}
            >
              <RotateCw className="h-4 w-4" />
              {queries.some((q) => q.isFetching)
                ? t("common.retrying")
                : t("common.retry")}
            </DropdownItem>
          </>
        ) : null}
        {approvals.length ? (
          <DropdownLabel>{t("account.inboxApprove")}</DropdownLabel>
        ) : null}
        {approvals.map((a) => (
          <InboxRow
            key={a.document_id}
            from={a.from}
            title={a.document_title}
            detail={
              <RelativeTime
                iso={a.at}
                prefix={t("account.askedBy", { name: principalLabel(a.from) })}
              />
            }
            onSelect={() => nav(`/app/d/${a.document_id}?approvals=1`)}
          />
        ))}
        {threads.length ? (
          <DropdownLabel>{t("account.inboxComments")}</DropdownLabel>
        ) : null}
        {threads.map((th) => (
          <InboxRow
            key={th.comment_id}
            from={th.from}
            title={t.rich("account.commentOn", {
              name: <span className="font-medium">{principalLabel(th.from)}</span>,
              title: th.document_title,
            })}
            detail={th.body}
            onSelect={() => nav(`/app/d/${th.document_id}?comment=${th.comment_id}`)}
          />
        ))}
        {asks.length ? (
          <DropdownLabel>{t("account.inboxRequests")}</DropdownLabel>
        ) : null}
        {asks.map((r) => (
          <InboxRow
            key={`${r.document_id}:${r.requester.type}:${r.requester.id}`}
            from={r.requester}
            title={t.rich("account.asksFor", {
              name: <span className="font-medium">{principalLabel(r.requester)}</span>,
              title: r.document_title,
            })}
            detail={<RelativeTime iso={r.requested_at} prefix={t("account.asked")} />}
            onSelect={() => nav(`/app/d/${r.document_id}?share=1`)}
          />
        ))}
      </DropdownContent>
    </Dropdown>
  );
}

export function AccountMenu({ user }: { user: Principal }) {
  const t = useT();
  // The profile user has no principal type, so the color comes from the
  // principal, as on pins and comments.
  const principal = useMe().data?.principal;
  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="min-h-10 min-w-10 rounded-full transition-transform duration-150 ease-out active:scale-[0.96]"
          aria-label={t("account.accountMenu")}
        >
          <Avatar
            src={user.picture_url}
            name={user.name || user.email || user.id}
            color={principal && principalColor(principal)}
          />
        </Button>
      </DropdownTrigger>
      <DropdownContent>
        <AccountItems user={user} />
      </DropdownContent>
    </Dropdown>
  );
}

// AccountItems are the items of the account menu, which a menu with no room
// for the account's own button holds too, as the document bar on a phone.
export function AccountItems({ user }: { user: Principal }) {
  const t = useT();
  const nav = useNavigate();
  const signOut = useSignOut();
  const { theme, setTheme } = useTheme();
  const admin = useMe().data?.admin;
  return (
    <>
      <div className="px-2 py-2">
        <div className="text-sm font-medium">{user.name || t("common.signedIn")}</div>
        <div className="text-xs text-[var(--color-fg-muted)]">
          {user.email || user.id}
        </div>
      </div>
      <DropdownSeparator />
      <DropdownItem onSelect={() => nav("/app/settings/profile")}>
        <UserIcon className="h-4 w-4" /> {t("account.profile")}
      </DropdownItem>
      <DropdownItem onSelect={() => nav("/app/settings/developers")}>
        <Terminal className="h-4 w-4" /> {t("account.developers")}
      </DropdownItem>
      <DropdownItem onSelect={() => nav("/app/settings/service-accounts")}>
        <Bot className="h-4 w-4" /> {t("account.bots")}
      </DropdownItem>
      {admin ? (
        <DropdownItem onSelect={() => nav("/app/admin")}>
          <ShieldCheck className="h-4 w-4" /> {t("account.administration")}
        </DropdownItem>
      ) : null}
      <DropdownSeparator />
      <DropdownLabel>{t("account.theme")}</DropdownLabel>
      {(
        [
          { value: "light", label: "common.themeLight", icon: Sun },
          { value: "dark", label: "common.themeDark", icon: Moon },
          { value: "system", label: "common.themeSystem", icon: Monitor },
        ] as const
      ).map(({ value, label, icon: Icon }) => (
        <DropdownItem
          key={value}
          onSelect={(e) => {
            e.preventDefault();
            setTheme(value);
          }}
        >
          <Icon className="h-4 w-4" /> {t(label)}
          {theme === value && <Check className="ml-auto h-4 w-4" />}
        </DropdownItem>
      ))}
      <DropdownSeparator />
      <DropdownItem disabled={signOut.isPending} onSelect={() => signOut.mutate()}>
        <LogOut className="h-4 w-4" /> {t("common.signOut")}
      </DropdownItem>
    </>
  );
}
