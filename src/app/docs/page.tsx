import type { Metadata } from "next";
import SiteNav from "@/components/marketing/SiteNav";
import SiteFooter from "@/components/marketing/SiteFooter";

export const metadata: Metadata = {
  title: "Documentation | HyperDrive AI",
  description: "Install HyperDrive AI, configure it, run your first search and send your first campaign.",
};

const REPO = "https://github.com/IBM07/Marketing_Agent";

const sections = [
  { id: "requirements", title: "Requirements" },
  { id: "docker", title: "Run with Docker" },
  { id: "local", title: "Run locally" },
  { id: "environment", title: "Environment" },
  { id: "first-campaign", title: "Your first campaign" },
  { id: "verification", title: "What verified means" },
  { id: "webhooks", title: "Webhooks and cron" },
  { id: "troubleshooting", title: "Troubleshooting" },
  { id: "compliance", title: "Responsible use" },
];

const env = [
  ["DATABASE_URL", "Required", "PostgreSQL connection string. Set for you by Docker Compose."],
  ["REDIS_URL", "Required", "Queue broker for the search pipeline. Set for you by Docker Compose."],
  ["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY", "Required", "Sign-in, from the Clerk dashboard."],
  ["SERPER_API_KEY", "Required", "Web search, from serper.dev."],
  ["GROQ_API_KEY", "Required", "Primary language model key. Add more with GROQ_API_KEYS, comma separated."],
  ["ENCRYPTION_KEY", "Required", "64 hex characters. Encrypts stored mail passwords and keys."],
  ["CRON_SECRET", "Required", "Protects the /api/cron endpoints."],
  ["NEXT_PUBLIC_APP_URL", "Required", "The address people use to reach your install."],
  ["CEREBRAS_API_KEY, GEMINI_API_KEY", "Optional", "Extra model providers for rotation and fallback."],
  ["RESEND_API_KEY, RESEND_FROM_EMAIL", "Optional", "Platform sender. Users can set SMTP in Settings instead."],
  ["BROWSERLESS_URL", "Optional", "Headless Chromium for pages that render with JavaScript."],
  ["DAILY_EMAIL_LIMIT", "Optional", "Emails per day across campaigns. Defaults to 1000."],
];

const problems = [
  ["Jobs are queued but no leads appear", "The worker is not running. Start it with npm run worker:dev, or docker compose up worker."],
  ["Queue connection errors", "Redis is down or REDIS_URL is missing."],
  ["Database errors on startup", "The database is unreachable or the schema is not applied. Run npx prisma db push, then npx prisma generate."],
  ["Sign-in lands on an error page", "Add your address to the allowed origins in Clerk and make NEXT_PUBLIC_APP_URL match it."],
  ["Searches fail at once with a circuit breaker error", "Serper.dev failed three times in a row. The circuit resets within 5 minutes. Check your key."],
  ["Health check shows a database error", "PostgreSQL may still be starting. Wait a minute and retry."],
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
          <h1 className="font-display text-h1 font-semibold">Documentation</h1>
          <p className="mt-4 text-ink-2">
            HyperDrive AI is self-hosted and MIT licensed. This page covers installing it and running your first campaign. The full reference is in the{" "}
            <a href={`${REPO}#readme`} target="_blank" rel="noopener noreferrer" className="text-signal underline underline-offset-4">README</a>.
          </p>

          <div className="mt-10">
            <Section id="requirements">
              <ul className="list-disc space-y-1 pl-5">
                <li>Node.js 20 or newer, or Docker with Docker Compose</li>
                <li>A Clerk account, a Serper.dev key and a Groq key</li>
                <li>Optional: Cerebras, Gemini and Resend keys</li>
              </ul>
            </Section>

            <Section id="docker">
              <p>One command starts PostgreSQL, Redis, the migration job, the web app, the worker and Browserless.</p>
              <Code>{`git clone ${REPO}.git
cd Marketing_Agent
cp .env.example .env    # fill in the keys
docker compose up --build -d`}</Code>
              <p>Use <strong>--build</strong> after any change to <code className="font-mono text-sm">.env</code>: the public Clerk key is built into the browser bundle.</p>
              <p>Then check <code className="font-mono text-sm">http://localhost:3000/api/health</code>.</p>
            </Section>

            <Section id="local">
              <Code>{`npm install
cp .env.example .env.local
docker run -p 6379:6379 redis:alpine   # separate terminal
npx prisma generate
npx prisma db push
npm run dev
npm run worker:dev                     # separate terminal`}</Code>
              <p><strong>The worker must run alongside the web app.</strong> Without it, searches are queued and never executed.</p>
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
              <p>Generate the two secrets with:</p>
              <Code>{`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`}</Code>
            </Section>

            <Section id="first-campaign">
              <ol className="list-decimal space-y-2 pl-5">
                <li><strong>Settings.</strong> Add your SMTP details and sender address, unless the server has a Resend key.</li>
                <li><strong>New campaign.</strong> Describe who you want to reach in one sentence, or upload a CSV or Excel file of addresses.</li>
                <li><strong>Watch the run.</strong> Pages are found, read and turned into leads. Verification continues in the background.</li>
                <li><strong>Draft.</strong> Name the campaign, describe the audience and offer, then edit the generated subject and body.</li>
                <li><strong>Send.</strong> If the daily limit is reached the campaign is marked partial and resumes through the cron job.</li>
              </ol>
              <p>Every recipient found by a run is included when you send, verified or not. Check the Leads screen if you want to review them first.</p>
            </Section>

            <Section id="verification">
              <p>Three agents read each lead against the text of the page it came from. <strong>Criteria</strong> and <strong>Quality</strong> decide whether it passes. <strong>Intent</strong> only adds to the score.</p>
              <p>Every quote an agent cites must appear word for word in the source, or the answer counts as no. If the Quality agent cannot run, Criteria decides alone. If no model is reachable, the lead is left unverified rather than rejected.</p>
            </Section>

            <Section id="webhooks">
              <p>Local and Docker installs need no webhooks: users are created on first sign-in and delivery status is polled every 5 minutes. Public installs can add <code className="font-mono text-sm">/api/webhook/clerk</code> and <code className="font-mono text-sm">/api/webhooks/resend</code>.</p>
              <p>Run this once a day to resume campaigns paused by the daily limit:</p>
              <Code>{`curl -H "Authorization: Bearer <YOUR_CRON_SECRET>" \\
  http://localhost:3000/api/cron/resume-campaigns`}</Code>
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
              <p>You are responsible for how you use your install. Follow each site&apos;s terms and robots.txt when collecting data, and follow CAN-SPAM, GDPR and local anti-spam law when you email. Get consent where the law requires it and honour every opt-out.</p>
            </Section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
