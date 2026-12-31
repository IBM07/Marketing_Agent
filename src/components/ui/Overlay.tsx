"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';
const sheet = [0.32, 0.72, 0, 1] as const;

const placements = {
  left: { wrap: "justify-start", panel: "h-full w-72 border-r", from: { x: "-100%" } },
  right: { wrap: "justify-end", panel: "h-full w-full max-w-md border-l", from: { x: "100%" } },
  center: { wrap: "items-start justify-center p-4 pt-[12vh]", panel: "w-full max-w-lg rounded-lg border max-h-[76vh]", from: { opacity: 0, y: 12 } },
};

/** Drawer and dialog: backdrop, Escape to close, focus trap, focus restore. */
export function Overlay({ open, onClose, label, side = "center", children }: {
  open: boolean;
  onClose: () => void;
  label: string;
  side?: keyof typeof placements;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const p = placements[side];

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const frame = requestAnimationFrame(() => {
      const el = ref.current;
      (el?.querySelector<HTMLElement>("[data-autofocus]") ?? el?.querySelector<HTMLElement>(FOCUSABLE))?.focus();
    });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close.current();
      if (e.key !== "Tab" || !ref.current) return;
      const nodes = ref.current.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (!nodes.length) return;
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus();
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div className={`fixed inset-0 z-[80] !m-0 flex ${p.wrap}`}>
          <motion.div className="absolute inset-0 bg-canvas/80 backdrop-blur-sm" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            data-lenis-prevent
            className={`relative flex flex-col overflow-y-auto border-line-strong bg-surface-1 ${p.panel}`}
            initial={p.from}
            animate={{ x: 0, y: 0, opacity: 1 }}
            exit={p.from}
            transition={{ duration: 0.36, ease: sheet }}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
