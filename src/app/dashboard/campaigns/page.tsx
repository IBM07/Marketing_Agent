"use client";

import { useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { motion } from "framer-motion";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, PageHeader, SkeletonRows } from "@/components/ui/Layout";
import { CampaignLedger, type CampaignSummary } from "@/components/dashboard/CampaignLedger";

const filters = ["ALL", "ACTIVE", "PARTIAL", "COMPLETED", "PAUSED", "DRAFT"];

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");

  useEffect(() => {
    const fetchCampaigns = async () => {
      try {
        const res = await fetch("/api/campaigns?limit=100");
        if (res.ok) {
          const json = await res.json();
          setCampaigns(json.data || []);
        }
      } catch (err) {
        console.error("Failed to fetch campaigns", err);
      } finally {
        setLoading(false);
      }
    };
    fetchCampaigns();
  }, []);

  const filtered = campaigns.filter(
    (c) => c.name.toLowerCase().includes(search.toLowerCase()) && (filter === "ALL" || c.status === filter)
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Campaigns" lead="Every send, with how far it has got.">
        <ButtonLink href="/dashboard/campaigns/new">
          <Plus className="h-4 w-4" aria-hidden /> New Campaign
        </ButtonLink>
      </PageHeader>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label="Filter by status" className="flex max-w-full gap-1 overflow-x-auto rounded-md border border-line bg-surface-1 p-1">
          {filters.map((f) => (
            <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f} className={`relative whitespace-nowrap rounded px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${filter === f ? "text-ink" : "text-ink-3 hover:text-ink"}`}>
              {filter === f && <motion.span layoutId="campaign-filter" className="absolute inset-0 rounded bg-surface-3" />}
              <span className="relative">{f.toLowerCase()}</span>
            </button>
          ))}
        </div>
        <div className="relative lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden />
          <input type="search" aria-label="Search campaigns" placeholder="Search campaigns" value={search} onChange={(e) => setSearch(e.target.value)} className="field !pl-9" />
        </div>
      </div>

      <div className="panel overflow-hidden">
        {loading ? (
          <SkeletonRows rows={6} label="Loading campaigns" />
        ) : filtered.length === 0 ? (
          <EmptyState title={campaigns.length === 0 ? "No campaigns yet. Your first run takes one sentence." : "No campaigns match this search."}>
            {campaigns.length === 0 && <ButtonLink href="/dashboard/campaigns/new" variant="outline">Create campaign</ButtonLink>}
          </EmptyState>
        ) : (
          <CampaignLedger campaigns={filtered} />
        )}
      </div>
    </div>
  );
}
