import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { beat } from "@/lib/enter";
import { SegmentedNav } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { useT } from "@/i18n";

// Slash's two content lanes: "app" for lists and grids, "focus" for one task
// at a time.
const LANE = { app: "max-w-[1136px]", focus: "max-w-[760px]" };

export function Page({
  lane = "app",
  className,
  children,
}: {
  lane?: keyof typeof LANE;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className="relative isolate min-h-full bg-[var(--color-bg)]">
      <div
        className={cn(
          // The top padding clears the floating app bar (h-14).
          "mx-auto px-4 pb-16 pt-20 md:px-8 md:pb-24 md:pt-24",
          LANE[lane],
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

// A title, one or two lines of description, and the page's own actions.
// There is no eyebrow: the rail already names the page.
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        "mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="enter text-xl font-semibold tracking-[-0.01em] md:text-2xl">
          {title}
        </h1>
        {description && (
          <p
            className="enter mt-1 max-w-[72ch] text-sm text-[var(--color-fg-muted)]"
            style={beat(1)}
          >
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="enter flex shrink-0 items-center gap-2" style={beat(1)}>
          {actions}
        </div>
      )}
    </header>
  );
}

const SETTINGS = [
  { value: "/app/settings/profile", label: "account.profile" },
  { value: "/app/settings/developers", label: "account.developers" },
  { value: "/app/settings/service-accounts", label: "account.bots" },
] as const;

// The settings pages, above their titles, so each is one click from the
// others. They are pages, so they are links and not tabs.
export function SettingsNav() {
  const t = useT();
  const { pathname } = useLocation();
  return (
    <SegmentedNav
      label={t("account.settings")}
      value={pathname}
      options={SETTINGS.map((s) => ({ value: s.value, label: t(s.label) }))}
      className="enter mb-6 w-fit"
    />
  );
}
