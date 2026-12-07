import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { CloudOff, LogOut } from "lucide-react";
import { InboxMenu, AccountMenu, TopBar } from "./topbar";
import { useMe } from "@/lib/hooks";
import { useAccountSync, useSignInPath, useSignOut } from "@/lib/auth-state";
import { Button } from "@/components/ui/button";
import { Center, RetryButton } from "@/components/ui/misc";
import { ErrorState } from "@/components/error-state";
import { OneTimeKeyDialog } from "@/components/one-time-key-dialog";
import { UnsavedWords } from "@/components/unsaved-words";
import { cn } from "@/lib/cn";
import { useT } from "@/i18n";

// The app bar of every page but a document, which has its own bar. A
// document that does not open shows this one.
export function AppBar() {
  const me = useMe();
  const user = me.data?.user || me.data?.principal;
  return (
    <TopBar>
      {user && (
        <>
          <InboxMenu />
          <AccountMenu user={user} />
        </>
      )}
    </TopBar>
  );
}

export function AppShell() {
  const t = useT();
  useAccountSync();
  const me = useMe();
  const loc = useLocation();
  const signInPath = useSignInPath();
  const signOut = useSignOut();
  const documentPage = loc.pathname.startsWith("/app/d/");
  // The strip that gives iOS the color of the status bar takes the color of
  // the bar under it: the bar of a document, or the page.
  useEffect(() => {
    const root = document.documentElement;
    if (documentPage) root.style.setProperty("--top-fill", "var(--color-chrome)");
    else root.style.setProperty("--top-fill", "var(--color-bg)");
    return () => void root.style.removeProperty("--top-fill");
  }, [documentPage]);
  // A signed-out reader can open a document. The document page sends them
  // to sign in when the server does not let them read it.
  if (me.unauth && !documentPage) return <Navigate to={signInPath} replace />;
  if (me.isLoading) return <Center>{t("common.loadingWorkspace")}</Center>;
  // A workspace that did not load keeps the bar with the logo, and offers a
  // way out if it does not load again.
  if (!me.data && !me.unauth)
    return (
      <main className="relative h-full overflow-auto">
        <AppBar />
        <ErrorState
          title={t("common.workspaceFailed")}
          description={t("common.checkConnection")}
          icon={<CloudOff className="h-5 w-5" />}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <RetryButton query={me} />
              <Button
                variant="outline"
                busy={signOut.isPending}
                onClick={() => signOut.mutate()}
              >
                <LogOut className="h-4 w-4" /> {t("common.signOut")}
              </Button>
            </div>
          }
        />
      </main>
    );
  return (
    // A page keeps room for its scroll bar, so that it does not move when the
    // bar comes and goes. The document page does not scroll.
    <main
      className={cn(
        "relative h-full",
        documentPage ? "overflow-hidden" : "overflow-auto",
        !documentPage && "[scrollbar-gutter:stable]",
      )}
    >
      {!documentPage && <AppBar />}
      <Outlet />
      {/* A key that shows once, and words that only this tab holds, reach
          the reader on any page. */}
      <OneTimeKeyDialog />
      <UnsavedWords />
    </main>
  );
}
