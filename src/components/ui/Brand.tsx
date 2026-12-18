/** Mark: a scattered field with one point resolved. */
export function Mark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <g className="fill-ink-3">
        <circle cx="4" cy="5" r="1.4" /><circle cx="13" cy="3" r="1" /><circle cx="21" cy="8" r="1.2" />
        <circle cx="3" cy="15" r="1" /><circle cx="19" cy="19" r="1.4" /><circle cx="9" cy="21" r="1.1" />
      </g>
      <rect x="8" y="8" width="8" height="8" rx="1" className="fill-signal" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5">
      <Mark />
      <span className="font-display text-[17px] font-bold tracking-tight">HyperDrive</span>
    </span>
  );
}
