import type { ReactNode } from "react";

export function PageHeader({ title, lead, children }: { title: ReactNode; lead?: ReactNode; children?: ReactNode }) {
  return (
    <header className="rise flex flex-col gap-5 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="break-words font-display text-title font-semibold">{title}</h1>
        {lead && <p className="mt-2 max-w-[62ch] text-sm text-ink-2">{lead}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

/** A row of figures separated by hairlines, instead of floating stat cards. */
export function Metrics({ items, label }: { label: string; items: { name: string; value: ReactNode; note?: ReactNode; tone?: string }[] }) {
  return (
    <dl aria-label={label} className="panel spot grid grid-cols-2 gap-px overflow-hidden bg-line lg:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]" style={{ "--n": items.length } as React.CSSProperties}>
      {items.map((m) => (
        <div key={m.name} className="bg-surface-1 p-5 last:odd:col-span-2 lg:last:odd:col-span-1">
          <dt className="label">{m.name}</dt>
          <dd className={`tabular mt-3 font-display text-4xl font-semibold tracking-tight ${m.tone ?? ""}`}>{m.value}</dd>
          {m.note && <dd className="mt-1 text-xs text-ink-3">{m.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function EmptyState({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-16 text-center">
      <span className="grid grid-cols-5 gap-1.5" aria-hidden>
        {Array.from({ length: 15 }, (_, i) => (
          <span key={i} className={`h-1 w-1 rounded-full ${i === 7 ? "bg-signal" : "bg-line-strong"}`} />
        ))}
      </span>
      <p className="max-w-sm text-sm text-ink-2">{title}</p>
      {children}
    </div>
  );
}

export function SkeletonRows({ rows = 4, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-px">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <div className="skeleton h-4 flex-1" />
          <div className="skeleton h-4 w-24" />
          <div className="skeleton h-4 w-16" />
        </div>
      ))}
    </div>
  );
}
