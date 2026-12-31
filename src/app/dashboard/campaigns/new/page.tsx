"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Send, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import { StepLeads, type LeadMode, type ScrapeResult } from "@/components/dashboard/wizard/StepLeads";
import type { JobProgress } from "@/components/dashboard/wizard/PipelineMonitor";
import { StepAudience, StepContext, StepOffer, StepReview } from "@/components/dashboard/wizard/Steps";

const steps = [
  { name: "Find leads", title: "Find Leads", lead: "Describe who you want to reach, or bring your own list." },
  { name: "Context", title: "Campaign Context", lead: "Name the campaign and pick its objective." },
  { name: "Audience", title: "Target Audience", lead: "Who is this email for?" },
  { name: "Offer", title: "Value Proposition", lead: "What are you offering them?" },
  { name: "Review", title: "Review and activate", lead: "Read the draft before anything is sent." },
];

/** Remembers the current search, so that it can be picked up after the page was closed. */
const JOB_KEY = "hyperdrive:search-job";
const forgetJob = () => localStorage.removeItem(JOB_KEY);

export default function NewCampaign() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    goal: "Lead Generation",
    niche: "",
    valueProp: ""
  });

  const [generatedSubject, setGeneratedSubject] = useState("");
  const [generatedCopy, setGeneratedCopy] = useState("");
  const [recipientsList, setRecipientsList] = useState<string[]>([]);
  const [fileName, setFileName] = useState("");

  // Scraper-first state
  const [scrapePrompt, setScrapePrompt] = useState("");
  const [isScraping, setIsScraping] = useState(false);
  const [scrapeResult, setScrapeResult] = useState<ScrapeResult | null>(null);
  const [scrapeError, setScrapeError] = useState<string | null>(null);
  const [leadMode, setLeadMode] = useState<LeadMode>("scrape");

  // Async job tracking state
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [jobProgress, setJobProgress] = useState<JobProgress | null>(null);

  // Add robust keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isEnter = e.key === 'Enter';
      const hasModifier = e.ctrlKey || e.metaKey;

      if (isEnter) {
        // Require Ctrl+Enter or Cmd+Enter to proceed globally in this wizard
        if (!hasModifier) return;

        e.preventDefault();
        if (step === 1 && recipientsList.length === 0) {
          // Block continue from Step 1 if no leads
          return;
        }
        if (step < 4) {
          setStep((s) => s + 1);
        } else if (step === 4 && !isGenerating) {
          handleGenerate();
        } else if (step === 5 && !isSaving && !isSuccess) {
          handleActivate();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, isGenerating, isSaving, isSuccess, formData, generatedSubject, generatedCopy, recipientsList]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();

    reader.onload = async (evt) => {
      try {
        const XLSX = await import("xlsx");
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws);

        const emails = new Set<string>();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        data.forEach((row: unknown) => {
          if (row && typeof row === 'object') {
            Object.values(row).forEach((val: unknown) => {
              if (typeof val === 'string' && emailRegex.test(val.trim())) {
                emails.add(val.trim());
              }
            });
          }
        });

        setRecipientsList(Array.from(emails));
        if (emails.size === 0) toast("No email addresses were found in that file.");
      } catch (err) {
        console.error("Error parsing file:", err);
        toast("Failed to parse file. Please ensure it's a valid CSV or Excel file.");
      }
    };

    reader.readAsBinaryString(file);
  };


  // Follows a search until it ends, whether it was started just now or on an earlier visit.
  const followJob = async (jobId: string, signal: { stopped: boolean }) => {
    setIsScraping(true);
    setActiveJobId(jobId);
    try {
      let final;
      for (;;) {
        const res = await fetch(`/api/agent/status?jobId=${jobId}`).catch(() => null);
        if (signal.stopped) return;
        if (res && (res.status === 403 || res.status === 404)) {
          forgetJob(); // Deleted, or started from another account in this browser
          return;
        }
        if (res?.ok) {
          const status = await res.json();
          setJobProgress(status);
          if (status.status === "DONE" || status.status === "FAILED") {
            final = status;
            break;
          }
        }
        await new Promise((resolve) => setTimeout(resolve, 3000));
        if (signal.stopped) return;
      }

      if (final.status === "FAILED" && final.leadsFound === 0) {
        setScrapeError(final.errorMessage || "The search failed. Try again.");
        forgetJob();
        return;
      }
      if (final.leadsFound === 0) {
        setScrapeError("No leads found. Try broadening your search description.");
        forgetJob();
        return;
      }

      const leadsRes = await fetch(`/api/leads?jobId=${jobId}&limit=500`);
      if (!leadsRes.ok) throw new Error("Leads could not be loaded");
      const leads: { email: string; companyName: string }[] = (await leadsRes.json()).data ?? [];
      if (signal.stopped) return;
      setRecipientsList(leads.map((l) => l.email));
      setScrapeResult({
        leadsExtracted: leads.length,
        companySamples: Array.from(new Set(leads.map((l) => l.companyName))).slice(0, 3),
      });
    } catch {
      if (!signal.stopped) setScrapeError("Network error. Please try again.");
    } finally {
      if (!signal.stopped) setIsScraping(false);
    }
  };

  const savedCampaign = useRef<{ id: string } | null>(null);
  const following = useRef({ stopped: false });

  // Pick up a search that was still running, or finished, while the page was closed.
  useEffect(() => {
    const signal = { stopped: false };
    following.current = signal;
    const jobId = localStorage.getItem(JOB_KEY);
    if (jobId) followJob(jobId, signal);
    return () => {
      following.current.stopped = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleScrape = async () => {
    if (!scrapePrompt.trim()) return;
    setIsScraping(true);
    setScrapeError(null);
    setScrapeResult(null);
    setActiveJobId(null);
    setJobProgress(null);

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: scrapePrompt }),
      });
      const data = await res.json();
      if (!res.ok || !data.jobId) {
        setScrapeError(data.error || "Failed to start the search. Try again.");
        setIsScraping(false);
        return;
      }
      localStorage.setItem(JOB_KEY, data.jobId);
      await followJob(data.jobId, following.current);
    } catch {
      setScrapeError("Network error. Please try again.");
      setIsScraping(false);
    }
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const prompt = `Campaign Name: ${formData.name}\nGoal: ${formData.goal}\nTarget Audience: ${formData.niche}\nValue Proposition: ${formData.valueProp}`;
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      if (res.ok) {
        setGeneratedSubject(data.subject || "Action Required");
        setGeneratedCopy(data.body || data.result || "No copy generated.");
        setStep(5);
      } else {
        toast((typeof data === "string" ? data : data?.error) || "Failed to generate copy");
      }
    } catch (e) {
      console.error(e);
      toast("Generation failed. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleActivate = async () => {
    // Client-side guard: prevent sending if name was lost (e.g. by Fast Refresh)
    if (!formData.name.trim()) {
      toast("Campaign name is required. Please go back to Step 2 and enter a name.");
      return;
    }
    setIsSaving(true);
    try {
      // A second try after a failed send reuses the campaign saved by the first.
      let campaign = savedCampaign.current;
      if (!campaign) {
        const campRes = await fetch("/api/campaigns", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formData.name,
            goal: formData.goal,
            targetAudience: formData.niche,
          }),
        });
        if (!campRes.ok) {
          const errBody = await campRes.json().catch(() => ({}));
          throw new Error(errBody.error || `Server returned ${campRes.status}`);
        }
        campaign = savedCampaign.current = (await campRes.json()) as { id: string };
      }

      if (recipientsList.length > 0) {
        const sendRes = await fetch("/api/campaigns/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            campaignId: campaign.id,
            recipients: recipientsList,
            subject: generatedSubject || `Action Required: Info on ${formData.name}`,
            content: generatedCopy,
          }),
        });
        if (!sendRes.ok) {
          const sendData = await sendRes.json().catch(() => ({}));
          throw new Error(sendData.error || "Failed to send emails. Check your mail configuration.");
        }
      }

      forgetJob();
      setIsSaving(false);
      setIsSuccess(true);
      setTimeout(() => router.push(`/dashboard/campaigns/${campaign.id}`), 1500);
    } catch (e) {
      console.error(e);
      const msg = e instanceof Error ? e.message : "Unknown error";
      toast(msg);
      setIsSaving(false);
    }
  };

  const current = steps[step - 1];
  const busy = isGenerating || isSuccess;

  return (
    <div className="mx-auto max-w-5xl pb-12">
      <Link href="/dashboard" className="mb-5 inline-flex items-center gap-2 text-sm text-ink-3 transition-colors hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Back to Dashboard
      </Link>
      <h1 className="font-display text-title font-semibold">Deploy New Agent</h1>
      <p className="mt-2 text-sm text-ink-2">Five steps from a description of your audience to a sent email.</p>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="Campaign steps">
          <ol className="grid grid-cols-5 gap-1.5 lg:flex lg:flex-col lg:gap-1">
            {steps.map((s, i) => {
              const n = i + 1;
              const active = n === step && !isSuccess;
              const done = n < step || isSuccess;
              return (
                <li key={s.name} aria-current={active ? "step" : undefined} className="relative lg:py-2.5 lg:pl-4">
                  <span className={`block h-1 rounded-full lg:absolute lg:inset-y-1 lg:left-0 lg:h-auto lg:w-0.5 ${done || active ? "bg-signal" : "bg-line-strong"}`} aria-hidden />
                  <span className={`hidden items-center gap-3 text-sm lg:flex ${active ? "font-semibold text-ink" : done ? "text-ink-2" : "text-ink-3"}`}>
                    <span className="tabular w-4 font-mono text-xs">{done ? <Check className="h-3.5 w-3.5 text-signal" aria-hidden /> : n}</span>
                    {s.name}
                  </span>
                </li>
              );
            })}
          </ol>
        </nav>

        <section className="panel spot" aria-busy={isGenerating}>
          {!busy && (
            <header className="border-b border-line px-5 py-5 sm:px-8">
              <p className="label">Step {step} of {steps.length}</p>
              <h2 className="mt-2 font-display text-2xl font-semibold">{current.title}</h2>
              <p className="mt-1 text-sm text-ink-2">{current.lead}</p>
            </header>
          )}

          <div className="p-5 sm:p-8">
            <AnimatePresence mode="wait" initial={false}>
              {isSuccess ? (
                <motion.div key="success" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center py-20 text-center">
                  <CheckCircle2 className="h-12 w-12 text-signal" aria-hidden />
                  <h2 className="mt-5 font-display text-3xl font-semibold">Agent Deployed</h2>
                  <p className="mt-2 max-w-md text-sm text-ink-2">The campaign is saved. Taking you to it now.</p>
                </motion.div>
              ) : isGenerating ? (
                <motion.div key="generating" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="py-16" role="status">
                  <p className="font-display text-2xl font-semibold">Writing your email</p>
                  <p className="mt-2 text-sm text-ink-2">Drafting a subject and body from your answers.</p>
                  <div className="mt-8 space-y-3" aria-hidden>
                    {["w-2/3", "w-full", "w-11/12", "w-full", "w-1/2"].map((w, i) => (
                      <div key={i} className={`skeleton h-3 ${w}`} />
                    ))}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key={`step-${step}`}
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                >
                  {step === 1 && (
                    <StepLeads
                      leadMode={leadMode}
                      setLeadMode={setLeadMode}
                      scrapePrompt={scrapePrompt}
                      setScrapePrompt={setScrapePrompt}
                      isScraping={isScraping}
                      activeJobId={activeJobId}
                      jobProgress={jobProgress}
                      scrapeResult={scrapeResult}
                      scrapeError={scrapeError}
                      onScrape={handleScrape}
                      onDismissError={() => {
                        forgetJob();
                        setScrapeError(null);
                        setScrapeResult(null);
                        setRecipientsList([]);
                      }}
                      onFile={handleFileUpload}
                      fileName={fileName}
                      recipientCount={recipientsList.length}
                    />
                  )}
                  {step === 2 && <StepContext form={formData} setForm={setFormData} />}
                  {step === 3 && <StepAudience form={formData} setForm={setFormData} />}
                  {step === 4 && <StepOffer form={formData} setForm={setFormData} />}
                  {step === 5 && (
                    <StepReview
                      subject={generatedSubject}
                      setSubject={setGeneratedSubject}
                      body={generatedCopy}
                      setBody={setGeneratedCopy}
                      recipientCount={recipientsList.length}
                    />
                  )}

                  <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                    <Button variant="ghost" onClick={() => setStep(Math.max(1, step - 1))} disabled={step === 1 || isSaving} className={step === 1 ? "invisible" : ""}>
                      Previous
                    </Button>

                    <div className="ml-auto flex items-center gap-4">
                      <span className="hidden items-center gap-1 font-mono text-[11px] text-ink-3 sm:flex" aria-hidden>
                        <kbd className="rounded border border-line px-1.5 py-0.5">Ctrl</kbd>
                        <kbd className="rounded border border-line px-1.5 py-0.5">Enter</kbd>
                      </span>
                      {step < 4 ? (
                        <Button onClick={() => setStep(step + 1)} disabled={step === 1 && recipientsList.length === 0}>
                          Continue <ArrowRight className="h-4 w-4" aria-hidden />
                        </Button>
                      ) : step === 4 ? (
                        <Button onClick={handleGenerate} data-magnetic>
                          <Sparkles className="h-4 w-4" aria-hidden /> Generate Strategy
                        </Button>
                      ) : (
                        <Button onClick={handleActivate} busy={isSaving}>
                          {!isSaving && <Send className="h-4 w-4" aria-hidden />}
                          {isSaving ? "Activating..." : "Save & Deploy Swarm"}
                        </Button>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>
      </div>
    </div>
  );
}
