"use client";

import { useEffect, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Search } from "lucide-react";
import { Overlay } from "@/components/ui/Overlay";

const commands = [
  { name: "Overview", href: "/dashboard", words: "home dashboard" },
  { name: "Campaigns", href: "/dashboard/campaigns", words: "sends list" },
  { name: "New campaign", href: "/dashboard/campaigns/new", words: "start run deploy find leads" },
  { name: "Leads", href: "/dashboard/leads", words: "contacts export csv" },
  { name: "Add a lead", href: "/dashboard/leads?add=1", words: "new contact" },
  { name: "Analytics", href: "/dashboard/analytics", words: "opens clicks volume" },
  { name: "Settings", href: "/dashboard/settings", words: "smtp quota providers" },
  { name: "Documentation", href: "/docs", words: "help setup guide" },
  { name: "Home page", href: "/", words: "landing" },
];

/** Ctrl/Cmd+K. `open` is controlled by the shell so a header button can show it too. */
export function CommandPalette({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);

  const q = query.trim().toLowerCase();
  const results = commands.filter((c) => `${c.name} ${c.words}`.toLowerCase().includes(q));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setIndex(0);
    }
  }, [open]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length) setIndex((index + (e.key === "ArrowDown" ? 1 : results.length - 1)) % results.length);
    } else if (e.key === "Enter" && results[index]) {
      e.preventDefault();
      // The campaign wizard listens for Enter on window.
      e.stopPropagation();
      go(results[index].href);
    }
  };

  return (
    <Overlay open={open} onClose={() => setOpen(false)} label="Command palette">
      <div className="flex shrink-0 items-center gap-3 border-b border-line px-4">
        <Search className="h-4 w-4 text-ink-3" aria-hidden />
        <input
          data-autofocus
          role="combobox"
          aria-expanded="true"
          aria-controls="command-list"
          aria-activedescendant={results[index] ? `command-${index}` : undefined}
          aria-label="Search commands"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Where to?"
          className="h-14 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-3"
        />
        <kbd className="rounded border border-line px-1.5 py-0.5 font-mono text-[11px] text-ink-3">Esc</kbd>
      </div>
      <ul id="command-list" role="listbox" aria-label="Commands" className="p-2">
        {results.map((c, i) => (
          <li key={c.href} id={`command-${i}`} role="option" aria-selected={i === index}>
            <button
              tabIndex={-1}
              onMouseMove={() => setIndex(i)}
              onClick={() => go(c.href)}
              className={`flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-sm ${i === index ? "bg-surface-3 text-ink" : "text-ink-2"}`}
            >
              {c.name}
              {i === index && <CornerDownLeft className="h-3.5 w-3.5 text-signal" aria-hidden />}
            </button>
          </li>
        ))}
        {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-3">Nothing matches.</li>}
      </ul>
    </Overlay>
  );
}
