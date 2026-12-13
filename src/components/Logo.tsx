export function Logo() {
  return (
    <span className="inline-flex items-center gap-2">
      <svg viewBox="0 0 64 64" className="size-8 shrink-0" aria-hidden="true">
        <rect width="64" height="64" rx="14" className="fill-primary" />
        <g className="fill-primary-foreground">
          <rect x="13" y="16" width="4" height="32" />
          <rect x="20" y="16" width="2" height="32" />
          <rect x="25" y="16" width="6" height="32" />
          <rect x="34" y="16" width="2" height="32" />
          <rect x="39" y="16" width="4" height="32" />
        </g>
        <rect x="46" y="16" width="5" height="32" className="fill-accent" />
      </svg>
      <span className="label-title text-lg sm:text-2xl">Scan &amp; Score</span>
    </span>
  );
}
