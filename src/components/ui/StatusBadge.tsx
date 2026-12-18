const tones = {
  signal: "border-signal/35 text-signal",
  info: "border-info/35 text-info",
  warn: "border-warn/35 text-warn",
  danger: "border-danger/40 text-danger",
  quiet: "border-line-strong text-ink-2",
};

/** Campaign and email statuses share one map so every screen agrees. */
const statusTone: Record<string, keyof typeof tones> = {
  ACTIVE: "signal",
  DELIVERED: "signal",
  OPENED: "info",
  CLICKED: "info",
  COMPLETED: "info",
  PARTIAL: "warn",
  PAUSED: "warn",
  QUOTA_EXCEEDED: "warn",
  FAILED: "danger",
  BOUNCED: "danger",
  COMPLAINED: "danger",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] ${tones[statusTone[status] ?? "quiet"]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {status.replace(/_/g, " ")}
    </span>
  );
}
