"use client";

import dynamic from "next/dynamic";
import { ArrowDown, ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import SiteNav from "@/components/marketing/SiteNav";
import SiteFooter from "@/components/marketing/SiteFooter";
import Story from "@/components/marketing/Story";

const SignalField = dynamic(() => import("@/components/canvas/SignalField"), { ssr: false });

const sending = [
  ["Your own mail", "Send through your SMTP server or a Resend key. Stored credentials are encrypted with AES-256-GCM."],
  ["Drafts you edit", "AI writes the subject and body from your offer. Nothing goes out until you have read it."],
  ["Limits respected", "A daily cap holds back the overflow and resumes it when quota returns."],
  ["Opt-outs honoured", "Unsubscribed addresses are stored per workspace and filtered before every send."],
];

const stack = ["Cerebras", "Groq", "Gemini", "Serper", "PostgreSQL", "Vercel Workflow"];

/** A YouTube embed address, or a link to an .mp4 file. The section stays hidden until it is set. */
const demoVideo = process.env.NEXT_PUBLIC_DEMO_VIDEO_URL;

export default function Home() {
  return (
    <>
      <SiteNav />
      <main className="overflow-x-clip">
        <section className="relative flex min-h-[100svh] flex-col justify-end border-b border-line">
          <SignalField />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_55%_at_18%_70%,oklch(var(--canvas)/0.88),transparent)]" />
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-canvas via-canvas/70 to-transparent" />
          <div className="relative mx-auto w-full max-w-[1360px] px-5 pb-10 pt-28 sm:px-10">
            <figure className="rise panel spot mb-12 ml-auto hidden w-[22rem] !bg-surface-1/80 backdrop-blur-md [@media(min-width:1024px)_and_(min-height:760px)]:block" style={{ animationDelay: "900ms" }}>
              <figcaption className="flex items-center justify-between border-b border-line px-4 py-2.5">
                <span className="label">Sample lead</span>
                <span className="label flex items-center gap-1.5 !text-signal"><span className="h-1.5 w-1.5 bg-signal" />Verified</span>
              </figcaption>
              <div className="px-4 py-4">
                <p className="font-mono text-sm">hello@brightsmile.example.com</p>
                <p className="mt-3 border-l border-signal pl-3 text-sm leading-6 text-ink-2">“an independent, family-run dental clinic in East Austin”</p>
                <p className="label mt-3 !tracking-[0.08em]">Quoted from brightsmile.example.com</p>
              </div>
            </figure>
            <h1 className="font-display text-display font-semibold">
              <span className="line-reveal"><span>One sentence in.</span></span>
              <span className="line-reveal"><span style={{ animationDelay: "120ms" }}>Verified leads <em className="not-italic text-signal">out.</em></span></span>
            </h1>
            <div className="rise mt-10 flex flex-col gap-8 border-t border-line pt-7 md:flex-row md:items-center md:justify-between" style={{ animationDelay: "450ms" }}>
              <p className="max-w-[52ch] text-base leading-7 text-ink-2 sm:text-lg">
                Describe who you want to reach. HyperDrive searches the live web, pulls out contacts, checks each one against the page it came from, and runs your outreach.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <ButtonLink href="/dashboard" size="lg" data-magnetic>
                  Start a run <ArrowRight className="h-4 w-4" aria-hidden />
                </ButtonLink>
                <ButtonLink href="/#how" variant="outline" size="lg">
                  See how it works <ArrowDown className="h-4 w-4" aria-hidden />
                </ButtonLink>
              </div>
            </div>
            <ul className="rise mt-10 flex flex-wrap gap-x-8 gap-y-2" style={{ animationDelay: "700ms" }} aria-label="Built with">
              <li className="label !text-ink-2">Built with</li>
              {stack.map((s) => <li key={s} className="label">{s}</li>)}
            </ul>
          </div>
        </section>

        {demoVideo && (
          <section aria-labelledby="demo-title" className="border-b border-line">
            <div className="mx-auto max-w-[1100px] px-5 py-24 sm:px-10">
              <h2 id="demo-title" className="font-display text-h2 font-semibold">See a run, start to finish</h2>
              <div className="panel mt-10 aspect-video overflow-hidden">
                {/\.(mp4|webm)$/i.test(demoVideo) ? (
                  <video src={demoVideo} controls preload="metadata" className="h-full w-full" />
                ) : (
                  <iframe src={demoVideo} title="HyperDrive AI demo" loading="lazy" allow="fullscreen; picture-in-picture" className="h-full w-full" />
                )}
              </div>
            </div>
          </section>
        )}

        <Story />

        <section aria-labelledby="send-title" className="border-t border-line bg-surface-1">
          <div className="mx-auto grid max-w-[1360px] grid-cols-1 gap-12 px-5 py-28 sm:px-10 lg:grid-cols-[4fr_8fr]">
            <div>
              <h2 id="send-title" className="font-display text-h2 font-semibold">Then send, on your terms</h2>
              <p className="mt-5 max-w-[40ch] leading-7 text-ink-2">Free and open source. Use it here with your own keys, or run it on your own machine.</p>
              <ButtonLink href="/docs" variant="outline" className="mt-7">Read the guide</ButtonLink>
            </div>
            <dl className="border-t border-line">
              {sending.map(([term, detail]) => (
                <div key={term} className="group grid gap-2 border-b border-line py-7 sm:grid-cols-[15rem_1fr] sm:gap-8">
                  <dt className="font-display text-2xl font-semibold transition-colors group-hover:text-signal">{term}</dt>
                  <dd className="max-w-[52ch] leading-7 text-ink-2">{detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
