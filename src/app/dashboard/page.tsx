"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, ArrowRight, AlertTriangle, X } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, Metrics, PageHeader, SkeletonRows } from "@/components/ui/Layout";
import { CampaignLedger, type CampaignSummary } from "@/components/dashboard/CampaignLedger";

type Stats = { activeCampaigns: number; totalSent: number; totalDelivered?: number | null; deliveryRate: string };

type Ready = Record<"serper" | "cerebras" | "groq" | "gemini" | "email", boolean>;

type SetupWarning = { id: string; message: string };

function readWarnings(ready: Ready): SetupWarning[] {
  const warnings: SetupWarning[] = [];
  const ai = ready.cerebras || ready.groq || ready.gemini;
  if (!ready.serper || !ai) {
    const missing = [!ready.serper && "a Serper search key", !ai && "an AI key (Cerebras, Groq or Gemini)"].filter(Boolean);
    warnings.push({ id: "keys", message: `To find leads, add ${missing.join(" and ")}. All of them have free plans.` });
  }
  if (!ready.email) warnings.push({ id: "email", message: "To send campaigns, add your SMTP details or a Resend key." });
  return warnings;
}

function setupRows(ready: Ready): [string, boolean][] {
  return [
    ["Web search", ready.serper],
    ["Cerebras", ready.cerebras],
    ["Groq", ready.groq],
    ["Gemini", ready.gemini],
    ["Email", ready.email],
  ];
}

export default function DashboardOverview() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentCampaigns, setRecentCampaigns] = useState<CampaignSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState<Ready | null>(null);
  const [dismissedWarnings, setDismissedWarnings] = useState<Set<string>>(new Set());

  useEffect(() => {
    // Advisory only: the overview still works when this cannot be read.
    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setReady(data?.ready ?? null))
      .catch(() => setReady(null));
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [campaignsRes, statsRes] = await Promise.all([fetch("/api/campaigns"), fetch("/api/stats")]);
        const campaignsResult = await campaignsRes.json();
        const statsResult = await statsRes.json();

        const campaignsData = campaignsResult.data || campaignsResult;
        if (Array.isArray(campaignsData)) setRecentCampaigns(campaignsData);
        if (typeof statsResult?.totalSent === "number") setStats(statsResult);
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const warnings = ready ? readWarnings(ready).filter((w) => !dismissedWarnings.has(w.id)) : [];

  return (
    <div className="space-y-6">
      <AnimatePresence>
        {warnings.map((warning) => (
          <motion.div
            key={warning.id}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-start gap-3 rounded-lg border border-warn/35 bg-warn/5 p-4 text-warn"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p className="flex-1 text-sm leading-relaxed">
              {warning.message}{" "}
              <Link href="/dashboard/settings" className="font-semibold underline underline-offset-4">Open Settings</Link>
            </p>
            <button onClick={() => setDismissedWarnings((prev) => new Set(prev).add(warning.id))} className="shrink-0 rounded p-1 hover:bg-surface-3" aria-label={`Dismiss ${warning.id} warning`}>
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>

      <PageHeader title="Overview" lead="Where your campaigns and your setup stand right now.">
        <ButtonLink href="/dashboard/campaigns/new" data-magnetic>
          <Plus className="h-4 w-4" aria-hidden /> New Campaign
        </ButtonLink>
      </PageHeader>

      <Metrics
        label="Workspace totals"
        items={[
          { name: "Active campaigns", value: stats?.activeCampaigns ?? "–", note: "Active or partially sent" },
          { name: "Emails sent", value: stats?.totalSent.toLocaleString() ?? "–" },
          { name: "Delivered", value: stats?.totalDelivered?.toLocaleString() ?? "–" },
          { name: "Delivery rate", value: stats?.deliveryRate ?? "–", tone: "text-signal" },
        ]}
      />

      <div className={`grid grid-cols-1 items-start gap-6 ${ready ? "xl:grid-cols-[minmax(0,1fr)_17rem]" : ""}`}>
        <section aria-labelledby="recent" className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 id="recent" className="font-display text-lg font-semibold">Recent campaigns</h2>
            <Link href="/dashboard/campaigns" className="group flex items-center gap-1.5 text-sm text-ink-2 hover:text-signal">
              View all <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden />
            </Link>
          </div>
          {loading ? (
            <SkeletonRows label="Loading campaigns" />
          ) : recentCampaigns.length === 0 ? (
            <EmptyState title="No campaigns yet. Deploy your first agent swarm above." />
          ) : (
            <CampaignLedger campaigns={recentCampaigns.slice(0, 6)} />
          )}
        </section>

        {ready && (
          <section aria-labelledby="system" className="panel">
            <h2 id="system" className="border-b border-line px-5 py-4 font-display text-lg font-semibold">Your setup</h2>
            <dl className="px-5 py-2">
              {setupRows(ready).map(([name, ok]) => (
                <div key={name} className="flex items-center justify-between border-b border-line/60 py-3 text-sm last:border-0">
                  <dt className="flex items-center gap-2.5">
                    <span className={`h-1.5 w-1.5 ${ok ? "bg-signal" : "bg-line-strong"}`} aria-hidden />
                    {name}
                  </dt>
                  <dd className="label">{ok ? "Ready" : "Not set"}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </div>
  );
}
