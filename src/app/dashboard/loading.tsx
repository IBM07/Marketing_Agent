import { SkeletonRows } from "@/components/ui/Layout";

export default function DashboardLoading() {
  return (
    <div className="space-y-6">
      <div className="skeleton h-9 w-56" />
      <div className="panel">
        <SkeletonRows rows={6} label="Loading dashboard" />
      </div>
    </div>
  );
}
