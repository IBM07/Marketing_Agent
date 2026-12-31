import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "@/components/marketing/SiteNav";
import SiteFooter from "@/components/marketing/SiteFooter";

export const metadata: Metadata = {
  title: "Documentation | HyperDrive AI",
  description: "Use HyperDrive AI with your own keys, or run your own copy. Setup, first campaign and troubleshooting.",
};

const REPO = "https://github.com/IBM07/Marketing_Agent";

const sections = [
  { id: "live", title: "Use it here" },
  { id: "first-campaign", title: "Your first campaign" },
  { id: "verification", title: "What verified means" },
  { id: "docker", title: "Run your own with Docker" },
  { id: "local", title: "Run your own without Docker" },
  { id: "update", title: "Update your copy" },
  { id: "environment", title: "Settings for your copy" },
  { id: "troubleshooting", title: "Troubleshooting" },
  { id: "compliance", title: "Responsible use" },
];

const keys = [
  ["Serper", "Required to find leads", "Web search.", [["Get a key", "https://serper.dev/api-key"]]],
  [
    "Cerebras, Groq or Gemini",
    "One is required",
    "The AI that plans searches, checks leads and writes your email. Adding a second one means fewer rate limits.",
    [["Cerebras", "https://cloud.cerebras.ai"], ["Groq", "https://console.groq.com/keys"], ["Gemini", "https://aistudio.google.com/apikey"]],
  ],
  [
    "SMTP or Resend",
    "Required to send",
    "With Gmail, use smtp.gmail.com, port 465 and an app password. Resend needs a domain you own.",
    [["Gmail app password", "https://myaccount.google.com/apppasswords"], ["Resend", "https://resend.com/api-keys"]],
  ],
] as const;

const env = [
  ["DATABASE_URL", "Required", "PostgreSQL address. Docker Compose sets it for you."],
  ["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY", "Required", "Sign-in. Both are on the API keys page of your Clerk application."],
  ["ENCRYPTION_KEY", "Required", "Protects saved keys and mail passwords."],
  ["CRON_SECRET", "Required", "Protects the daily job."],
  ["NEXT_PUBLIC_APP_URL", "Required", "The address people open. Unsubscribe links use it."],
  ["DAILY_SEARCH_LIMIT", "Optional", "Searches per user in 24 hours. Defaults to 5."],
  ["DAILY_EMAIL_LIMIT", "Optional", "Emails per user per day. Defaults to 1000."],
];

const problems = [
  ["Serper rejected your key", "The key is wrong, or its free credits are used up."],
  ["Your AI provider's rate limit was reached", "Wait a while, or add a second AI provider in Settings."],
  ["Leads were found but are not verified", "The AI quota ran out before checking finished. The leads are saved and can still be used."],
  ["Few leads were found", "Some sites need JavaScript or block automated reading. Try a broader description. The Docker version includes a browser for such sites."],
  ["Gmail rejects the login", "Use an app password, not your normal password, with port 465."],
  ["Resend only delivers to my own address", "Verify a domain in Resend, then use an address on it as Sender Email."],
  ["My own copy shows a database error", "Check DATABASE_URL, then run npx prisma migrate deploy."],
];

function Code({ children }: { children: string }) {
  return (
    <pre data-lenis-prevent tabIndex={0} className="panel my-4 overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-ink">
      <code>{children}</code>
    </pre>
  );
}

function Section({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 border-t border-line py-10 first:border-t-0 first:pt-0">
      <h2 id={`${id}-title`} className="font-display text-2xl font-semibold">{sections.find((s) => s.id === id)!.title}</h2>
      <div className="mt-4 space-y-4 leading-relaxed text-ink-2 [&_strong]:text-ink">{children}</div>
    </section>
  );
}

