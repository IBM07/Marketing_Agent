"use client";

import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, Download, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState, PageHeader, SkeletonRows } from "@/components/ui/Layout";
import { Overlay } from "@/components/ui/Overlay";
import { toast } from "@/components/ui/Toast";
import { toCsv } from "@/lib/csv";

type Lead = {
  id: string;
  email: string;
  companyName: string;
  prospectName: string;
  phone: string | null;
  role: string;
  scrapedFromUrl: string;
  isEnriched: boolean;
  createdAt: string;
  _count?: { emailLogs: number };
};
type Pagination = { page: number; limit: number; total: number; totalPages: number };

const PAGE_SIZE = 25;
const empty = { email: "", companyName: "", prospectName: "", role: "", phone: "" };
const inputs = [
  { id: "email", label: "Email", type: "email" },
  { id: "companyName", label: "Company", type: "text" },
  { id: "prospectName", label: "Contact name", type: "text" },
  { id: "role", label: "Role", type: "text" },
  { id: "phone", label: "Phone", type: "tel" },
] as const;

async function fetchLeads(page: number, limit: number, search: string): Promise<{ data: Lead[]; pagination: Pagination }> {
  const res = await fetch(`/api/leads?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}`);
  if (!res.ok) throw new Error("Failed to load leads");
  return res.json();
}

function Verified({ ok }: { ok: boolean }) {
  return (
    <span className={`label inline-flex items-center gap-2 whitespace-nowrap ${ok ? "!text-signal" : ""}`}>
      <span className={`h-1.5 w-1.5 ${ok ? "bg-signal" : "border border-ink-3"}`} aria-hidden />
      {ok ? "Verified" : "Not verified"}
    </span>
  );
}

function Source({ url }: { url: string }) {
  if (!/^https?:\/\//i.test(url)) return <span className="text-ink-3">Added by hand</span>;
  let host = url;
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {}
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-ink-2 hover:text-signal">
      {host} <ArrowUpRight className="h-3 w-3" aria-hidden />
    </a>
  );
}

