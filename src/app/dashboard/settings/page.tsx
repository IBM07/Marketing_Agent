"use client";

import { useState, useEffect } from "react";
import { PageHeader, SkeletonRows } from "@/components/ui/Layout";
import { Button } from "@/components/ui/Button";

type SettingsData = {
  smtpHost: string | null;
  smtpPort: number | null;
  smtpUser: string | null;
  smtpPassword: string | null;
  senderEmail: string | null;
  senderName: string | null;
  quota: { used: number; limit: number; remaining: number };
};

type ProviderState = "configured" | "not_configured";
type Providers = Record<"cerebras" | "groq" | "gemini", ProviderState>;

const providers = [
  { id: "cerebras", name: "Cerebras", env: "CEREBRAS_API_KEY" },
  { id: "groq", name: "Groq", env: "GROQ_API_KEY" },
  { id: "gemini", name: "Gemini", env: "GEMINI_API_KEY" },
] as const;

const fields = [
  { id: "smtpHost", label: "SMTP Host", type: "text", placeholder: "smtp.gmail.com", autoComplete: "off" },
  { id: "smtpPort", label: "SMTP Port", type: "number", placeholder: "587", autoComplete: "off" },
  { id: "smtpUser", label: "Username", type: "text", placeholder: "user@gmail.com", autoComplete: "off" },
  { id: "smtpPassword", label: "Password", type: "password", placeholder: "App password or SMTP password", autoComplete: "new-password" },
  { id: "senderName", label: "Sender Name", type: "text", placeholder: "My Company", autoComplete: "off" },
  { id: "senderEmail", label: "Sender Email", type: "email", placeholder: "noreply@company.com", autoComplete: "off" },
] as const;

export default function SettingsPage() {
  const [llm, setLlm] = useState<Providers | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [form, setForm] = useState({
    smtpHost: "",
    smtpPort: "",
    smtpUser: "",
    smtpPassword: "",
    senderEmail: "",
    senderName: "",
  });

  const [quota, setQuota] = useState({ used: 0, limit: 100, remaining: 100 });

  useEffect(() => {
    // The health report is read on 503 too: it still says which keys are set.
    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => setLlm(data.llmProviders ?? null))
      .catch(() => setLlm(null));

    const fetchSettings = async () => {
      try {
        const res = await fetch("/api/settings");
        if (!res.ok) {
          setSaveMessage({ type: "error", text: "Could not load your settings. Reload before saving." });
          return;
        }
        const data: SettingsData = await res.json();
        setForm({
          smtpHost: data.smtpHost || "",
          smtpPort: data.smtpPort?.toString() || "",
          smtpUser: data.smtpUser || "",
          smtpPassword: data.smtpPassword || "",
          senderEmail: data.senderEmail || "",
          senderName: data.senderName || "",
        });
        setQuota(data.quota);
      } catch {
        setSaveMessage({ type: "error", text: "Could not load your settings. Reload before saving." });
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);

    try {
      const payload: Record<string, string | number | null> = {
        smtpHost: form.smtpHost || null,
        smtpPort: form.smtpPort ? parseInt(form.smtpPort) : null,
        smtpUser: form.smtpUser || null,
        smtpPassword: form.smtpPassword,
        senderEmail: form.senderEmail || null,
        senderName: form.senderName || null,
      };

      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setSaveMessage({ type: "success", text: "Settings saved successfully!" });
        // Refresh quota after save
        const refreshRes = await fetch("/api/settings");
        if (refreshRes.ok) {
          const data: SettingsData = await refreshRes.json();
          setQuota(data.quota);
        }
      } else {
        const errData = await res.json();
        setSaveMessage({ type: "error", text: errData.error || "Failed to save settings." });
      }
    } catch {
      setSaveMessage({ type: "error", text: "Network error. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  const used = quota.limit > 0 ? Math.min(quota.used / quota.limit, 1) : 0;
  const gauge = used >= 0.9 ? "bg-danger" : used >= 0.7 ? "bg-warn" : "bg-signal";

  if (loading) {
    return (
      <div className="panel">
        <SkeletonRows rows={6} label="Loading settings" />
      </div>
    );
  }

  const section = "grid grid-cols-1 gap-5 border-b border-line py-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10";

  return (
    <div className="mx-auto max-w-5xl pb-12">
      <PageHeader title="Settings" lead="How your email is sent, how much you have sent today, and which AI providers this server can use." />

      <form onSubmit={handleSave} noValidate className={section}>
        <div>
          <h2 className="font-display text-xl font-semibold">SMTP credentials</h2>
          <p className="mt-2 text-sm text-ink-3">Send through your own mail server. The password is stored encrypted and never sent back to the browser.</p>
        </div>
        <div className="panel p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {fields.map((f) => (
              <div key={f.id}>
                <label htmlFor={f.id} className="mb-2 block text-sm font-medium">{f.label}</label>
                <input
                  id={f.id}
                  name={f.id}
                  type={f.type}
                  value={form[f.id]}
                  onChange={(e) => setForm({ ...form, [f.id]: e.target.value })}
                  placeholder={f.placeholder}
                  autoComplete={f.autoComplete}
                  className="field"
                />
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-end gap-4">
            {saveMessage && (
              <p role={saveMessage.type === "error" ? "alert" : "status"} className={`mr-auto text-sm ${saveMessage.type === "success" ? "text-signal" : "text-danger"}`}>
                {saveMessage.text}
              </p>
            )}
            <Button type="submit" busy={saving}>{saving ? "Saving..." : "Save Settings"}</Button>
          </div>
        </div>
      </form>

      <section className={section}>
        <div>
          <h2 className="font-display text-xl font-semibold">Daily usage</h2>
          <p className="mt-2 text-sm text-ink-3">The quota resets at midnight UTC.</p>
        </div>
        <div className="panel p-5 sm:p-6">
          <p className="flex flex-wrap items-baseline justify-between gap-2">
            <span>
              <strong className="tabular font-display text-4xl font-semibold">{quota.used}</strong>
              <span className="tabular ml-2 text-sm text-ink-3">of {quota.limit} emails sent today</span>
            </span>
            <span className={`tabular text-sm font-semibold ${quota.remaining === 0 ? "text-danger" : "text-signal"}`}>{quota.remaining} remaining</span>
          </p>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-3" role="meter" aria-label="Emails sent today" aria-valuenow={quota.used} aria-valuemin={0} aria-valuemax={quota.limit}>
            <div className={`h-full w-full origin-left rounded-full transition-transform duration-700 ease-out ${gauge}`} style={{ transform: `scaleX(${used})` }} />
          </div>
          {quota.remaining === 0 && <p className="mt-3 text-sm text-danger">Daily limit reached. Sending resumes after midnight UTC.</p>}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 py-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10">
        <div>
          <h2 className="font-display text-xl font-semibold">AI providers</h2>
          <p className="mt-2 text-sm text-ink-3">Keys are read from the server environment, so they are changed there, not here.</p>
        </div>
        <ul className="panel divide-y divide-line">
          {providers.map((p) => {
            const ok = llm?.[p.id] === "configured";
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4">
                <span className={`h-1.5 w-1.5 ${ok ? "bg-signal" : "bg-line-strong"}`} aria-hidden />
                <span className="text-sm font-semibold">{p.name}</span>
                <code className="font-mono text-xs text-ink-3">{p.env}</code>
                <span className={`label ml-auto ${ok ? "!text-signal" : ""}`}>{!llm ? "Unknown" : ok ? "Configured" : "Not set"}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
