import type { ChangeEvent } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Upload, Zap } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PipelineMonitor, type JobProgress } from "./PipelineMonitor";

export type LeadMode = "scrape" | "upload";
export type ScrapeResult = { leadsExtracted: number; companySamples: string[] };

type Props = {
  leadMode: LeadMode;
  setLeadMode: (mode: LeadMode) => void;
  scrapePrompt: string;
  setScrapePrompt: (value: string) => void;
  isScraping: boolean;
  activeJobId: string | null;
  jobProgress: JobProgress | null;
  scrapeResult: ScrapeResult | null;
  scrapeError: string | null;
  onScrape: () => void;
  onDismissError: () => void;
  onFile: (e: ChangeEvent<HTMLInputElement>) => void;
  fileName: string;
  recipientCount: number;
};

const modes: { id: LeadMode; name: string }[] = [
  { id: "scrape", name: "Search the web" },
  { id: "upload", name: "Upload a file" },
];

export function StepLeads(p: Props) {
  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-md border border-line bg-canvas p-1" role="group" aria-label="Lead source">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={p.leadMode === m.id}
            onClick={() => p.setLeadMode(m.id)}
            className={`relative rounded px-4 py-2 text-sm font-medium transition-colors ${p.leadMode === m.id ? "text-ink" : "text-ink-3 hover:text-ink"}`}
          >
            {p.leadMode === m.id && (
              <motion.span layoutId="lead-mode" className="absolute inset-0 rounded bg-surface-3" transition={{ type: "spring", stiffness: 500, damping: 40 }} />
            )}
            <span className="relative z-10">{m.name}</span>
          </button>
        ))}
      </div>

      {p.leadMode === "scrape" && (
        <div className="space-y-4">
          <div>
            <label htmlFor="scrapePrompt" className="mb-2 block text-sm font-medium">Who do you want to reach?</label>
            <textarea
              id="scrapePrompt"
              rows={3}
              placeholder='e.g. "Independent dental clinics in Austin with online booking"'
              value={p.scrapePrompt}
              onChange={(e) => p.setScrapePrompt(e.target.value)}
              className="field resize-none"
            />
          </div>

          {p.isScraping && <PipelineMonitor jobId={p.activeJobId} progress={p.jobProgress} />}

          {p.scrapeResult && (
            <div className="flex items-start gap-3 rounded-lg border border-signal/30 bg-signal/10 p-4 text-sm">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-signal" aria-hidden />
              <p className="min-w-0 break-words">
                <strong className="tabular">{p.scrapeResult.leadsExtracted}</strong> leads found
                {p.scrapeResult.companySamples.length > 0 && <>, including {p.scrapeResult.companySamples.join(", ")}</>}.{" "}
                <button type="button" onClick={p.onDismissError} className="text-signal underline underline-offset-4">Search again</button>
              </p>
            </div>
          )}

          {p.scrapeError && (
            <div role="alert" className="space-y-3 rounded-lg border border-warn/30 bg-warn/10 p-4">
              <p className="break-words text-sm text-warn">{p.scrapeError}</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={p.onDismissError}>Try again</Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    p.onDismissError();
                    p.setLeadMode("upload");
                  }}
                >
                  Upload a file instead
                </Button>
              </div>
            </div>
          )}

          {!p.scrapeResult && !p.scrapeError && (
            <Button onClick={p.onScrape} busy={p.isScraping} disabled={!p.scrapePrompt.trim()}>
              {!p.isScraping && <Zap className="h-4 w-4" aria-hidden />}
              {p.isScraping ? "Finding leads..." : "Find Leads"}
            </Button>
          )}
        </div>
      )}

      {p.leadMode === "upload" && (
        <div className="space-y-4">
          <label className="spot relative flex min-h-[160px] w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line-strong bg-canvas px-4 py-6 text-center transition-colors focus-within:border-signal hover:border-signal">
            <Upload className="h-5 w-5 text-ink-3" aria-hidden />
            <span className="max-w-full break-all text-sm text-ink-2">{p.fileName || "Click to upload .csv, .xlsx, or .xls files"}</span>
            <span className="text-xs text-ink-3">Every cell that looks like an email address becomes a recipient.</span>
            <input
              type="file"
              accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
              onChange={p.onFile}
              className="sr-only"
            />
          </label>
          {p.recipientCount > 0 && (
            <p className="flex items-center gap-2 rounded-lg border border-signal/30 bg-signal/10 p-3 text-sm">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-signal" aria-hidden />
              <span><strong className="tabular">{p.recipientCount}</strong> email recipients found in the file.</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