function Leads() {
  const openAdd = useSearchParams().get("add") === "1";
  const [leads, setLeads] = useState<Lead[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState<Lead | "new" | null>(null);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Lead | null>(null);
  const [exporting, setExporting] = useState(false);

  const reload = () => setVersion((v) => v + 1);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    let stale = false;
    setFailed(false);
    fetchLeads(page, PAGE_SIZE, search)
      .then((res) => {
        if (stale) return;
        // The last row of a page was deleted: step back instead of showing an empty page.
        if (res.data.length === 0 && page > 1) return setPage(page - 1);
        setLeads(res.data);
        setPagination(res.pagination);
      })
      .catch(() => !stale && setFailed(true))
      .finally(() => !stale && setLoading(false));
    return () => {
      stale = true;
    };
  }, [page, search, version]);

  const startAdd = useCallback(() => {
    setForm(empty);
    setEditing("new");
  }, []);

  useEffect(() => {
    if (openAdd) startAdd();
  }, [openAdd, startAdd]);

  const startEdit = (lead: Lead) => {
    setForm({ email: lead.email, companyName: lead.companyName, prospectName: lead.prospectName, role: lead.role, phone: lead.phone ?? "" });
    setEditing(lead);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const isNew = editing === "new";
    if (isNew && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return toast("Enter a valid email address.");

    const text = (v: string) => v.trim() || undefined;
    const body = isNew
      ? { email: form.email.trim(), companyName: text(form.companyName), prospectName: text(form.prospectName), role: text(form.role), phone: text(form.phone) }
      : { companyName: form.companyName.trim(), prospectName: form.prospectName.trim(), role: form.role.trim(), phone: form.phone.trim() || null };

    setSaving(true);
    try {
      const res = await fetch(isNew ? "/api/leads" : `/api/leads?id=${editing.id}`, {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error();
      toast("Lead saved", "success");
      setEditing(null);
      reload();
    } catch {
      toast("Could not save the lead. Check the fields and try again.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/leads?id=${deleting.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast("Lead deleted", "success");
      setDeleting(null);
      reload();
    } catch {
      toast("Could not delete the lead.");
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const all: Lead[] = [];
      for (let p = 1, pages = 1; p <= pages; p++) {
        const res = await fetchLeads(p, 500, search);
        all.push(...res.data);
        pages = res.pagination.totalPages;
      }
      const csv = toCsv(
        ["Email", "Company", "Contact", "Role", "Phone", "Source", "Verified", "Added"],
        all.map((l) => [l.email, l.companyName, l.prospectName, l.role, l.phone, l.scrapedFromUrl, l.isEnriched ? "yes" : "no", l.createdAt])
      );
      const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "hyperdrive-leads.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast("Export failed. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const actions = (lead: Lead) => (
    <span className="flex justify-end gap-1">
      <button onClick={() => startEdit(lead)} aria-label={`Edit ${lead.email}`} className="rounded-md p-2 text-ink-3 hover:bg-surface-3 hover:text-ink">
        <Pencil className="h-4 w-4" />
      </button>
      <button onClick={() => setDeleting(lead)} aria-label={`Delete ${lead.email}`} className="rounded-md p-2 text-ink-3 hover:bg-danger/10 hover:text-danger">
        <Trash2 className="h-4 w-4" />
      </button>
    </span>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Leads" lead="Everyone your runs have found, plus anyone you added. Verified means the lead passed the agent check against its source page.">
        <Button variant="outline" onClick={exportCsv} busy={exporting} disabled={!pagination?.total}>
          {!exporting && <Download className="h-4 w-4" aria-hidden />} Export CSV
        </Button>
        <Button onClick={startAdd}>
          <Plus className="h-4 w-4" aria-hidden /> Add lead
        </Button>
      </PageHeader>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search email, company or name" aria-label="Search leads" className="field !pl-9" />
        </div>
        {pagination && <p className="label tabular">{pagination.total} {pagination.total === 1 ? "lead" : "leads"}</p>}
      </div>

      <div className="panel overflow-hidden">
        {loading ? (
          <SkeletonRows rows={8} label="Loading leads" />
        ) : failed ? (
          <EmptyState title="Leads could not be loaded.">
            <Button variant="outline" size="sm" onClick={reload}>Try again</Button>
          </EmptyState>
        ) : leads.length === 0 ? (
          <EmptyState title={search ? `No leads match "${search}".` : "No leads yet. Run a search from a new campaign, or add one by hand."} />
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="ledger">
                <thead>
                  <tr>
                    <th>Contact</th>
                    <th>Company</th>
                    <th>Source</th>
                    <th>Check</th>
                    <th>Added</th>
                    <th><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((l) => (
                    <tr key={l.id}>
                      <td className="max-w-[18rem]">
                        <p className="truncate font-mono text-xs" title={l.email}>{l.email}</p>
                        <p className="truncate text-xs text-ink-3">{[!["Prospect", "Unknown"].includes(l.prospectName) && l.prospectName, l.role !== "Unknown" && l.role, l.phone].filter(Boolean).join(", ")}</p>
                      </td>
                      <td className="max-w-[14rem] truncate">{l.companyName}</td>
                      <td className="whitespace-nowrap text-xs"><Source url={l.scrapedFromUrl} /></td>
                      <td><Verified ok={l.isEnriched} /></td>
                      <td className="tabular whitespace-nowrap font-mono text-xs text-ink-3">{new Date(l.createdAt).toLocaleDateString()}</td>
                      <td>{actions(l)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-line lg:hidden">
              {leads.map((l) => (
                <li key={l.id} className="px-4 py-4">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{l.companyName}</p>
                      <p className="truncate font-mono text-xs text-ink-2">{l.email}</p>
                    </div>
                    {actions(l)}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <Verified ok={l.isEnriched} />
                    <Source url={l.scrapedFromUrl} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {pagination && pagination.totalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
          <Button variant="outline" size="sm" onClick={() => setPage(page - 1)} disabled={page <= 1}>Previous</Button>
          <p className="tabular font-mono text-xs text-ink-3">Page {page} of {pagination.totalPages}</p>
          <Button variant="outline" size="sm" onClick={() => setPage(page + 1)} disabled={page >= pagination.totalPages}>Next</Button>
        </nav>
      )}

      <Overlay open={editing !== null} onClose={() => setEditing(null)} label={editing === "new" ? "Add lead" : "Edit lead"} side="right">
        <form onSubmit={save} noValidate className="flex min-h-full flex-col">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <h2 className="font-display text-xl font-semibold">{editing === "new" ? "Add lead" : "Edit lead"}</h2>
            <button type="button" onClick={() => setEditing(null)} aria-label="Close" className="-mr-2 p-2 text-ink-3 hover:text-ink">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex-1 space-y-4 p-6">
            {inputs.map((f) => (
              <div key={f.id}>
                <label htmlFor={`lead-${f.id}`} className="mb-2 block text-sm font-medium">{f.label}</label>
                <input
                  id={`lead-${f.id}`}
                  type={f.type}
                  value={form[f.id]}
                  onChange={(e) => setForm({ ...form, [f.id]: e.target.value })}
                  readOnly={f.id === "email" && editing !== "new"}
                  data-autofocus={f.id === (editing === "new" ? "email" : "companyName") ? true : undefined}
                  className="field read-only:text-ink-3"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" busy={saving}>Save lead</Button>
          </div>
        </form>
      </Overlay>

      <Overlay open={deleting !== null} onClose={() => setDeleting(null)} label="Delete lead">
        <div className="p-6">
          <h2 className="font-display text-xl font-semibold">Delete this lead?</h2>
          <p className="mt-2 break-words text-sm text-ink-2">
            <span className="font-mono text-ink">{deleting?.email}</span> will be removed from your leads. Emails already sent stay in campaign history.
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleting(null)} data-autofocus>Cancel</Button>
            <Button variant="danger" onClick={remove} busy={saving}>Delete</Button>
          </div>
        </div>
      </Overlay>
    </div>
  );
}

export default function LeadsPage() {
  return (
    <Suspense fallback={<SkeletonRows rows={8} label="Loading leads" />}>
      <Leads />
    </Suspense>
  );
}
