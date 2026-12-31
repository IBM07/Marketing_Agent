"use client";

import { useEffect } from "react";

/**
 * One delegated pointer listener drives the cursor-lit borders (.spot) and the
 * magnetic buttons ([data-magnetic]) without re-rendering React.
 */
export default function PointerFx() {
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let magnet: HTMLElement | null = null;

    const move = (e: PointerEvent) => {
      const target = e.target as Element | null;
      const spot = target?.closest<HTMLElement>(".spot");
      if (spot) {
        const r = spot.getBoundingClientRect();
        spot.style.setProperty("--mx", `${e.clientX - r.left}px`);
        spot.style.setProperty("--my", `${e.clientY - r.top}px`);
      }
      const next = still ? null : (target?.closest<HTMLElement>("[data-magnetic]") ?? null);
      if (magnet && magnet !== next) magnet.style.translate = "";
      magnet = next;
      if (magnet) {
        const r = magnet.getBoundingClientRect();
        magnet.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.12}px ${(e.clientY - r.top - r.height / 2) * 0.22}px`;
      }
    };

    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  return null;
}
