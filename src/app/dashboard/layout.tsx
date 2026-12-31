"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Megaphone, BarChart3, Settings, Menu, X, Plus, Users, Search } from "lucide-react";
import { UserButton } from "@clerk/nextjs";
import { motion } from "framer-motion";
import { Wordmark } from "@/components/ui/Brand";
import { ButtonLink } from "@/components/ui/Button";
import { Overlay } from "@/components/ui/Overlay";
import { CommandPalette } from "@/components/dashboard/CommandPalette";

const navigation = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Campaigns", href: "/dashboard/campaigns", icon: Megaphone },
  { name: "Leads", href: "/dashboard/leads", icon: Users },
  { name: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
];

/** "/dashboard" is the parent of every route, so it only matches itself. */
function isActive(pathname: string, href: string) {
  return pathname === href || (href !== "/dashboard" && pathname.startsWith(href + "/"));
}

function Nav({ pathname, id, onNavigate }: { pathname: string; id: string; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex-1 space-y-1 px-3 py-5">
      {navigation.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${active ? "text-ink" : "text-ink-3 hover:text-ink"}`}
          >
            {active && (
              <motion.span layoutId={id} className="absolute inset-0 rounded-md border border-line bg-surface-2" transition={{ type: "spring", stiffness: 480, damping: 40 }}>
                <span className="absolute inset-y-2.5 -left-px w-0.5 bg-signal" />
              </motion.span>
            )}
            <item.icon className={`relative h-4 w-4 ${active ? "text-signal" : ""}`} aria-hidden />
            <span className="relative">{item.name}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const current = navigation.find((n) => isActive(pathname, n.href));

  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <div className="flex min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[95] focus:rounded-md focus:bg-signal focus:px-4 focus:py-2 focus:text-signal-ink">
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-surface-1 md:flex">
        <Link href="/" className="flex h-16 items-center border-b border-line px-5">
          <Wordmark />
        </Link>
        <Nav pathname={pathname} id="rail-active" />
        <div className="border-t border-line p-3">
          <ButtonLink href="/docs" variant="ghost" size="sm" className="w-full !justify-start">
            Documentation
          </ButtonLink>
        </div>
      </aside>

      <Overlay open={menuOpen} onClose={() => setMenuOpen(false)} label="Menu" side="left">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
          <Wordmark />
          <button onClick={() => setMenuOpen(false)} aria-label="Close menu" className="-mr-2 p-2 text-ink-3 hover:text-ink">
            <X className="h-5 w-5" />
          </button>
        </div>
        <Nav pathname={pathname} id="drawer-active" onNavigate={() => setMenuOpen(false)} />
      </Overlay>

      <CommandPalette open={paletteOpen} setOpen={setPaletteOpen} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur-md sm:px-8">
          <button className="-ml-2 p-2 text-ink-2 hover:text-ink md:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <p className="label truncate">{current?.name ?? "Workspace"}</p>
          <div className="ml-auto flex items-center gap-3">
            <button
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette"
              aria-keyshortcuts="Control+K Meta+K"
              className="flex h-8 items-center gap-2 rounded-md px-2 text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
            >
              <Search className="h-4 w-4" aria-hidden />
              <kbd className="hidden rounded border border-line px-1.5 py-0.5 font-mono text-[11px] sm:inline">Ctrl K</kbd>
            </button>
            {pathname !== "/dashboard/campaigns/new" && (
              <ButtonLink href="/dashboard/campaigns/new" variant="outline" size="sm" aria-label="Start a run">
                <Plus className="h-3.5 w-3.5" aria-hidden /> <span className="hidden sm:inline">Start a run</span>
              </ButtonLink>
            )}
            <UserButton />
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-8 sm:px-8 lg:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
