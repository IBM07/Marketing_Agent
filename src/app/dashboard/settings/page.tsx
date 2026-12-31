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
  resendApiKey: string | null;
  serperApiKey: string | null;
  cerebrasApiKey: string | null;
  groqApiKey: string | null;
  geminiApiKey: string | null;
  ready: Ready;
  quota: { used: number; limit: number; remaining: number };
};

type Ready = Record<"serper" | "cerebras" | "groq" | "gemini" | "email", boolean>;

/** What the server sends in place of a saved secret. Sending it back leaves the secret as it is. */
const MASK = "••••••••";

const keyFields = [
  { id: "serperApiKey", ready: "serper", name: "Serper", use: "Web search. Required to find leads.", url: "https://serper.dev/api-key" },
  { id: "cerebrasApiKey", ready: "cerebras", name: "Cerebras", use: "AI, used first. Fast, but may ask for payment.", url: "https://cloud.cerebras.ai" },
  { id: "groqApiKey", ready: "groq", name: "Groq", use: "AI, used second. Free; the easiest to start with.", url: "https://console.groq.com/keys" },
  { id: "geminiApiKey", ready: "gemini", name: "Gemini", use: "AI, used last. Free.", url: "https://aistudio.google.com/apikey" },
] as const;

const fields = [
  { id: "smtpHost", label: "SMTP Host", type: "text", placeholder: "smtp.gmail.com", autoComplete: "off" },
  { id: "smtpPort", label: "SMTP Port", type: "number", placeholder: "587", autoComplete: "off" },
  { id: "smtpUser", label: "Username", type: "text", placeholder: "user@gmail.com", autoComplete: "off" },
  { id: "smtpPassword", label: "Password", type: "password", placeholder: "App password or SMTP password", autoComplete: "new-password" },
  { id: "resendApiKey", label: "Resend key (instead of SMTP)", type: "password", placeholder: "re_...", autoComplete: "new-password" },
  { id: "senderName", label: "Sender Name", type: "text", placeholder: "My Company", autoComplete: "off" },
  { id: "senderEmail", label: "Sender Email", type: "email", placeholder: "noreply@company.com", autoComplete: "off" },
] as const;

