import { motion } from "framer-motion";

export type JobProgress = {
  status: string;
  totalUrls: number;
  processedUrls: number;
  leadsFound: number;
  progressPct: number;
};

const MAX_DOTS = 80;

const headline: Record<string, string> = {
  QUEUED: "Queued",
  RUNNING: "Pipeline running",
  DONE: "Run complete",
  FAILED: "Run failed",
};

/** Draws the numbers reported by /api/agent/status: one dot per discovered page, lit once it has been read. */
export function PipelineMonitor({ jobId, progress }: { jobId: string | null; progress: JobProgress | null }) {
  const total = progress?.totalUrls ?? 0;
  const done = progress?.processedUrls ?? 0;
  const dots = Math.min(total, MAX_DOTS);
  const lit = total > 0 ? Math.round((done / total) * dots) : 0;
  const stats = [
    { name: "Pages found", value: total },
    { name: "Pages read", value: done },
    { name: "Leads found", value: progress?.leadsFound ?? 0 },
  ];

  return (
    <div className="panel overflow-hidden" aria-live="polite">
      <div className="flex items-center gap-3 border-b border-line px-5 py-3">
        <span className="h-2 w-2 animate-pulse rounded-full bg-signal" aria-hidden />
        <p className="label !text-ink-2">
          {!jobId
            ? "Submitting job"
            : total > 0 && done >= total && progress?.status === "RUNNING"
              ? "Pages read, now verifying leads"
              : headline[progress?.status ?? ""] ?? "Starting"}
        </p>
        <p className="tabular ml-auto font-mono text-xs text-ink-3">{Math.round(progress?.progressPct ?? 0)}%</p>
      </div>

      <div className="h-0.5 bg-surface-3">
        <motion.div
          className="h-full origin-left bg-signal"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: (progress?.progressPct ?? 0) / 100 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>

      <div className="flex min-h-[64px] flex-wrap content-center gap-2 px-5 py-4" aria-hidden>
        {dots === 0
          ? Array.from({ length: 24 }, (_, i) => (
              <span key={i} className="h-1.5 w-1.5 animate-pulse rounded-full bg-line-strong" style={{ animationDelay: `${i * 70}ms` }} />
            ))
          : Array.from({ length: dots }, (_, i) => (
              <span key={i} className={`h-1.5 w-1.5 rounded-full transition-colors duration-500 ${i < lit ? "bg-signal" : "bg-line-strong"}`} />
            ))}
      </div>

      <dl className="grid grid-cols-3 gap-px border-t border-line bg-line">
        {stats.map((s) => (
          <div key={s.name} className="bg-surface-1 px-5 py-3">
            <dt className="label">{s.name}</dt>
            <dd className="tabular mt-1 font-display text-2xl font-semibold">{s.value}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-line px-5 py-3 text-xs text-ink-3">This takes a few minutes. You can close this page: the search carries on, and you will find it here when you come back.</p>
    </div>
  );
}
