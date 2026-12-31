import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";

export type CampaignSummary = {
  id: string;
  name: string;
  status: string;
  createdAt?: string;
  delivery?: { sent: number; total: number };
};

export function CampaignLedger({ campaigns }: { campaigns: CampaignSummary[] }) {
  return (
    <ul>
      {campaigns.map((c, i) => {
        const d = c.delivery;
        const pct = d && d.total > 0 ? Math.round((d.sent / d.total) * 100) : 0;
        return (
          <li key={c.id} className="rise border-b border-line/60 last:border-0" style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}>
            <Link href={`/dashboard/campaigns/${c.id}`} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-3 px-5 py-4 transition-colors hover:bg-surface-2/60 md:grid-cols-[minmax(0,1fr)_8rem_13rem_1rem]">
              <span className="min-w-0">
                <span className="block truncate font-medium group-hover:text-signal">{c.name}</span>
                {c.createdAt && <span className="mt-0.5 block text-xs text-ink-3">Created {new Date(c.createdAt).toLocaleDateString()}</span>}
              </span>
              <span className="justify-self-end md:justify-self-start"><StatusBadge status={c.status} /></span>
              <span className="col-span-2 md:col-span-1">
                <span className="tabular flex justify-between font-mono text-[11px] text-ink-3">
                  <span>{d && d.total > 0 ? `${d.sent} of ${d.total} sent` : "Nothing sent yet"}</span>
                  {d && d.total > 0 && <span>{pct}%</span>}
                </span>
                <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-surface-3">
                  <span className="block h-full origin-left bg-signal transition-transform duration-700 ease-out" style={{ transform: `scaleX(${pct / 100})` }} />
                </span>
              </span>
              <ChevronRight className="hidden h-4 w-4 text-ink-3 transition-transform group-hover:translate-x-1 group-hover:text-ink md:block" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
