import Link from "next/link";
import { Wordmark } from "@/components/ui/Brand";

/** Hex copies of the Deep Field tokens: Clerk derives shades from these, so it cannot read our CSS variables. */
export const clerkAppearance = {
  variables: {
    colorPrimary: "#3df2b0",
    colorPrimaryForeground: "#04170f",
    colorTextOnPrimaryBackground: "#04170f",
    colorBackground: "#0a0e15",
    colorForeground: "#eef2f6",
    colorText: "#eef2f6",
    colorMutedForeground: "#a9b2bf",
    colorTextSecondary: "#a9b2bf",
    colorInput: "#04070d",
    colorInputBackground: "#04070d",
    colorInputForeground: "#eef2f6",
    colorInputText: "#eef2f6",
    colorNeutral: "#eef2f6",
    colorDanger: "#ff6b6b",
    borderRadius: "0.5rem",
    fontFamily: "var(--font-body)",
  },
};

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-line bg-surface-1 p-12 lg:flex">
        <div
          aria-hidden
          className="absolute inset-0 opacity-60 [background-image:radial-gradient(oklch(var(--line-strong))_1px,transparent_1.5px)] [background-size:28px_28px] [mask-image:radial-gradient(ellipse_at_70%_40%,#000,transparent_70%)]"
        />
        <Link href="/" className="relative w-fit"><Wordmark /></Link>
        <p className="relative max-w-[14ch] font-display text-h1 font-semibold">
          Verified leads from the <span className="text-signal">live web.</span>
        </p>
        <p className="relative text-sm text-ink-3">Self-hosted and open source.</p>
      </aside>
      <main className="flex flex-col items-center justify-center gap-8 px-4 py-12">
        <Link href="/" className="lg:hidden"><Wordmark /></Link>
        {children}
      </main>
    </div>
  );
}
