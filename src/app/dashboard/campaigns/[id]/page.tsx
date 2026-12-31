"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState, Metrics, PageHeader, SkeletonRows } from "@/components/ui/Layout";
import { toast } from "@/components/ui/Toast";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FAILED_STATUSES, OPENED_STATUSES, SENT_STATUSES } from "@/lib/email-status";

type EmailLog = {
  id: string;
  recipient: string;
  subject: string;
  status: string;
  createdAt: string;
  resendId?: string | null;
  error?: string | null;
};

type Campaign = {
  id: string;
  name: string;
  status: string;
  emailLogs: EmailLog[];
};

const logsPerPage = 10;

export default function CampaignDetailsPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = React.use(paramsPromise);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("ALL");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/campaigns/${params.id}`);
      if (res.ok) setCampaign(await res.json());
    } catch (err) {
      console.error("Failed to fetch campaign details", err);
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  // Follow a send while it runs.
  const queued = campaign?.emailLogs?.filter((l) => l.status === "PENDING").length ?? 0;
  const sending = queued > 0 || (campaign?.status === "ACTIVE" && campaign.emailLogs.length > 0);
  useEffect(() => {
    if (!sending) return;
    const timer = setInterval(load, 4000);
    return () => clearInterval(timer);
  }, [sending, load]);

  const refreshStatus = async () => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/campaigns/${params.id}/refresh`, { method: "POST" });
      if (!res.ok) toast(res.status === 429 ? "Please wait a minute before checking again." : "Could not check delivery. Try again later.");
      await load();
    } catch {
      toast("Network error. Please try again.");
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return <div className="panel"><SkeletonRows rows={8} label="Loading campaign" /></div>;
  }

  if (!campaign) {
    return (
      <div className="panel">
        <EmptyState title="Campaign not found. It may have been deleted, or you do not have access to it.">
          <ButtonLink href="/dashboard/campaigns" variant="outline">Back to campaigns</ButtonLink>
        </EmptyState>
      </div>
    );
  }

  const logs = campaign.emailLogs || [];
  const count = (statuses: string[]) => logs.filter((l) => statuses.includes(l.status)).length;
  const sent = count(SENT_STATUSES);
  const opened = count(OPENED_STATUSES);
  const clicked = count(["CLICKED"]);
  const failed = count(FAILED_STATUSES);
  const skipped = count(["QUOTA_EXCEEDED"]);
  // SMTP sends carry no resendId, so opens and clicks cannot be observed.
  const isSMTPCampaign = sent > 0 && logs.every((l) => !l.resendId);

  const shown = status === "ALL" ? logs : logs.filter((l) => l.status === status);
  const totalPages = Math.max(1, Math.ceil(shown.length / logsPerPage));
  const current = Math.min(page, totalPages);
  const rows = shown.slice((current - 1) * logsPerPage, current * logsPerPage);

  const funnel: [string, number][] = [["Recipients", logs.length], ["Sent", sent], ["Opened", opened], ["Clicked", clicked]];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/campaigns" className="mb-4 inline-flex items-center gap-2 text-sm text-ink-3 hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Campaigns
        </Link>
        <PageHeader title={campaign.name} lead={<span className="break-all font-mono text-xs text-ink-3">{campaign.id}</span>}>
          {logs.some((l) => l.resendId) && (
            <Button variant="outline" size="sm" onClick={refreshStatus} busy={refreshing}>Refresh status</Button>
          )}
          <StatusBadge status={campaign.status} />
        </PageHeader>
      </div>

      {queued > 0 && (
        <div role="status" className="rounded-lg border border-signal/30 bg-signal/10 p-4 text-sm">
          <strong className="tabular">Sending: {queued} left.</strong> You can close this page. Sending carries on.
        </div>
      )}

      {campaign.status === "PARTIAL" && (
        <div className="rounded-lg border border-warn/35 bg-warn/5 p-4 text-sm text-warn">
          <strong>Daily send limit reached.</strong> {skipped > 0 ? `${skipped} recipients are waiting. ` : ""}They resume automatically, once a day.
        </div>
      )}

      <Metrics
        label="Campaign results"
        items={[
          { name: "Open rate", value: isSMTPCampaign ? "–" : `${sent > 0 ? ((opened / sent) * 100).toFixed(1) : "0"}%`, tone: "text-signal" },
          { name: "Bounced or failed", value: failed, tone: failed > 0 ? "text-danger" : "" },
          { name: "Waiting on quota", value: skipped, tone: skipped > 0 ? "text-warn" : "" },
        ]}
      />

      <section aria-labelledby="funnel" className="panel p-5">
        <h2 id="funnel" className="font-display text-lg font-semibold">Delivery funnel</h2>
        <dl className="mt-4 space-y-3">
          {funnel.map(([name, value]) => (
            <div key={name} className="grid grid-cols-[6.5rem_minmax(0,1fr)_3.5rem] items-center gap-3">
              <dt className="label">{name}</dt>
              <dd aria-hidden className="h-6 overflow-hidden rounded-sm bg-surface-2">
                <span className="block h-full origin-left bg-signal/80 transition-transform duration-1000 ease-out" style={{ transform: `scaleX(${logs.length ? value / logs.length : 0})` }} />
              </dd>
              <dd className="tabular text-right font-mono text-sm">{value}</dd>
            </div>
          ))}
        </dl>
        {isSMTPCampaign && (
          <p className="mt-4 text-xs text-ink-3">Opens and clicks cannot be tracked over SMTP. An email counts as sent once the mail server accepts it.</p>
        )}
      </section>

      <section aria-labelledby="activity" className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 id="activity" className="font-display text-lg font-semibold">Email activity</h2>
          <div className="flex items-center gap-3">
            <span className="label">{shown.length} records</span>
            <select aria-label="Filter by email status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="field !w-auto !py-1.5 !text-xs">
              <option value="ALL">All statuses</option>
              {Array.from(new Set(logs.map((l) => l.status))).map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
              ))}
            </select>
          </div>
        </div>

        {logs.length === 0 ? (
          <EmptyState title="No email activity recorded yet." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="ledger">
                <thead>
                  <tr><th>Recipient</th><th>Subject</th><th>Status</th><th className="!text-right">Time</th></tr>
                </thead>
                <tbody>
                  {rows.map((log) => (
                    <tr key={log.id}>
                      <td className="font-mono text-xs">{log.recipient}</td>
                      <td className="max-w-[16rem] truncate text-ink-2" title={log.subject}>{log.subject}</td>
                      <td>
                        <StatusBadge status={log.status} />
                        {log.error && <p className="mt-1 max-w-[18rem] break-words text-xs text-ink-3">{log.error}</p>}
                      </td>
                      <td className="tabular whitespace-nowrap !text-right font-mono text-xs text-ink-3">{new Date(log.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-line p-3">
                <Button variant="ghost" size="sm" onClick={() => setPage(current - 1)} disabled={current === 1}>Previous</Button>
                <span className="label">Page {current} of {totalPages}</span>
                <Button variant="ghost" size="sm" onClick={() => setPage(current + 1)} disabled={current === totalPages}>Next</Button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
