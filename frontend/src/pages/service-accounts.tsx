import { Page, PageHeader, SettingsNav } from "@/components/layout/page";
import { useTitle } from "@/lib/use-title";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "@/lib/errors";
import { Bot, KeyRound, Plus, Power, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CodeBlock, Skeleton } from "@/components/ui/misc";
import { LoadError } from "@/components/error-state";
import { DraftNotice } from "@/components/draft-notice";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { api, type ServiceAccount } from "@/api";
import { publicURL } from "@/lib/config";
import { queryKeys } from "@/lib/queryKeys";
import { BOT_DOMAIN_SUFFIX } from "@/lib/constants";
import { useEditDraft } from "@/lib/edit-drafts";
import { headlessCLI, keepOneTimeKey } from "@/lib/one-time-keys";
import { useIsMobile } from "@/lib/use-media-query";
import { t as gt, useT } from "@/i18n";

// A bot address or a typed name: the label before the @, and the domain
// after it, if there is one.
function splitAddress(name: string) {
  const at = name.indexOf("@");
  return at < 0
    ? { label: name, domain: undefined }
    : { label: name.slice(0, at), domain: name.slice(at + 1) };
}

export function ServiceAccountsPage() {
  const t = useT();
  useTitle(t("settings.bots"));
  const sas = useQuery({
    queryKey: queryKeys.serviceAccounts(),
    queryFn: api.listServiceAccounts,
  });
  const [creating, setCreating] = useState(false);
  const items = sas.data?.items || [];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = items.find((s) => s.id === selectedId) || items[0] || null;
  // On a narrow screen the detail is under the list, so a bot that the
  // reader picks brings its detail into view.
  const stacked = useIsMobile();
  // reveal counts the picks on a narrow screen, so that each one, also of
  // the bot that shows, brings the detail into view.
  const [reveal, setReveal] = useState(0);

  return (
    <Page lane="focus">
      <SettingsNav />
      <PageHeader
        title={t("settings.bots")}
        description={t("settings.botsDescription")}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> {t("settings.newBot")}
          </Button>
        }
      />
      <NewBotDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(sa) => setSelectedId(sa.id)}
      />

      {/* minmax(0, 1fr) keeps long IDs and code from widening the columns. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
        <div className="min-w-0 space-y-2">
          {sas.isLoading ? (
            <>
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </>
          ) : sas.error ? (
            <LoadError title={t("settings.botsLoadFailed")} query={sas} />
          ) : items.length === 0 ? (
            <div className="rounded-md border border-dashed border-[var(--color-border)] p-6 text-center text-sm text-[var(--color-fg-muted)]">
              {t("settings.botsEmpty")}
            </div>
          ) : (
            <ul className="space-y-1">
              {items.map((sa) => {
                const id = sa.id;
                const active = selected?.id === id;
                // The name before the @ tells bots apart, so it comes first.
                const { label, domain } = splitAddress(sa.name);
                return (
                  <li key={id}>
                    <button
                      onClick={() => {
                        setSelectedId(id);
                        if (stacked) setReveal((n) => n + 1);
                      }}
                      aria-current={active || undefined}
                      title={sa.name}
                      className="wash-link flex w-full items-center gap-3 rounded-sm px-3 py-2.5 text-left text-sm"
                    >
                      <Bot className="h-4 w-4 shrink-0 text-[var(--color-fg-muted)]" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{label}</div>
                        {domain && (
                          <div className="truncate font-mono text-[10px] text-[var(--color-fg-muted)]">
                            @{domain}
                          </div>
                        )}
                      </div>
                      {sa.disabled && (
                        <Badge variant="warning">
                          {sa.admin_disabled
                            ? t("settings.suspendedByAdmin")
                            : t("settings.disabled")}
                        </Badge>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* The first bot is selected when any loaded, so there is no prompt to pick one. */}
        <div className="min-w-0">
          {selected && (
            <ServiceAccountDetail
              key={selected.id}
              sa={selected}
              reveal={stacked ? reveal : 0}
            />
          )}
        </div>
      </div>
    </Page>
  );
}