export default function DocsPage() {
  return (
    <>
      <SiteNav />
      <main id="main" className="mx-auto grid max-w-[1200px] grid-cols-1 gap-10 px-5 pb-24 pt-28 lg:grid-cols-[14rem_minmax(0,1fr)] lg:pt-36">
        <aside>
          <nav aria-label="On this page" className="lg:sticky lg:top-28">
            <p className="label">On this page</p>
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 lg:block lg:space-y-1">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="inline-block py-1 text-sm text-ink-3 transition-colors hover:text-signal">{s.title}</a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <div className="min-w-0 max-w-[72ch]">
          <h1 className="font-display text-h1 font-semibold">Guide</h1>
          <p className="mt-4 text-ink-2">
            Use HyperDrive AI here with your own keys, or run a copy on your computer. It is free, and the code is on{" "}
            <a href={REPO} target="_blank" rel="noopener noreferrer" className="text-signal underline underline-offset-4">GitHub</a>.
          </p>

          <div className="mt-10">
            <Section id="live">
              <p>There is nothing to install. <Link href="/sign-up" className="text-signal underline underline-offset-4">Sign up</Link>, open Settings, and add these keys. Serper, Groq and Gemini have a free plan, so start with those.</p>
              <dl className="panel divide-y divide-line">
                {keys.map(([name, need, use, links]) => (
                  <div key={name} className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] sm:gap-5">
                    <dt className="font-semibold text-ink">
                      {name}
                      <span className="label mt-1 block">{need}</span>
                    </dt>
                    <dd className="text-sm">
                      {use}
                      <span className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                        {links.map(([label, url]) => (
                          <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="text-signal underline underline-offset-4">{label}</a>
                        ))}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
              <p>Keys are stored encrypted, used only for your own runs, and can be removed at any time. This site has room for about 100 users. If sign-up is full, run your own copy.</p>
            </Section>

            <Section id="first-campaign">
              <ol className="list-decimal space-y-2 pl-5">
                <li><strong>Describe your audience.</strong> Open New Campaign and write one sentence, such as &quot;independent dental clinics in Austin&quot;. You can also upload a CSV or Excel file of addresses.</li>
                <li><strong>Let it run.</strong> A search takes a few minutes. You can close the page and come back.</li>
                <li><strong>Draft.</strong> Name the campaign, describe your offer, then edit the subject and body.</li>
                <li><strong>Send.</strong> Emails go out in the background, each with its own unsubscribe link. Anything over the daily limit is sent on the following days.</li>
              </ol>
              <p>Every contact found by a search is included when you send, verified or not. Check the Leads screen first if you want to review them.</p>
            </Section>

            <Section id="verification">
              <p>Three AI agents read each lead against the page it came from. <strong>Criteria</strong> and <strong>Quality</strong> decide whether it passes. <strong>Intent</strong> only adds to the score.</p>
              <p>The quote that supports a lead must appear word for word on the page, or the answer counts as no. If no AI provider is available, the lead stays unverified.</p>
            </Section>

            <Section id="docker">
              <p>Install <a href="https://git-scm.com/downloads" className="text-signal underline underline-offset-4">Git</a> and <a href="https://www.docker.com/products/docker-desktop/" className="text-signal underline underline-offset-4">Docker Desktop</a>, and create a free <a href="https://dashboard.clerk.com" className="text-signal underline underline-offset-4">Clerk</a> application for sign-in. Then download the project:</p>
              <Code>{`git clone ${REPO}.git
cd Marketing_Agent
cp .env.example .env`}</Code>
              <p>Open <code className="font-mono text-sm">.env</code> in a text editor. Fill in the two Clerk keys, <code className="font-mono text-sm">ENCRYPTION_KEY</code> and <code className="font-mono text-sm">CRON_SECRET</code>. Then start everything:</p>
              <Code>{`docker compose up --build -d`}</Code>
              <p>Open <strong>http://localhost:3000</strong>, sign up, and add your keys in Settings.</p>
            </Section>

            <Section id="local">
              <p>Install Git and <a href="https://nodejs.org" className="text-signal underline underline-offset-4">Node.js</a> 22.13 or newer. You also need a Clerk application and a PostgreSQL database; <a href="https://neon.tech" className="text-signal underline underline-offset-4">Neon</a> has a free one.</p>
              <Code>{`git clone ${REPO}.git
cd Marketing_Agent
npm install
cp .env.example .env`}</Code>
              <p>Fill in <code className="font-mono text-sm">.env</code>, including <code className="font-mono text-sm">DATABASE_URL</code>. Then create the tables and start the app:</p>
              <Code>{`npx prisma migrate deploy
npm run dev`}</Code>
            </Section>

            <Section id="update">
              <p>Download the latest version from the project folder:</p>
              <Code>{`git pull`}</Code>
              <p>Then restart. With Docker:</p>
              <Code>{`docker compose up --build -d`}</Code>
              <p>Without Docker:</p>
              <Code>{`npm install
npx prisma migrate deploy
npm run dev`}</Code>
            </Section>

            <Section id="environment">
              <dl className="panel divide-y divide-line">
                {env.map(([name, need, use]) => (
                  <div key={name} className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] sm:gap-5">
                    <dt className="break-words font-mono text-xs leading-relaxed text-ink">
                      {name}
                      <span className="label mt-1 block">{need}</span>
                    </dt>
                    <dd className="text-sm">{use}</dd>
                  </div>
                ))}
              </dl>
              <p>Make <code className="font-mono text-sm">ENCRYPTION_KEY</code> and <code className="font-mono text-sm">CRON_SECRET</code> by running this twice:</p>
              <Code>{`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`}</Code>
              <p>Without Node.js, <code className="font-mono text-sm">openssl rand -hex 32</code> does the same. The <a href={`${REPO}#readme`} target="_blank" rel="noopener noreferrer" className="text-signal underline underline-offset-4">README</a> covers the rest, including putting your own copy on Vercel.</p>
            </Section>

            <Section id="troubleshooting">
              <dl className="divide-y divide-line">
                {problems.map(([q, a]) => (
                  <div key={q} className="py-3 first:pt-0">
                    <dt className="font-semibold text-ink">{q}</dt>
                    <dd className="mt-1">{a}</dd>
                  </div>
                ))}
              </dl>
            </Section>

            <Section id="compliance">
              <p>You are responsible for how you use HyperDrive AI. Follow each site&apos;s terms and robots.txt when collecting data, and follow CAN-SPAM, GDPR and local anti-spam law when you email. Get consent where the law requires it and honour every opt-out.</p>
            </Section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
