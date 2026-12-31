"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

type Item = { id: number; text: string; kind: "error" | "success" };
const EVENT = "hd:toast";

export function toast(text: string, kind: Item["kind"] = "error") {
  window.dispatchEvent(new CustomEvent<Item>(EVENT, { detail: { id: Date.now() + Math.random(), text, kind } }));
}

export function Toaster() {
  const [items, setItems] = useState<Item[]>([]);
  const drop = (id: number) => setItems((all) => all.filter((t) => t.id !== id));

  useEffect(() => {
    const add = (e: Event) => {
      const item = (e as CustomEvent<Item>).detail;
      setItems((all) => [...all.slice(-2), item]);
      // Errors stay until dismissed.
      if (item.kind === "success") setTimeout(() => drop(item.id), 4000);
    };
    window.addEventListener(EVENT, add);
    return () => window.removeEventListener(EVENT, add);
  }, []);

  return (
    <div aria-live="polite" className="fixed bottom-4 right-4 z-[90] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
      {items.map((t) => (
        <div key={t.id} role={t.kind === "error" ? "alert" : "status"} className="rise flex items-start gap-3 rounded-lg border border-line-strong bg-surface-2 p-4 text-sm shadow-[0_24px_48px_-24px_black]">
          {t.kind === "error" ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-signal" />}
          <p className="min-w-0 flex-1 break-words">{t.text}</p>
          <button onClick={() => drop(t.id)} aria-label="Dismiss notification" className="text-ink-3 hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
