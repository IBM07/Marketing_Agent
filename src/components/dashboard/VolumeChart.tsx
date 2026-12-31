"use client";

import { useState } from "react";

export type DayVolume = { date: string; sent: number; opened: number; clicked: number; failed: number };

// One hue, three steps (validated as an ordinal ramp on the panel surface):
// clicked is part of opened, which is part of sent.
const series = [
  { key: "sent", name: "Sent", color: "#1f7a64" },
  { key: "opened", name: "Opened", color: "#2fb392" },
  { key: "clicked", name: "Clicked", color: "#7df0cc" },
] as const;

const label = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });

function Plot({ data, height, max, keys, active, setActive }: {
  data: DayVolume[];
  height: number;
  max: number;
  keys: readonly { key: keyof Omit<DayVolume, "date">; color: string }[];
  active: number | null;
  setActive: (i: number | null) => void;
}) {
  const slot = 100 / data.length;
  return (
    <svg width="100%" height={height} className="block overflow-visible" onPointerLeave={() => setActive(null)}>
      {[0, 0.5, 1].map((g) => (
        <line key={g} x1="0" x2="100%" y1={height - g * height} y2={height - g * height} className="stroke-line" strokeDasharray={g ? "2 4" : undefined} />
      ))}
      {data.map((d, i) => (
        <g key={d.date}>
          {keys.map((s) => {
            const h = (d[s.key] / max) * height;
            return <rect key={s.key} x={`${i * slot + slot * 0.18}%`} width={`${slot * 0.64}%`} y={height - h} height={h} rx="2" fill={s.color} opacity={active === null || active === i ? 1 : 0.4} />;
          })}
          {/* Full-height hit target, bigger than the bar. */}
          <rect x={`${i * slot}%`} width={`${slot}%`} y="0" height={height} fill="transparent" onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)} />
        </g>
      ))}
    </svg>
  );
}

export default function VolumeChart({ data }: { data: DayVolume[] }) {
  const [active, setActive] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const maxSent = Math.max(...data.map((d) => d.sent), 1);
  const maxFailed = Math.max(...data.map((d) => d.failed), 1);
  const day = data[active ?? data.length - 1];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-4 text-xs text-ink-2">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />{s.name}</li>
          ))}
          <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-danger" />Failed</li>
        </ul>
        <button onClick={() => setAsTable((v) => !v)} aria-pressed={asTable} className="label rounded border border-line px-2.5 py-1.5 hover:border-signal hover:!text-signal">
          {asTable ? "Show chart" : "Show table"}
        </button>
      </div>

      {asTable ? (
        <div className="mt-5 max-h-80 overflow-auto">
          <table className="ledger tabular">
            <thead><tr><th>Date</th><th>Sent</th><th>Opened</th><th>Clicked</th><th>Failed</th></tr></thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.date}><td>{label(d.date)}</td><td>{d.sent}</td><td>{d.opened}</td><td>{d.clicked}</td><td>{d.failed}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <figure className="mt-5">
          <p className="tabular min-h-5 font-mono text-xs text-ink-2" aria-live="polite">
            <span className="text-ink">{label(day.date)}</span> · {day.sent} sent · {day.opened} opened · {day.clicked} clicked · {day.failed} failed
          </p>
          <div className="mt-3 grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-2">
            <div className="tabular flex h-60 flex-col justify-between text-right font-mono text-[10px] text-ink-3">
              <span className="-translate-y-1/2">{maxSent}</span><span className="translate-y-1/2">0</span>
            </div>
            <Plot data={data} height={240} max={maxSent} keys={series} active={active} setActive={setActive} />
            <div className="tabular mt-5 self-start text-right font-mono text-[10px] text-ink-3">{maxFailed}</div>
            <div className="mt-5">
              <Plot data={data} height={44} max={maxFailed} keys={[{ key: "failed", color: "oklch(var(--danger))" }]} active={active} setActive={setActive} />
            </div>
          </div>
          <figcaption className="ml-12 mt-2 flex justify-between font-mono text-[10px] text-ink-3">
            <span>{label(data[0].date)}</span>
            {data.length > 1 && <span>{label(data[data.length - 1].date)}</span>}
          </figcaption>
        </figure>
      )}
    </div>
  );
}
