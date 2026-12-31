import { Mark } from "@/components/ui/Brand";

export default function Loading() {
  return (
    <div role="status" className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-canvas">
      <Mark className="h-8 w-8 animate-pulse" />
      <p className="label">Loading</p>
    </div>
  );
}
