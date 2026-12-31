# Architecture

HyperDrive AI is one Next.js app and one PostgreSQL database. Long work runs as [workflows](https://workflow-sdk.dev): a series of short steps whose progress is saved, so no step has to outlive a serverless function and nothing depends on an open browser.

```mermaid
flowchart LR
    B[Browser] -- start / poll --> A[API routes]
    A -- start --> W[Workflows]
    W --> P[(PostgreSQL)]
    A --> P
    W --> S[Serper]
    W --> L[Cerebras, Groq, Gemini]
    W --> M[SMTP or Resend]
```

Where workflows run depends on the host. Vercel provides its own backend. `npm run dev` keeps runs in local files. Docker uses `@workflow/world-postgres`, whose worker is started by `src/instrumentation.ts`.

## Lead search

`src/workflows/lead-search.ts`, started by `POST /api/agent`.

| Step | What it does | Code |
| --- | --- | --- |
| Plan and search | Rejects nonsense prompts, plans up to 7 searches, runs them, keeps the best page per domain, up to 200 | `lib/pipeline/discovery.ts` |
| Read pages | 20 at a time: fetch, follow the contact page if there is no address, extract by pattern, ask AI only to read written-out addresses, check the mail domain, save | `lib/pipeline/extraction.ts` |
| Validate | 4 pages at a time: Criteria and Quality agents decide, Intent only adds to the score | `lib/pipeline/validation.ts` |

- Progress is written as totals, never as increments, so a repeated step cannot count twice.
- On an AI rate limit the step waits a minute and tries again, up to 5 times. After that the search ends with its leads saved but unverified.
- A lead passes only if the quote supporting it appears on the page.
- `lib/pipeline/jobs.ts` allows one running search per workspace and a daily number of searches.

## Sending

`src/workflows/send-campaign.ts`, started by `POST /api/campaigns/send` and by the daily job.

The API writes one `EmailLog` per recipient: `PENDING`, or `QUOTA_EXCEEDED` past the daily limit. The workflow sends pending ones in batches (`lib/mail/campaign.ts`). An email is claimed before it is sent, so a crash can lose a report but never sends twice. Opt-outs are checked when queueing and again just before sending.

`GET /api/cron/resume-campaigns` runs daily. It queues what the limit held back, and asks Resend for delivery reports (`lib/mail/status.ts`). SMTP offers no such reports.

## Keys and access

- Each user's keys and mail passwords are encrypted with AES-256-GCM (`lib/security.ts`). The browser receives only a mask.
- `resolveKeys` and `resolveMail` prefer the user's own key and fall back to server variables, which only private installs should set.
- Steps receive IDs and decrypt keys themselves, so no key is stored in workflow data.
- Clerk protects every route not listed as public in `src/middleware.ts`. Data is always looked up through the caller's workspace.

## AI providers

`lib/ai/client.ts` tries Cerebras, then Groq, then Gemini, with up to 3 keys each. It reports why all of them failed (`rate_limit`, `auth`, `no_keys`, `other`), which decides whether a step waits, stops or skips. Models can be changed with `CEREBRAS_MODEL`, `GROQ_MODEL` and `GEMINI_MODEL`.
