import { Page, PageHeader, SettingsNav } from "@/components/layout/page";
import { beat } from "@/lib/enter";
import { useTitle } from "@/lib/use-title";
import {
  AlignCenter,
  ChevronsLeftRight,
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

export function ProfilePage() {
  useTitle("Profile");
  const me = useMe();
  const signOut = useSignOut();
  const { theme, setTheme } = useTheme();
  const docWidth = docWidthStore.useStore();
  const docZoom = docZoomStore.useStore();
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
    return <Center>Could not load your profile.</Center>;
  }
  return (
    <Page lane="focus">
      <SettingsNav />
      <PageHeader
        title="Profile"
        description="How you appear, and how bochord works for you."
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
                {user.name || "Signed-in user"}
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
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>Choose how bochord looks to you.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-0.5 rounded-sm bg-[var(--color-surface-muted)] p-0.5 ring-1 ring-[var(--color-border)] dark:ring-transparent">
              {(
                [
                  ["light", "Light", Sun],
                  ["dark", "Dark", Moon],
                  ["system", "System", Monitor],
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
            <CardTitle>Document width</CardTitle>
            <CardDescription>
              Most documents keep their text in a narrow column, with margins at both
              sides. A wider setting takes the room from the margins.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-0.5 rounded-sm bg-[var(--color-surface-muted)] p-0.5 ring-1 ring-[var(--color-border)] sm:grid-cols-4 dark:ring-transparent">
              {(
                [
                  ["document", "As written", AlignCenter],
                  ["medium", "Medium", ChevronsLeftRight],
                  ["wide", "Wide", MoveHorizontal],
                  ["full", "Full", Maximize2],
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
            <CardTitle>Document size</CardTitle>
            <CardDescription>
              How large a document shows on this device. A smaller size fits more of the
              page on a phone.
            </CardDescription>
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
