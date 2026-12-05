import { cn } from "@/lib/cn";
import markUrl from "@/assets/logo-mark.png";

// LogoMark is the icon alone: the white mark on the green ground, with round
// corners. The class sets its size.
export function LogoMark({ className }: { className?: string }) {
  return (
    <img
      src={markUrl}
      alt=""
      aria-hidden
      draggable={false}
      className={cn(
        "aspect-square w-auto max-w-none shrink-0 rounded-[22%]",
        className,
      )}
    />
  );
}

// Logo is the icon and the "Bochord" wordmark, set in the font of the app. The
// wordmark is navy in light mode and white in dark mode. The class sets the
// height of the wordmark. The icon is taller than that and spills over the
// box by the same amount above and below, so the box keeps the height it had
// when it held the wordmark alone.
export function Logo({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="Bochord"
      className={cn("inline-flex items-center gap-[0.5em] align-middle", className)}
    >
      <LogoMark className="h-[140%]" />
      <svg viewBox="0 0 700 160" aria-hidden className="h-full w-auto">
        <text
          x="0"
          y="126"
          fontSize="150"
          fontWeight="600"
          letterSpacing="-6"
          className="fill-[#0c2651] dark:fill-white"
        >
          Bochord
        </text>
      </svg>
    </span>
  );
}