export default function SettingsPage() {
  const [ready, setReady] = useState<Ready | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<"keys" | "mail" | null>(null);
  const [saveMessage, setSaveMessage] = useState<{ section: "keys" | "mail"; type: "success" | "error"; text: string } | null>(null);

  const [form, setForm] = useState({
    smtpHost: "",
    smtpPort: "",
    smtpUser: "",
    smtpPassword: "",
    senderEmail: "",
    senderName: "",
    resendApiKey: "",
    serperApiKey: "",
    cerebrasApiKey: "",
    groqApiKey: "",
    geminiApiKey: "",
  });

  const [quota, setQuota] = useState({ used: 0, limit: 100, remaining: 100 });

  const load = async () => {
    const res = await fetch("/api/settings");
    if (!res.ok) throw new Error("Settings could not be loaded");
    const data: SettingsData = await res.json();
    setForm({
      smtpHost: data.smtpHost || "",
      smtpPort: data.smtpPort?.toString() || "",
      smtpUser: data.smtpUser || "",
      smtpPassword: data.smtpPassword || "",
      senderEmail: data.senderEmail || "",
      senderName: data.senderName || "",
      resendApiKey: data.resendApiKey || "",
      serperApiKey: data.serperApiKey || "",
      cerebrasApiKey: data.cerebrasApiKey || "",
      groqApiKey: data.groqApiKey || "",
      geminiApiKey: data.geminiApiKey || "",
    });
    setReady(data.ready);
    setQuota(data.quota);
  };

  useEffect(() => {
    load()
      .catch(() => setSaveMessage({ section: "keys", type: "error", text: "Could not load your settings. Reload before saving." }))
      .finally(() => setLoading(false));
  }, []);

  const save = async (section: "keys" | "mail", payload: Record<string, string | number | null>) => {
    setSaving(section);
    setSaveMessage(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setSaveMessage({ section, type: "error", text: data.error || "Failed to save settings." });
        return;
      }
      await load();
      setSaveMessage({ section, type: "success", text: "Saved." });
    } catch {
      setSaveMessage({ section, type: "error", text: "Network error. Please try again." });
    } finally {
      setSaving(null);
    }
  };

  const saveKeys = (e: React.FormEvent) => {
    e.preventDefault();
    save("keys", Object.fromEntries(keyFields.map((k) => [k.id, form[k.id]])));
  };

  const saveMail = (e: React.FormEvent) => {
    e.preventDefault();
    save("mail", {
      smtpHost: form.smtpHost || null,
      smtpPort: form.smtpPort ? parseInt(form.smtpPort) : null,
      smtpUser: form.smtpUser || null,
      smtpPassword: form.smtpPassword,
      resendApiKey: form.resendApiKey,
      senderEmail: form.senderEmail || null,
      senderName: form.senderName || null,
    });
  };

  // A saved secret shows as dots. Clearing the box and saving removes it.
  const secretProps = (id: keyof typeof form) => ({
    onFocus: (e: React.FocusEvent<HTMLInputElement>) => form[id] === MASK && e.target.select(),
  });

  const message = (section: "keys" | "mail") =>
    saveMessage?.section === section && (
      <p role={saveMessage.type === "error" ? "alert" : "status"} className={`mr-auto text-sm ${saveMessage.type === "success" ? "text-signal" : "text-danger"}`}>
        {saveMessage.text}
      </p>
    );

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
      <PageHeader title="Settings" lead="Your keys, how your email is sent, and how much you have sent today." />

      <form onSubmit={saveKeys} noValidate className={section}>
        <div>
          <h2 className="font-display text-xl font-semibold">Search and AI keys</h2>
          <p className="mt-2 text-sm text-ink-3">You need the Serper key and at least one AI key. Serper, Groq and Gemini have a free plan. Keys are stored encrypted, used only for your own runs and never sent back to the browser.</p>
        </div>
        <div className="panel p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {keyFields.map((k) => (
              <div key={k.id}>
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <label htmlFor={k.id} className="flex items-center gap-2 text-sm font-medium">
                    <span className={`h-1.5 w-1.5 ${ready?.[k.ready] ? "bg-signal" : "bg-line-strong"}`} aria-hidden />
                    {k.name}
                  </label>
                  <a href={k.url} target="_blank" rel="noopener noreferrer" className="text-xs text-signal underline underline-offset-4">Get a key</a>
                </div>
                <input
                  id={k.id}
                  name={k.id}
                  type="password"
                  value={form[k.id]}
                  onChange={(e) => setForm({ ...form, [k.id]: e.target.value })}
                  placeholder={ready?.[k.ready] ? "Set on this server" : "Paste your key"}
                  autoComplete="new-password"
                  aria-describedby={`${k.id}-use`}
                  className="field"
                  {...secretProps(k.id)}
                />
                <p id={`${k.id}-use`} className="mt-1.5 text-xs text-ink-3">{k.use}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-end gap-4">
            {message("keys")}
            <Button type="submit" busy={saving === "keys"} disabled={saving !== null}>{saving === "keys" ? "Saving..." : "Save keys"}</Button>
          </div>
        </div>
      </form>

      <form onSubmit={saveMail} noValidate className={section}>
        <div>
          <h2 className="font-display text-xl font-semibold">Email</h2>
          <p className="mt-2 text-sm text-ink-3">Send through your own mail server, or with a Resend key and a domain you verified there. If both are set, Resend is used. For Gmail, use smtp.gmail.com, port 465 and an <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer" className="text-signal underline underline-offset-4">app password</a>.</p>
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
                  {...secretProps(f.id)}
                />
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-end gap-4">
            {message("mail")}
            <Button type="submit" busy={saving === "mail"} disabled={saving !== null}>{saving === "mail" ? "Saving..." : "Save email settings"}</Button>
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
    </div>
  );
}
