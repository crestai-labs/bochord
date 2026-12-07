import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "@/lib/errors";
import { Check, ChevronDown, Copy, LockKeyhole, UsersRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { DraftNotice } from "@/components/draft-notice";
import { Notice, NoticeAction } from "@/components/ui/notice";
import { Skeleton, useCopy } from "@/components/ui/misc";
import { LoadErrorLine } from "@/components/error-state";
import { RelativeTime } from "@/components/ui/relative-time";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
} from "@/components/ui/dropdown";
import {
  SheetBody,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  api,
  type AccessRequest,
  type AccessSource,
  type EffectiveAccessItem,
  type Principal,
} from "@/api";
import { cn } from "@/lib/cn";
import { useEditDraft } from "@/lib/edit-drafts";
import { publicURL } from "@/lib/config";
import { queryKeys } from "@/lib/queryKeys";
import {
  ROLES,
  PROJECT_ROLES,
  DEFAULT_ROLE,
  GENERAL_ACCESS_NONE,
  ROLE_RANK,
  BOT_DOMAIN_SUFFIX,
  ADDRESS_PATTERN,
  roleLabel,
} from "@/lib/constants";
import { PersonAvatar } from "./doc-comment-parts";
import { t as tNow, useT } from "@/i18n";

const GENERAL_ACCESS_OPTIONS = [
  { value: GENERAL_ACCESS_NONE, label: "No access" },
  ...ROLES,
];

// What a share sends: the recipient and role that the reader chose.
type Share = { address: string; role: string };

type PendingChange = {
  label: string;
  source: AccessSource;
  action: "update" | "revoke";
  newRole?: string;
};

