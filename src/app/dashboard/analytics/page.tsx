"use client";

import { useEffect, useState } from "react";
import VolumeChart, { type DayVolume } from "@/components/dashboard/VolumeChart";
import { EmptyState, Metrics, PageHeader, SkeletonRows } from "@/components/ui/Layout";

type Summary = {
  totalSent: number;
  openRate: string;
  clickRate: string;
};

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DayVolume[]>([]);
  const [summary, setSummary] = useState<Summary>({ totalSent: 0, openRate: "0.0", clickRate: "0.0" });

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const res = await fetch("/api/analytics");
        if (res.ok) {
          const json = await res.json();
          setData(json.chartData ?? []);
          // A workspace with no data answers with an empty summary object.
          setSummary((prev) => ({ ...prev, ...json.summary }));
        }
      } catch (err) {
        console.error("Failed to fetch analytics:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchAnalytics();
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics" lead="Send volume and engagement across every campaign." />

      <Metrics
        label="Totals"
        items={[
          { name: "Total sent", value: loading ? "–" : summary.totalSent.toLocaleString() },
          { name: "Open rate", value: loading ? "–" : `${summary.openRate}%`, tone: "text-signal" },
          { name: "Click rate", value: loading ? "–" : `${summary.clickRate}%` },
        ]}
      />

      <section aria-labelledby="volume" className="panel p-5">
        <h2 id="volume" className="mb-4 font-display text-lg font-semibold">Volume by day</h2>
        {loading ? (
          <SkeletonRows rows={5} label="Loading analytics" />
        ) : data.length === 0 ? (
          <EmptyState title="Charts appear here once a campaign has sent email." />
        ) : (
          <VolumeChart data={data} />
        )}
      </section>
    </div>
  );
}
