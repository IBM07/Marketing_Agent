"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Wordmark } from "@/components/ui/Brand";
import { ButtonLink } from "@/components/ui/Button";

export default function SiteNav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 border-b transition-colors duration-300 ${scrolled ? "border-line bg-canvas/80 backdrop-blur-md" : "border-transparent"}`}>
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between px-5 sm:px-10">
        <Link href="/" aria-label="HyperDrive home"><Wordmark /></Link>
        <nav aria-label="Site" className="flex items-center gap-1 sm:gap-2">
          <ButtonLink href="/#how" variant="ghost" size="sm" className="!hidden sm:!inline-flex">How it works</ButtonLink>
          <ButtonLink href="/docs" variant="ghost" size="sm">Docs</ButtonLink>
          <ButtonLink href="/dashboard" variant="outline" size="sm">Sign in</ButtonLink>
        </nav>
      </div>
    </header>
  );
}
