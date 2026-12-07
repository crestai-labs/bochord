import { Page, PageHeader, SettingsNav } from "@/components/layout/page";
import { beat } from "@/lib/enter";
import { useTitle } from "@/lib/use-title";
import {
  AlignCenter,
  ChevronsLeftRight,
  Languages,
  LogOut,
  Maximize2,
  Monitor,
  Moon,
  MoveHorizontal,
  Sun,
} from "lucide-react";
import { Avatar, Center, Skeleton } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useMe } from "@/lib/hooks";
import { principalColor } from "@/lib/principals";
import { useTheme } from "@/lib/theme";
import { DOC_ZOOMS, docWidthStore, docZoomStore } from "@/lib/doc-prefs";
import { useSignOut } from "@/lib/auth-state";
import { LANGUAGE_NAMES, LANGUAGE_TAGS, LANGUAGES, languageStore, useT } from "@/i18n";

export function ProfilePage() {
  const t = useT();
  useTitle(t("account.profile"));
  const me = useMe();
  const signOut = useSignOut();
  const { theme, setTheme } = useTheme();
  const docWidth = docWidthStore.useStore();
  const docZoom = docZoomStore.useStore();
  const language = languageStore.useStore();
  const user = me.data?.user || me.data?.principal;
  if (me.isLoading) {
    return (
      <Page lane="focus">
        <Skeleton className="mb-8 h-8 w-40" />
        <Skeleton className="h-28 w-full" />
      </Page>
    );
  }
  if (me.error || !user) {
    return <Center>{t("account.profileLoadFailed")}</Center>;
  }
  return (
    <Page lane="focus">
      <SettingsNav />
      <PageHeader
        title={t("account.profile")}
        description={t("account.profileDescription")}
      />
      <div className="enter space-y-4" style={beat(2)}>
        {/* Narrow screens put Sign out under the identity. */}
        <Card className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <Avatar
              size={56}
              src={user.picture_url}
              name={user.name || user.email}
              color={me.data && principalColor(me.data.principal)}
            />
            <div className="min-w-0">
              <div className="font-heading text-lg font-medium">
                {user.name || t("account.signedInUser")}
              </div>
              <div className="break-all text-sm text-[var(--color-fg-muted)]">
                {user.email || user.id}
              </div>
            </div>
          </div>
          <Button
            variant="outline"
            busy={signOut.isPending}
            onClick={() => signOut.mutate()}
          >
            <LogOut className="h-4 w-4" /> {t("common.signOut")}
          </Button>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("account.appearance")}</CardTitle>
            <CardDescription>{t("account.appearanceDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-0.5 rounded-sm bg-[var(--color-surface-muted)] p-0.5 ring-1 ring-[var(--color-border)] dark:ring-transparent">
              {(
                [
                  ["light", t("common.themeLight"), Sun],
                  ["dark", t("common.themeDark"), Moon],
                  ["system", t("common.themeSystem"), Monitor],
                ] as const
              ).map(([v, label, Icon]) => (
                <button
                  key={v}
                  onClick={() => setTheme(v)}
                  aria-pressed={theme === v}
                  className="flex h-9 items-center justify-center gap-2 rounded-[6px] text-sm text-[var(--color-fg-muted)] transition-colors hover:text-[var(--color-fg)] aria-pressed:bg-[var(--color-surface)] aria-pressed:text-[var(--color-fg)] aria-pressed:shadow-[var(--shadow-border)]"
                >
                  <Icon className="h-4 w-4" /> {label}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("account.language")}</CardTitle>
            <CardDescription>{t("account.languageDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-0.5 rounded-sm bg-[var(--color-surface-muted)] p-0.5 ring-1 ring-[var(--color-border)] sm:grid-cols-4 dark:ring-transparent">
              {(["auto", ...LANGUAGES] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => languageStore.write(v)}
                  aria-pressed={language === v}
                  lang={v === "auto" ? undefined : LANGUAGE_TAGS[v]}
                  className="flex h-9 items-center justify-center gap-2 rounded-[6px] text-sm text-[var(--color-fg-muted)] transition-colors hover:text-[var(--color-fg)] aria-pressed:bg-[var(--color-surface)] aria-pressed:text-[var(--color-fg)] aria-pressed:shadow-[var(--shadow-border)]"
                >
                  {v === "auto" ? (
                    <>
                      <Languages className="h-4 w-4" /> {t("account.languageAuto")}
                    </>
                  ) : (
                    LANGUAGE_NAMES[v]
                  )}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("account.documentWidth")}</CardTitle>
            <CardDescription>{t("account.documentWidthDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-0.5 rounded-sm bg-[var(--color-surface-muted)] p-0.5 ring-1 ring-[var(--color-border)] sm:grid-cols-4 dark:ring-transparent">
              {(
                [
                  ["document", t("account.widthDocument"), AlignCenter],
                  ["medium", t("account.widthMedium"), ChevronsLeftRight],
                  ["wide", t("account.widthWide"), MoveHorizontal],
                  ["full", t("account.widthFull"), Maximize2],
                ] as const
              ).map(([v, label, Icon]) => (
                <button
                  key={v}
                  onClick={() => docWidthStore.write(v)}
                  aria-pressed={docWidth === v}
                  className="flex h-9 items-center justify-center gap-2 rounded-[6px] text-sm text-[var(--color-fg-muted)] transition-colors hover:text-[var(--color-fg)] aria-pressed:bg-[var(--color-surface)] aria-pressed:text-[var(--color-fg)] aria-pressed:shadow-[var(--shadow-border)]"
                >
                  <Icon className="h-4 w-4" /> {label}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("account.documentSize")}</CardTitle>
            <CardDescription>{t("account.documentSizeDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-0.5 rounded-sm bg-[var(--color-surface-muted)] p-0.5 ring-1 ring-[var(--color-border)] sm:grid-cols-6 dark:ring-transparent">
              {DOC_ZOOMS.map((z) => (
                <button
                  key={z}
                  onClick={() => docZoomStore.write(z)}
                  aria-pressed={docZoom === z}
                  className="flex h-9 items-center justify-center rounded-[6px] text-sm tabular-nums text-[var(--color-fg-muted)] transition-colors hover:text-[var(--color-fg)] aria-pressed:bg-[var(--color-surface)] aria-pressed:text-[var(--color-fg)] aria-pressed:shadow-[var(--shadow-border)]"
                >
                  {z}%
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}
