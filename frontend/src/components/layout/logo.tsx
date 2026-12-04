// Logo is the "Bochord" wordmark, set in the font of the app. It is navy in
// light mode and white in dark mode.
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 700 160" role="img" aria-label="Bochord" className={className}>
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
  );
}