// ShareSheet shares a document, or a folder. A project, a folder at the top,
// is shared as its members, who may also be admins.
export function ShareSheet({
  docId,
  resourceType = "document",
  resourceId,
  canManageAccess = true,
  project = false,
  onOpenAutoFocus,
  onInteractOutside,
}: {
  docId?: string;
  resourceType?: "document" | "folder";
  resourceId?: string;
  canManageAccess?: boolean;
  project?: boolean;
  onOpenAutoFocus?: ComponentPropsWithoutRef<typeof SheetContent>["onOpenAutoFocus"];
  onInteractOutside?: ComponentPropsWithoutRef<
    typeof SheetContent
  >["onInteractOutside"];
}) {
  const t = useT();
  const id = resourceId || docId || "";
  const isFolder = resourceType === "folder";
  const q = useQueryClient();
  const accessKey = isFolder
    ? queryKeys.folderAccess(id)
    : queryKeys.documentAccess(id);
  const access = useQuery({
    queryKey: accessKey,
    queryFn: () => (isFolder ? api.folderAccess(id) : api.documentAccess(id)),
  });
  const accessRequests = useQuery({
    queryKey: queryKeys.documentAccessRequests(id),
    queryFn: () => api.documentAccessRequests(id),
    enabled: !isFolder && canManageAccess,
  });
  const config = useQuery({
    queryKey: queryKeys.config(),
    queryFn: () => api.getConfig(),
    staleTime: Infinity,
  });
  // The field keeps its words, as a draft of the resource, so a close and a
  // reload lose nothing.
  const draft = useEditDraft(`share:${resourceType}:${id}`, "");
  const address = draft.value;
  const [debouncedAddress, setDebouncedAddress] = useState("");
  const [role, setRole] = useState(DEFAULT_ROLE);
  const [pendingChange, setPendingChange] = useState<PendingChange | null>(null);
  const link = useCopy<HTMLParagraphElement>();
  const invite = useCopy();
  const shareURL = `${publicURL()}/app/${isFolder ? "folders" : "d"}/${id}`;
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedAddress(address.trim()), 250);
    return () => window.clearTimeout(t);
  }, [address]);
  const userSearch = useQuery({
    queryKey: queryKeys.userSearch(debouncedAddress),
    queryFn: () => api.searchUsers(debouncedAddress),
    enabled:
      canManageAccess &&
      debouncedAddress.length >= 2 &&
      !debouncedAddress.includes(BOT_DOMAIN_SUFFIX),
    staleTime: 30_000,
  });
  const userSuggestions = userSearch.data?.items || [];

  const items = access.data?.items || [];
  const anyoneItem = items.find((i) => i.principal?.type === "anyone");
  const namedItems = items.filter(
    (i) => i.principal?.type !== "anyone" && i.principal?.id,
  );

  const anyoneDirectSource = useMemo(() => {
    if (!anyoneItem) return undefined;
    return anyoneItem.sources?.find((s) => s.resource_id === id);
  }, [anyoneItem, id]);

  const anyoneInheritedSource = useMemo(() => {
    if (!anyoneItem) return undefined;
    return anyoneItem.sources?.find((s) => s.resource_id !== id);
  }, [anyoneItem, id]);

  // The role of a reader other than the owner comes from the access list.
  // Until it loads, the sheet waits and says nothing false: no read-only
  // note, and general access is unknown, not "No access".
  const readOnly = !canManageAccess && !!access.data;
  const anyoneEffectiveRole = access.data
    ? anyoneItem?.effective_role || GENERAL_ACCESS_NONE
    : undefined;

  const directGrantId = (item: EffectiveAccessItem) =>
    item.sources?.find((s) => s.resource_id === id)?.grant_id;

  const inheritedSource = (item: EffectiveAccessItem) =>
    item.sources?.find((s) => s.resource_id !== id && s.grant_id);

  // The owner of a folder above gets editor without a grant.
  const ownedFolder = (item: EffectiveAccessItem) =>
    item.sources?.find((s) => s.resource_id !== id && !s.grant_id);

  const invalidateAccess = () => {
    q.invalidateQueries({ queryKey: accessKey });
    q.invalidateQueries({ queryKey: queryKeys.documentAccessRequests(id) });
    q.invalidateQueries({ queryKey: queryKeys.managedAccessRequests() });
    q.invalidateQueries({ queryKey: queryKeys.folderAccessAll() });
    q.invalidateQueries({ queryKey: queryKeys.userSearchAll() });
  };

  // The form is in the page only while the sheet is open. A share that ends
  // after the sheet closed says so in a toast, as the form cannot.
  const form = useRef<HTMLFormElement>(null);
  const m = useMutation({
    mutationFn: ({ address, role }: Share) =>
      isFolder
        ? api.createFolderGrant(id, address, role)
        : api.createGrant(id, address, role),
    // Only the words that were sent go from their field.
    onSuccess: (_, { address }) => {
      if (!form.current) toast.success(tNow("doc.sharedWith", { address }));
      draft.sent(address);
      invalidateAccess();
    },
    // The error shows under the field while the sheet is open.
    onError: (e) => {
      if (!form.current) toast.error(errorMessage(e, tNow("doc.shareFailed")));
    },
  });
  // A confirmed change to inherited access. Its success closes only its own
  // confirmation, not a newer one that the reader opened while it waited.
  const inheritedChange = useMutation({
    mutationFn: async ({ source, action, newRole }: PendingChange) => {
      const { resource_id: rid, grant_id: grantId = "" } = source;
      const onDocument = source.resource_type === "document";
      if (action === "revoke")
        await (onDocument
          ? api.deleteGrant(rid, grantId)
          : api.deleteFolderGrant(rid, grantId));
      else
        await (onDocument
          ? api.updateGrant(rid, grantId, newRole!)
          : api.updateFolderGrant(rid, grantId, newRole!));
    },
    onSuccess: (_, change) => {
      invalidateAccess();
      setPendingChange((now) => (now === change ? null : now));
    },
    onError: (e, { action }) =>
      toast.error(
        errorMessage(
          e,
          action === "revoke"
            ? tNow("doc.revokeAccessFailed")
            : tNow("doc.updateAccessFailed"),
        ),
      ),
  });
  const updateDirectGrant = useMutation({
    mutationFn: ({ grantId, nextRole }: { grantId: string; nextRole: string }) =>
      isFolder
        ? api.updateFolderGrant(id, grantId, nextRole)
        : api.updateGrant(id, grantId, nextRole),
    onSuccess: () => {
      invalidateAccess();
    },
    onError: (e) => toast.error(errorMessage(e, tNow("doc.updateAccessFailed"))),
  });
  const revokeDirectGrant = useMutation({
    mutationFn: (grantId: string) =>
      isFolder ? api.deleteFolderGrant(id, grantId) : api.deleteGrant(id, grantId),
    onSuccess: () => {
      invalidateAccess();
    },
    onError: (e) => toast.error(errorMessage(e, tNow("doc.revokeAccessFailed"))),
  });
  const general = useMutation({
    mutationFn: async (next: string) => {
      if (next === GENERAL_ACCESS_NONE) {
        if (anyoneDirectSource?.grant_id) {
          if (isFolder) await api.deleteFolderGrant(id, anyoneDirectSource.grant_id);
          else await api.deleteGrant(id, anyoneDirectSource.grant_id);
        }
        return;
      }
      if (isFolder) await api.setFolderGeneralAccess(id, next);
      else await api.setGeneralAccess(id, next);
    },
    onSuccess: invalidateAccess,
    onError: (e) => toast.error(errorMessage(e, tNow("doc.updateGeneralFailed"))),
  });

  // The inherited grant of a pending change, as the access list says now.
  // Someone else can change or remove it before the reader confirms.
  const pendingNow =
    pendingChange &&
    items
      .flatMap((i) => i.sources ?? [])
      .find((s) => s.grant_id === pendingChange.source.grant_id);
  const pendingMoved =
    !!pendingChange && pendingNow?.role !== pendingChange.source.role;

  const confirmPending = () => {
    if (canManageAccess && pendingChange && pendingNow)
      inheritedChange.mutate(pendingChange);
  };

  const handleInheritedChange = (item: EffectiveAccessItem, nextValue: string) => {
    if (!canManageAccess) return;
    const src = inheritedSource(item);
    if (!src?.grant_id) return;
    const label =
      item.principal?.name ||
      item.principal?.email ||
      item.principal?.id ||
      tNow("doc.thisPrincipal");
    if (nextValue === "revoke") {
      setPendingChange({ label, source: src, action: "revoke" });
    } else {
      setPendingChange({
        label,
        source: src,
        action: "update",
        newRole: nextValue,
      });
    }
  };

  const handleGeneralInheritedChange = (nextValue: string) => {
    if (!canManageAccess) return;
    if (!anyoneInheritedSource?.grant_id) return;
    const label = config.data?.everyone_label || tNow("doc.everyoneOnServer");
    if (nextValue === GENERAL_ACCESS_NONE) {
      setPendingChange({
        label,
        source: anyoneInheritedSource,
        action: "revoke",
      });
    } else {
      setPendingChange({
        label,
        source: anyoneInheritedSource,
        action: "update",
        newRole: nextValue,
      });
    }
  };

  // changeRole sets a role, or "revoke". A change below a role that a folder
  // gives asks first, because it changes the folder.
  const changeRole = (item: EffectiveAccessItem, next: string) => {
    const grantId = directGrantId(item);
    const inheritedRole = inheritedSource(item)?.role;
    const reducingBelowInherited =
      inheritedRole && (ROLE_RANK[next] || 0) < (ROLE_RANK[inheritedRole] || 0);
    if (reducingBelowInherited) {
      handleInheritedChange(item, next);
    } else if (next === "revoke" && grantId) {
      revokeDirectGrant.mutate(grantId);
    } else if (grantId) {
      updateDirectGrant.mutate({ grantId, nextRole: next });
    } else {
      handleInheritedChange(item, next);
    }
  };

  // The people that match the field. A user whose email is already in the
  // field was picked, so it shows no more. One who already has access shows,
  // but cannot be picked.
  const grantees = new Set(namedItems.map((i) => i.principal.email));
  const suggestions = userSuggestions
    .filter((u) => u.email !== address.trim())
    .map((u) => ({
      key: u.id,
      name: u.name || u.email || u.id,
      detail: u.name ? u.email : undefined,
      address: u.email || "",
      icon: <GrantAvatar principal={u} />,
      disabledNote: grantees.has(u.email || "") ? t("doc.hasAccess") : undefined,
    }));

  const everyoneLabel = config.data?.everyone_label || t("doc.everyoneOnServer");
  const roleOptions = project ? PROJECT_ROLES : ROLES;
  // No user matches the field. The search finds every user, so the share
  // would fail.
  const noAccount =
    debouncedAddress.length >= 2 &&
    !debouncedAddress.includes(BOT_DOMAIN_SUFFIX) &&
    userSearch.isSuccess &&
    !userSearch.isFetching &&
    userSuggestions.length === 0;
  const hint = noAccount ? t("doc.noUserMatches") : t("doc.searchHint");

  return (
    <SheetContent
      aria-describedby={undefined}
      onOpenAutoFocus={onOpenAutoFocus}
      onInteractOutside={onInteractOutside}
    >
      <SheetHeader>
        <SheetTitle>
          {project
            ? t("doc.members")
            : isFolder
              ? t("doc.shareFolder")
              : t("doc.shareDocument")}
        </SheetTitle>
      </SheetHeader>
      <SheetBody>
        {pendingChange ? (
          <div className="space-y-3 rounded-lg border border-[var(--color-warning-border)] bg-[var(--color-warning-bg,var(--color-surface-muted))] p-4">
            <p className="text-sm font-medium">
              {pendingChange.action === "revoke"
                ? t("doc.removeAccessFor", { name: pendingChange.label })
                : t("doc.changeAccessFor", { name: pendingChange.label })}
            </p>
            <p className="text-xs text-[var(--color-fg-muted)]">
              {t.rich(
                pendingChange.action === "revoke"
                  ? "doc.inheritedRemove"
                  : "doc.inheritedChange",
                {
                  source: (
                    <span className="font-medium">
                      {pendingChange.source.resource_title || t("doc.aProject")}
                    </span>
                  ),
                },
              )}
            </p>
            {pendingMoved ? (
              <Notice
                say={
                  pendingNow
                    ? t("doc.accessChangedTo", {
                        role: roleLabel(pendingNow.role).toLowerCase(),
                      })
                    : t("doc.accessRemovedNow")
                }
              >
                <NoticeAction onClick={() => setPendingChange(null)}>
                  {t("doc.cancelChange")}
                </NoticeAction>
              </Notice>
            ) : null}
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPendingChange(null)}
              >
                {t("common.cancel")}
              </Button>
              <Button
                size="sm"
                disabled={!pendingNow}
                busy={
                  inheritedChange.isPending &&
                  inheritedChange.variables === pendingChange
                }
                onClick={confirmPending}
              >
                {pendingChange.action === "revoke"
                  ? t("doc.removeFromFolder")
                  : t("doc.changeOnFolder")}
              </Button>
            </div>
          </div>
        ) : (
          <>
            {readOnly ? (
              <div
                id="share-read-only-note"
                className="mb-4 flex gap-3 rounded-lg border border-[var(--color-danger)]/25 bg-[var(--color-danger)]/5 px-3 py-2.5 text-sm"
              >
                <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-danger)]" />
                <div>
                  <p className="font-medium">{t("doc.readOnlySharing")}</p>
                  <p className="mt-1 text-xs leading-5 text-[var(--color-fg-muted)]">
                    {project ? t("doc.readOnlyProject") : t("doc.readOnlyDoc")}
                  </p>
                </div>
              </div>
            ) : null}
            <form
              ref={form}
              className={`space-y-3 ${canManageAccess ? "" : "opacity-55"}`}
              aria-describedby={readOnly ? "share-read-only-note" : undefined}
              onSubmit={(e) => {
                e.preventDefault();
                if (!canManageAccess || m.isPending) return;
                m.mutate({ address: address.trim(), role });
              }}
            >
              <fieldset
                disabled={!canManageAccess || m.isPending}
                className="space-y-3"
              >
                <div>
                  <Combobox
                    aria-label={t("doc.personOrBot")}
                    aria-invalid={!!m.error || undefined}
                    placeholder={t("doc.emailOrBot")}
                    value={address}
                    onValueChange={(next) => {
                      draft.setValue(next);
                      m.reset();
                    }}
                    options={suggestions}
                    onPick={(s) => draft.setValue(s.address)}
                  />
                  {m.error ? (
                    <div className="mt-1.5 flex items-start gap-2">
                      <p role="alert" className="text-xs text-[var(--color-danger)]">
                        {errorMessage(m.error, t("doc.shareFailed"))}
                      </p>
                      {/* With no account to share with, the link is the next step. */}
                      {noAccount ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="shrink-0"
                          onClick={() => invite.copy(shareURL)}
                        >
                          <CopyLabel
                            copied={invite.copied}
                            idle={t("doc.copyInviteLink")}
                          />
                        </Button>
                      ) : null}
                    </div>
                  ) : userSearch.isError ? (
                    <LoadErrorLine query={userSearch} className="mt-1.5">
                      {t("doc.searchFailedEmail")}
                    </LoadErrorLine>
                  ) : (
                    <p className="mt-1.5 text-xs text-[var(--color-fg-muted)]">
                      {hint}
                    </p>
                  )}
                  <DraftNotice draft={draft} cameBack={t("doc.shareCameBack")} />
                </div>
                <RoleMenu
                  label={t("doc.accessRole")}
                  value={role}
                  options={roleOptions}
                  onChange={setRole}
                  className="h-9 w-full"
                />
                <Button
                  className="w-full"
                  type="submit"
                  disabled={
                    !canManageAccess ||
                    !ADDRESS_PATTERN.test(address.trim()) ||
                    noAccount
                  }
                  busy={m.isPending}
                >
                  {t("doc.share")}
                </Button>
              </fieldset>
            </form>
            {accessRequests.data?.items.length || accessRequests.isError ? (
              <div className="mt-6">
                <h4 className="mb-2 text-xs font-medium uppercase tracking-wider text-[var(--color-fg-muted)]">
                  {t("doc.requestsForAccess")}
                </h4>
                <div className="space-y-1">
                  {accessRequests.isError && !accessRequests.data ? (
                    <LoadErrorLine query={accessRequests}>
                      {t("doc.requestsLoadFailed")}
                    </LoadErrorLine>
                  ) : null}
                  {accessRequests.data?.items.map((request) => (
                    <AccessRequestRow
                      key={request.requester.type + ":" + request.requester.id}
                      docId={id}
                      request={request}
                      onDone={invalidateAccess}
                    />
                  ))}
                </div>
              </div>
            ) : null}
            <div className="mt-6">
              <h4 className="mb-2 text-xs font-medium uppercase tracking-wider text-[var(--color-fg-muted)]">
                {t("doc.peopleWithAccess")}
              </h4>
              <div className="space-y-1">
                {access.isLoading ? (
                  <>
                    <Skeleton className="h-9 w-full" />
                    <Skeleton className="h-9 w-full" />
                  </>
                ) : access.error && !access.data ? (
                  <LoadErrorLine query={access}>
                    {t("doc.accessLoadFailed")}
                  </LoadErrorLine>
                ) : namedItems.length === 0 ? (
                  <div className="text-xs text-[var(--color-fg-muted)]">
                    {t("doc.noPeopleYet")}
                  </div>
                ) : (
                  namedItems.map((item) => {
                    const grantId = directGrantId(item);
                    const src = inheritedSource(item);
                    const inherited = !!src;
                    const folder = ownedFolder(item);
                    const isGroup = item.principal.type === "google_group";
                    const isOwner = item.effective_role === "owner";
                    const principalLabel =
                      item.principal.name ||
                      item.principal.email ||
                      (isOwner ? t("common.roleOwner") : item.principal.id);
                    return (
                      <div
                        key={item.principal.type + ":" + item.principal.id}
                        className="flex items-center justify-between gap-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm"
                      >
                        <GrantAvatar principal={item.principal} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">
                            {principalLabel}
                            {item.principal?.type === "service_account"
                              ? t("doc.botSuffix")
                              : ""}
                          </div>
                          {item.principal?.name && item.principal?.email ? (
                            <div className="truncate text-xs text-[var(--color-fg-muted)]">
                              {item.principal.email}
                            </div>
                          ) : null}
                          {isOwner ? null : (
                            <div className="truncate text-[11px] text-[var(--color-fg-muted)]">
                              {inherited && src
                                ? t("doc.inheritedFromShort", {
                                    title: src.resource_title || t("doc.aProject"),
                                  })
                                : folder
                                  ? t("doc.ownerOf", {
                                      title: folder.resource_title || t("doc.aProject"),
                                    })
                                  : isGroup
                                    ? t("doc.googleGroupDirect")
                                    : t("doc.directAccess")}
                            </div>
                          )}
                        </div>
                        {isOwner ? (
                          <span className="text-xs font-medium text-[var(--color-fg-muted)]">
                            {t("common.roleOwner")}
                          </span>
                        ) : (
                          <RoleMenu
                            label={t("doc.accessRole")}
                            value={item.effective_role}
                            options={roleOptions}
                            disabled={
                              !canManageAccess ||
                              !(grantId || src) ||
                              inheritedChange.isPending ||
                              updateDirectGrant.isPending ||
                              revokeDirectGrant.isPending
                            }
                            onChange={(next) => changeRole(item, next)}
                            onRemove={() => changeRole(item, "revoke")}
                          />
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
            <div className="mt-6">
              <h4 className="mb-2 text-xs font-medium uppercase tracking-wider text-[var(--color-fg-muted)]">
                {t("doc.generalAccess")}
              </h4>
              <div className="flex items-center justify-between gap-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm">
                <span className="truncate">{everyoneLabel}</span>
                {anyoneEffectiveRole ? (
                  <RoleMenu
                    label={t("doc.generalAccessRole")}
                    value={anyoneEffectiveRole}
                    options={GENERAL_ACCESS_OPTIONS}
                    disabled={!canManageAccess || general.isPending}
                    onChange={(next) => {
                      const inheritedRole = anyoneInheritedSource?.role;
                      if (
                        inheritedRole &&
                        (ROLE_RANK[next] || 0) < (ROLE_RANK[inheritedRole] || 0)
                      ) {
                        handleGeneralInheritedChange(next);
                      } else {
                        general.mutate(next);
                      }
                    }}
                  />
                ) : access.isError ? (
                  <span className="shrink-0 text-xs text-[var(--color-fg-muted)]">
                    {t("doc.unknown")}
                  </span>
                ) : (
                  <Skeleton className="h-8 w-24" />
                )}
              </div>
            </div>
            <div className="mt-6 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)]/45 p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium">
                    {project
                      ? t("doc.projectLink")
                      : isFolder
                        ? t("doc.folderLink")
                        : t("doc.documentLink")}
                  </div>
                  <p
                    ref={link.ref}
                    className="select-all truncate text-xs text-[var(--color-fg-muted)]"
                  >
                    {shareURL}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => link.copy(shareURL)}
                >
                  <CopyLabel copied={link.copied} idle={t("doc.copyLink")} />
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetBody>
    </SheetContent>
  );
}

// CopyLabel says what the last copy did. After a failed copy, the reader can
// select the link under "Document link".
function CopyLabel({
  copied,
  idle,
}: {
  copied: ReturnType<typeof useCopy>["copied"];
  idle: string;
}) {
  const t = useT();
  if (copied === "done")
    return (
      <>
        <Check className="h-4 w-4" /> {t("common.copied")}
      </>
    );
  if (copied === "failed")
    return (
      <span
        role="status"
        className="flex items-center gap-1.5 text-[var(--color-danger)]"
      >
        <X className="h-4 w-4" /> {t("common.copyFailed")}
      </span>
    );
  return (
    <>
      <Copy className="h-4 w-4" /> {idle}
    </>
  );
}

// GrantAvatar is the face of whoever has access. A group has none, so its
// icon takes the place.
function GrantAvatar({ principal }: { principal: Principal }) {
  if (principal.type !== "google_group")
    return <PersonAvatar who={principal} size={24} />;
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-muted)] text-[var(--color-fg-muted)]">
      <UsersRound className="h-3.5 w-3.5" />
    </span>
  );
}

// AccessRequestRow is a request for access: share with the requester in a
// role, or decline.
function AccessRequestRow({
  docId,
  request: { requester, requested_at },
  onDone,
}: {
  docId: string;
  request: AccessRequest;
  onDone: () => void;
}) {
  const t = useT();
  const [role, setRole] = useState<string>(DEFAULT_ROLE);
  // A bot has no email. Its name is its address.
  const address = requester.email || requester.name || "";
  const share = useMutation({
    mutationFn: () => api.createGrant(docId, address, role),
    onSuccess: onDone,
    onError: (e) => toast.error(errorMessage(e, tNow("doc.shareFailed"))),
  });
  const decline = useMutation({
    mutationFn: () => api.declineAccessRequest(docId, requester),
    onSuccess: onDone,
    onError: (e) => toast.error(errorMessage(e, tNow("doc.declineFailed"))),
  });
  const busy = share.isPending || decline.isPending;
  return (
    // On a narrow screen, the actions go under the name.
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm">
      <PersonAvatar who={requester} size={24} />
      <div className="min-w-0 flex-1 basis-28">
        <div className="truncate font-medium">
          {requester.name || requester.email || requester.id}
          {requester.type === "service_account" ? t("doc.botSuffix") : ""}
        </div>
        <div className="truncate text-xs text-[var(--color-fg-muted)]">
          {requester.name && requester.email ? `${requester.email} · ` : null}
          <RelativeTime iso={requested_at} prefix={t("account.asked")} />
        </div>
      </div>
      <div className="ml-auto flex items-center gap-2">
        <RoleMenu
          label={t("doc.roleFor", { address })}
          value={role}
          options={ROLES}
          onChange={setRole}
          disabled={busy}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="shrink-0"
          disabled={!address || busy}
          busy={share.isPending}
          aria-label={t("doc.shareWith", { address })}
          onClick={() => share.mutate()}
        >
          {t("doc.share")}
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="h-8 w-8 shrink-0"
          tooltip={t("doc.decline")}
          disabled={busy}
          busy={decline.isPending}
          aria-label={t("doc.declineName", { address })}
          onClick={() => decline.mutate()}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// RoleMenu picks a role. Its trigger looks like a field and shows the role,
// and a check marks the role in the menu. Remove access, when given, sits
// apart as a danger item.
function RoleMenu({
  label,
  value,
  options,
  onChange,
  onRemove,
  disabled,
  className,
}: {
  label: string;
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  onChange: (value: string) => void;
  onRemove?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const t = useT();
  // The labels of the options are in English: the words come from the role.
  const word = (role: string) =>
    role === GENERAL_ACCESS_NONE ? t("doc.noAccessNote") : roleLabel(role);
  const current = word(value);
  return (
    <Dropdown>
      <DropdownTrigger asChild disabled={disabled}>
        <button
          type="button"
          aria-label={`${label}: ${current}`}
          className={cn(
            "flex h-8 shrink-0 items-center justify-between gap-2 rounded-sm border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-sm transition-colors hover:bg-[var(--color-surface-muted)] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-[var(--color-surface)]",
            className,
          )}
        >
          {current}
          <ChevronDown className="h-4 w-4 text-[var(--color-fg-muted)]" />
        </button>
      </DropdownTrigger>
      <DropdownContent className="min-w-40">
        {options.map((o) => (
          <DropdownItem
            key={o.value}
            onSelect={() => o.value !== value && onChange(o.value)}
          >
            <Check className={cn("h-4 w-4", o.value !== value && "invisible")} />
            {word(o.value)}
          </DropdownItem>
        ))}
        {onRemove ? (
          <>
            <DropdownSeparator />
            <DropdownItem
              onSelect={onRemove}
              className="pl-8 text-[var(--color-danger)] data-[highlighted]:bg-red-50 dark:data-[highlighted]:bg-red-950/40"
            >
              {t("doc.removeAccess")}
            </DropdownItem>
          </>
        ) : null}
      </DropdownContent>
    </Dropdown>
  );
}
