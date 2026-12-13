/** Phone held over the ingredient list on the back of a package, ready for the photo. */
export function PhotoGuideArt({ label }: { label: string }) {
  return (
    <svg
      viewBox="0 0 320 240"
      role="img"
      aria-label={label}
      className="h-auto w-full max-w-sm text-foreground"
      fill="none"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* package, seen from the back */}
      <rect x="24" y="34" width="150" height="182" rx="8" className="fill-card" />
      <path d="M24 62h150" />
      <rect x="42" y="80" width="114" height="74" rx="4" className="fill-background" strokeWidth="3" />
      <g strokeWidth="3" className="text-muted-foreground">
        <path d="M52 94h70M52 106h94M52 118h84M52 130h94M52 142h56" />
      </g>
      {/* barcode */}
      <g strokeWidth="3">
        <path d="M46 176v26M54 176v26M60 176v26M70 176v26M76 176v26M86 176v26M92 176v26M102 176v26" />
      </g>
      {/* phone */}
      <rect x="150" y="20" width="132" height="204" rx="18" className="fill-card" />
      <rect x="162" y="40" width="108" height="150" rx="6" className="fill-background" strokeWidth="3" />
      <g strokeWidth="3" className="text-muted-foreground">
        <path d="M178 76h62M178 92h76M178 108h68M178 124h76M178 140h44" />
      </g>
      {/* focus frame */}
      <g className="text-primary" strokeWidth="5">
        <path d="M170 64V52h12M262 64V52h-12M170 152v12h12M262 152v12h-12" />
      </g>
      <circle cx="216" cy="207" r="8" strokeWidth="3" />
      {/* ready signal */}
      <circle cx="268" cy="44" r="22" className="fill-accent" />
      <path d="M257 44l8 8 14-16" strokeWidth="5" />
    </svg>
  );
}
