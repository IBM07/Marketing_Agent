import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";

const columns = [
  { title: "Product", links: [["Dashboard", "/dashboard"], ["Documentation", "/docs"]] },
  { title: "Legal", links: [["Privacy", "/privacy"], ["Terms", "/terms"]] },
  { title: "Elsewhere", links: [["Source on GitHub", "https://github.com/IBM07/Marketing_Agent"], ["Twitter (X)", "https://x.com/IBMAZ_10"], ["LinkedIn", "https://www.linkedin.com/in/mohammedibrahimaejaz/"]] },
];

export default function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-line">
      <div className="mx-auto max-w-[1360px] px-5 pt-20 sm:px-10">
        <div className="flex flex-col gap-12 lg:flex-row lg:justify-between">
          <div>
            <p className="max-w-xl font-display text-h2 font-semibold">Who do you want to reach?</p>
            <ButtonLink href="/dashboard" size="lg" className="mt-7" data-magnetic>Start a run</ButtonLink>
          </div>
          <div className="grid grid-cols-2 gap-x-14 gap-y-10 sm:grid-cols-3">
            {columns.map((col) => (
              <div key={col.title}>
                <p className="label">{col.title}</p>
                <ul className="mt-4 space-y-2.5 text-sm">
                  {col.links.map(([name, href]) => {
                    const external = href.startsWith("http");
                    return (
                      <li key={href}>
                        <Link href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="inline-flex items-center gap-1 text-ink-2 transition-colors hover:text-signal">
                          {name}
                          {external && <ArrowUpRight className="h-3 w-3" aria-hidden />}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-20 flex justify-between border-t border-line py-5">
          <p className="label">© {new Date().getFullYear()} HyperDrive AI</p>
          <p className="label">MIT licensed</p>
        </div>
        <p aria-hidden className="select-none pb-[4vw] text-center font-display text-[17.5vw] font-bold leading-[0.8] tracking-[-0.06em] text-surface-3 min-[1360px]:text-[15.2rem]">
          HyperDrive
        </p>
      </div>
    </footer>
  );
}