// The detail mounts for one bot, so its field and the callbacks of its
// mutations belong to that bot even when the reader selects another before
// a response comes. Those callbacks run after it unmounts too. Each new
// reveal brings it into view, with the focus on its heading.
function ServiceAccountDetail({ sa, reveal }: { sa: ServiceAccount; reveal: number }) {
  const t = useT();
  const { id, name, disabled = false } = sa;
  const q = useQueryClient();
  const url = publicURL();
  const heading = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!reveal) return;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }, [reveal]);
  const keys = useQuery({
    queryKey: queryKeys.serviceAccountKeys(id),
    queryFn: () => api.listServiceAccountKeys(id),
  });
  // The words of the field belong to this bot, so they never move to another.
  const keyName = useEditDraft(`key-name:${id}`, "");
  const createKey = useMutation({
    // The key reaches the reader on any page, under the bot and the name sent.
    mutationFn: (sent: string) =>
      keepOneTimeKey(api.createServiceAccountKey(id, sent), (r) => ({
        bot: name,
        keyName: sent,
        token: r.token,
      })),
    onSuccess: (_, sent) => {
      // A name typed while the key was made stays for the next key.
      keyName.sent(sent);
      q.invalidateQueries({ queryKey: queryKeys.serviceAccountKeys(id) });
    },
    onError: (e) => toast.error(errorMessage(e, gt("settings.keyFailed", { name }))),
  });
  const revokeKey = useMutation({
    mutationFn: (key: { id: string; name: string }) =>
      api.revokeServiceAccountKey(id, key.id),
    onSuccess: (_, key) => {
      toast.success(gt("settings.keyRevoked", { key: key.name, name }));
      q.invalidateQueries({ queryKey: queryKeys.serviceAccountKeys(id) });
    },
    onError: (e) => toast.error(errorMessage(e, gt("settings.revokeFailed"))),
  });
  const toggle = useMutation({
    mutationFn: (off: boolean) => api.updateServiceAccount(id, name, off),
    onSuccess: (_, off) => {
      toast.success(gt(off ? "settings.botDisabled" : "settings.botEnabled", { name }));
      q.invalidateQueries({ queryKey: queryKeys.serviceAccounts() });
    },
    onError: (e) => toast.error(errorMessage(e, gt("settings.updateFailed"))),
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          {/* The app bar covers the top 3.5rem of a scrolled page. */}
          <div
            ref={heading}
            tabIndex={-1}
            className="min-w-0 scroll-mt-16 rounded-sm outline-none"
          >
            <CardTitle className="flex items-center gap-2 break-all">
              <Bot className="h-4 w-4 shrink-0" /> {name}
            </CardTitle>
            <div className="mt-1 break-all font-mono text-xs text-[var(--color-fg-muted)]">
              {id}
            </div>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" busy={toggle.isPending}>
                <Power className="h-3.5 w-3.5" />
                {disabled ? t("settings.enable") : t("settings.disable")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogTitle>
                {t(disabled ? "settings.enableAsk" : "settings.disableAsk", { name })}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {disabled ? t("settings.enableText") : t("settings.disableText")}
              </AlertDialogDescription>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("settings.cancel")}</AlertDialogCancel>
                <AlertDialogAction onClick={() => toggle.mutate(!disabled)}>
                  {disabled ? t("settings.enable") : t("settings.disable")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <KeyRound className="h-4 w-4" /> {t("settings.apiKeys")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!keyName.conflict) createKey.mutate(keyName.value.trim());
            }}
          >
            <Input
              value={keyName.value}
              onChange={(e) => keyName.setValue(e.target.value)}
              placeholder={t("settings.keyName")}
              aria-label={t("settings.keyName")}
              className="min-w-0 flex-1 basis-40"
            />
            <Button
              type="submit"
              disabled={!keyName.value.trim() || !!keyName.conflict}
              busy={createKey.isPending}
            >
              <Plus className="h-4 w-4" /> {t("settings.newKey")}
            </Button>
          </form>
          <DraftNotice draft={keyName} cameBack={t("settings.keyNameCameBack")} />
          <div className="space-y-1">
            {keys.isLoading ? (
              <>
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </>
            ) : keys.error ? (
              <LoadError title={t("settings.keysLoadFailed")} query={keys} />
            ) : keys.data?.items?.length ? (
              keys.data.items.map((k) => (
                <div
                  key={k.id}
                  className="flex items-center gap-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm"
                >
                  <KeyRound className="h-3.5 w-3.5 shrink-0 text-[var(--color-fg-muted)]" />
                  <span className="min-w-0 truncate font-medium">{k.name}</span>
                  <span className="min-w-0 flex-1 truncate font-mono text-xs text-[var(--color-fg-muted)]">
                    {k.id}
                  </span>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t("settings.revokeKey", { name: k.name })}
                        busy={revokeKey.isPending && revokeKey.variables.id === k.id}
                        className="text-[var(--color-fg-muted)] hover:text-[var(--color-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogTitle>
                        {t("settings.revokeKeyAsk", { name: k.name })}
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        {t("settings.revokeKeyText")}
                      </AlertDialogDescription>
                      <AlertDialogFooter>
                        <AlertDialogCancel>{t("settings.cancel")}</AlertDialogCancel>
                        <AlertDialogAction
                          variant="danger"
                          onClick={() => revokeKey.mutate(k)}
                        >
                          {t("settings.revoke")}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              ))
            ) : (
              <div className="rounded-md border border-dashed border-[var(--color-border)] p-4 text-center text-xs text-[var(--color-fg-muted)]">
                {t("settings.keysEmpty")}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{t("settings.quickstart")}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-2 text-xs text-[var(--color-fg-muted)]">
            {t("settings.quickstartText")}
          </p>
          <CodeBlock>{headlessCLI(url, "<YOUR_KEY>")}</CodeBlock>
          <p className="mt-3 text-xs text-[var(--color-fg-muted)]">
            {t("settings.rawHttp")}
          </p>
          <CodeBlock>{`curl -H "Authorization: Bearer <YOUR_KEY>" \\
  ${url}/v1/documents`}</CodeBlock>
        </CardContent>
      </Card>
    </div>
  );
}

function NewBotDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: (sa: CreatedBot) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <NewBotForm onCreated={onCreated} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

type CreatedBot = Awaited<ReturnType<typeof api.createServiceAccount>>;

// The form mounts each time the dialog opens, however it closed. The name
// that the reader did not send comes back, and a sent one does not. The app
// shows the key of the bot, on any page.
function NewBotForm({
  onCreated,
  onClose,
}: {
  onCreated: (sa: CreatedBot) => void;
  onClose: () => void;
}) {
  const t = useT();
  const q = useQueryClient();
  const name = useEditDraft("bot-name", "");
  const trimmed = name.value.trim();
  const { label, domain } = splitAddress(trimmed);
  const hasDomain = domain !== undefined;
  // Lightweight inline hint mirroring the server's `.bot` address rule; the
  // server remains authoritative.
  const domainLooksValid = !hasDomain || domain.endsWith(BOT_DOMAIN_SUFFIX);
  const create = useMutation({
    mutationFn: (sent: string) => {
      const { label, domain } = splitAddress(sent);
      return keepOneTimeKey(api.createServiceAccount(label, domain), (sa) => ({
        bot: sa.name,
        token: sa.key.token,
      }));
    },
    // It runs after Cancel too.
    onSuccess: (_, sent) => {
      name.sent(sent);
      q.invalidateQueries({ queryKey: queryKeys.serviceAccounts() });
    },
    onError: (e) =>
      toast.error(errorMessage(e, gt("settings.createFailed", { name: label }))),
  });
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("settings.newBot")}</DialogTitle>
        <DialogDescription>{t("settings.newBotDescription")}</DialogDescription>
      </DialogHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          // The form closes, and the page selects the bot, only while they
          // are open: a later form stays.
          if (label && !name.conflict)
            create.mutate(trimmed, {
              onSuccess: (sa) => {
                onCreated(sa);
                onClose();
              },
            });
        }}
        className="space-y-4"
      >
        <Field
          label={t("settings.name")}
          hint={t.rich("settings.nameHint", {
            domain: <code className="font-mono">@something.bot</code>,
          })}
          error={
            hasDomain &&
            !domainLooksValid &&
            t("settings.addressSuffix", { suffix: BOT_DOMAIN_SUFFIX })
          }
        >
          <Input
            placeholder="n8n-prod   or   n8n-prod@ops.team.bot"
            value={name.value}
            onChange={(e) => name.setValue(e.target.value)}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
          />
        </Field>
        <DraftNotice draft={name} cameBack={t("settings.botNameCameBack")} />

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("settings.cancel")}
          </Button>
          <Button
            type="submit"
            disabled={!label || !domainLooksValid || !!name.conflict}
            busy={create.isPending}
          >
            {t("settings.createBot")}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
