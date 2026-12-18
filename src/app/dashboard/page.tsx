"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, ArrowRight, AlertTriangle, XCircle, X } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, Metrics, PageHeader, SkeletonRows } from "@/components/ui/Layout";
import { CampaignLedger, type CampaignSummary } from "@/components/dashboard/CampaignLedger";

// ── Health Banner Types ─────────────────────────────────────────────────────
interface HealthWarning {
  id: string;
  severity: "error" | "warning";
  message: string;
}

interface Health {
  db?: string;
  redis?: string;
  serperCircuit?: string;
  serperApiKey?: string;
  llmProviders?: { cerebras: string; groq: string; gemini: string };
}

type Stats = { activeCampaigns: number; totalSent: number; totalDelivered?: number; deliveryRate: string };

function readWarnings(health: Health): HealthWarning[] {
  const warnings: HealthWarning[] = [];
  if (health.db === "error") {
    warnings.push({ id: "db-error", severity: "error", message: "Database connection failed. The application cannot store or retrieve data." });
  }
  if (health.redis === "error") {
    warnings.push({ id: "redis-error", severity: "error", message: "Redis is not connected. The lead generation pipeline will not work." });
  }
  const llm = health.llmProviders;
  if (llm && llm.cerebras === "not_configured" && llm.groq === "not_configured" && llm.gemini === "not_configured") {
    warnings.push({ id: "llm-none", severity: "warning", message: "No AI provider configured. Lead extraction is running in limited regex-only mode. Add your Groq API key in .env to unlock full extraction." });
  }
  if (health.serperCircuit === "open") {
    warnings.push({ id: "serper-circuit", severity: "warning", message: "Search API circuit breaker is open. Will auto-reset in ~5 minutes." });
  }
  return warnings;
}

function systemRows(h: Health): [string, string, boolean][] {
  const searchReady = h.serperCircuit !== "open" && h.serperApiKey !== "not_configured";
  const providers = (["cerebras", "groq", "gemini"] as const).map((key): [string, string, boolean] => {
    const ok = h.llmProviders?.[key] === "configured";
    return [key[0].toUpperCase() + key.slice(1), ok ? "Configured" : "Not set", ok];
  });
  return [
    ["Database", h.db === "connected" ? "Connected" : "Down", h.db === "connected"],
    ["Queue", h.redis === "connected" ? "Connected" : "Down", h.redis === "connected"],
    ["Web search", h.serperCircuit === "open" ? "Paused" : searchReady ? "Ready" : "No key", searchReady],
    ...providers,
  ];
}

export default function DashboardOverview() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentCampaigns, setRecentCampaigns] = useState<CampaignSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [health, setHealth] = useState<Health | null>(null);
  const [dismissedWarnings, setDismissedWarnings] = useState<Set<string>>(new Set());

  // ── Fetch system health on mount ────────────────────────────────────────
  useEffect(() => {
    const fetchHealth = async () => {
      try {
        const res = await fetch("/api/health");
        // 503 still carries the report, and is exactly when the warning matters.
        if (!res.ok && res.status !== 503) return;
        setHealth(await res.json());
      } catch {
        // Silently ignore — health banner is advisory, not critical
      }
    };
    fetchHealth();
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

  const warnings = health ? readWarnings(health).filter((w) => !dismissedWarnings.has(w.id)) : [];

  return (
    <div className="space-y-6">
      <AnimatePresence>
        {warnings.map((warning) => {
          const Icon = warning.severity === "error" ? XCircle : AlertTriangle;
          return (
            <motion.div
              key={warning.id}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className={`flex items-start gap-3 rounded-lg border p-4 ${warning.severity === "error" ? "border-danger/40 bg-danger/5 text-danger" : "border-warn/35 bg-warn/5 text-warn"}`}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <p className="flex-1 text-sm leading-relaxed">{warning.message}</p>
              <button onClick={() => setDismissedWarnings((prev) => new Set(prev).add(warning.id))} className="shrink-0 rounded p-1 hover:bg-surface-3" aria-label={`Dismiss ${warning.id} warning`}>
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>

      <PageHeader title="Overview" lead="Where your campaigns and your system stand right now.">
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

      <div className={`grid grid-cols-1 items-start gap-6 ${health ? "xl:grid-cols-[minmax(0,1fr)_17rem]" : ""}`}>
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

        {health && (
          <section aria-labelledby="system" className="panel">
            <h2 id="system" className="border-b border-line px-5 py-4 font-display text-lg font-semibold">System</h2>
            <dl className="px-5 py-2">
              {systemRows(health).map(([name, state, ok]) => (
                <div key={name} className="flex items-center justify-between border-b border-line/60 py-3 text-sm last:border-0">
                  <dt className="flex items-center gap-2.5">
                    <span className={`h-1.5 w-1.5 ${ok ? "bg-signal" : "bg-line-strong"}`} aria-hidden />
                    {name}
                  </dt>
                  <dd className="label">{state}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </div>
  );
}
