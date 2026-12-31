"use client";

import { useRef, useState, useEffect, type ReactNode } from "react";
import { motion, useInView } from "framer-motion";
import { Check } from "lucide-react";

const ease = [0.16, 1, 0.3, 1] as const;

function Row({ i, children }: { i: number; children: ReactNode }) {
  return (
    <motion.li initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.12 + i * 0.09, duration: 0.5, ease }} className="flex min-w-0 items-center gap-3 border-b border-line/60 py-3 last:border-0">
      {children}
    </motion.li>
  );
}

function PlanView() {
  const queries = ["independent dental clinic Austin contact", "family dentist Austin TX \"new patients\"", "Austin dental practice about our team", "cosmetic dentistry studio Austin email", "pediatric dentist Austin office"];
  return (
    <>
      <p className="rounded-md border border-line-strong bg-canvas px-4 py-3 text-sm">“Independent dental clinics in Austin”</p>
      <p className="label mt-6">Planned searches</p>
      <ul className="mt-2 font-mono text-xs text-ink-2">
        {queries.map((q, i) => (
          <Row key={q} i={i}><span className="text-ink-3">{String(i + 1).padStart(2, "0")}</span><span className="truncate">{q}</span></Row>
        ))}
      </ul>
    </>
  );
}

function CrawlView() {
  const urls: [string, boolean][] = [["brightsmile.example.com/contact", true], ["directory.example.com/top-10-dentists", false], ["oakdental.example.com/about", true], ["jobs.example.com/dental-assistant", false], ["lakeviewdds.example.com/team", true]];
  return (
    <>
      <p className="label">Filtering and reading pages</p>
      <ul className="mt-2 font-mono text-xs">
        {urls.map(([url, keep], i) => (
          <Row key={url} i={i}>
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${keep ? "bg-signal" : "bg-line-strong"}`} />
            <span className={`truncate ${keep ? "text-ink-2" : "text-ink-3 line-through"}`}>{url}</span>
            <span className="label ml-auto shrink-0">{keep ? "read" : "blocked"}</span>
          </Row>
        ))}
      </ul>
    </>
  );
}

function ExtractView() {
  const rows = [["hello@brightsmile.example.com", "regex"], ["frontdesk@oakdental.example.com", "regex"], ["office@lakeviewdds.example.com", "model"]];
  return (
    <>
      <p className="label">Contacts found</p>
      <ul className="mt-2 font-mono text-xs text-ink-2">
        {rows.map(([email, how], i) => (
          <Row key={email} i={i}>
            <span className="truncate">{email}</span>
            <span className={`label ml-auto shrink-0 ${how === "regex" ? "!text-signal" : ""}`}>{how === "regex" ? "regex · 0 tokens" : "language model"}</span>
          </Row>
        ))}
      </ul>
      <p className="label mt-6">Model fallback order</p>
      <p className="mt-2 font-mono text-xs text-ink-2">Cerebras → Groq → Gemini</p>
    </>
  );
}

function VerifyView() {
  return (
    <>
      <p className="label">Source · brightsmile.example.com</p>
      <p className="mt-3 rounded-md border border-line bg-canvas p-4 text-sm leading-7 text-ink-3">
        Bright Smile is{" "}
        <motion.mark initial={{ backgroundSize: "0% 100%" }} animate={{ backgroundSize: "100% 100%" }} transition={{ delay: 0.4, duration: 0.9, ease }} className="bg-transparent bg-[linear-gradient(oklch(var(--signal)/0.24),oklch(var(--signal)/0.24))] bg-no-repeat text-ink [box-decoration-break:clone]">
          an independent, family-run dental clinic in East Austin
        </motion.mark>
        . We are welcoming new patients. Write to hello@brightsmile.example.com.
      </p>
      <ul className="mt-4 text-sm">
        {[["Criteria", "quote found on the page", "gate"], ["Quality", "no red flags", "gate"], ["Intent", "accepting new patients", "bonus"]].map(([agent, finding, kind], i) => (
          <Row key={agent} i={i + 5}>
            <Check className="h-4 w-4 shrink-0 text-signal" aria-hidden />
            <span className="w-16 shrink-0 font-medium">{agent}</span>
            <span className="truncate text-ink-3">{finding}</span>
            <span className="label ml-auto shrink-0">{kind}</span>
          </Row>
        ))}
      </ul>
    </>
  );
}

const chapters = [
  { name: "Plan", title: "A sentence becomes a search plan", body: "Describe the audience the way you would to a colleague. HyperDrive turns it into several targeted searches and a written definition of who qualifies. Nonsense prompts are rejected before they cost you search quota.", View: PlanView },
  { name: "Crawl", title: "It reads the web as it is today", body: "No stale contact database. Results are filtered for aggregators, job boards and social sites, deduplicated by domain, then each page is stripped to the parts that carry contact details.", View: CrawlView },
  { name: "Extract", title: "Models only when they are needed", body: "Pattern matching resolves most pages without spending a token. When it finds nothing, a model cascade takes over and rotates keys when one is rate limited. Each address gets a domain mail check.", View: ExtractView },
  { name: "Verify", title: "No quote, no verdict", body: "Agents have to cite the page word for word. A quote that is not in the source is thrown out. A lead is marked verified only if it matches your criteria and shows no red flags.", View: VerifyView },
];

function Chapter({ index, onActive }: { index: number; onActive: (i: number) => void }) {
  const ref = useRef<HTMLLIElement>(null);
  const inView = useInView(ref, { margin: "-48% 0px -48% 0px" });
  const { name, title, body, View } = chapters[index];

  useEffect(() => {
    if (inView) onActive(index);
  }, [inView, index, onActive]);

  return (
    <li ref={ref} className="flex flex-col justify-center py-14 lg:min-h-[72vh] lg:py-0">
      <p className="label"><span className="text-signal">{String(index + 1).padStart(2, "0")}</span> · {name}</p>
      <h3 className="mt-4 max-w-[16ch] font-display text-h2 font-semibold">{title}</h3>
      <p className="mt-5 max-w-[48ch] leading-7 text-ink-2">{body}</p>
      <div className="panel mt-8 p-5 lg:hidden">
        <View />
        <p className="label mt-4">Sample data</p>
      </div>
    </li>
  );
}

export default function Story() {
  const [active, setActive] = useState(0);
  const { View, name } = chapters[active];

  return (
    <section id="how" aria-labelledby="how-title" className="mx-auto max-w-[1360px] scroll-mt-16 px-5 py-24 sm:px-10">
      <h2 id="how-title" className="max-w-[18ch] font-display text-h1 font-semibold">From one sentence to a lead you can defend</h2>
      <div className="mt-8 grid grid-cols-1 gap-16 lg:grid-cols-[5fr_7fr]">
        <ol>
          {chapters.map((c, i) => <Chapter key={c.name} index={i} onActive={setActive} />)}
        </ol>
        <div className="hidden lg:block">
          <div className="sticky top-24 flex h-[calc(100vh-8rem)] max-h-[680px] items-center">
            <div className="panel spot w-full p-8">
              <div className="mb-6 flex gap-1.5" aria-hidden>
                {chapters.map((c, i) => (
                  <span key={c.name} className="h-px flex-1 bg-line">
                    <span className={`block h-px origin-left bg-signal transition-transform duration-500 ease-out ${i <= active ? "scale-x-100" : "scale-x-0"}`} />
                  </span>
                ))}
              </div>
              <div key={name} className="min-h-[360px]">
                <View />
              </div>
              <p className="label mt-6">Sample data, for illustration</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
