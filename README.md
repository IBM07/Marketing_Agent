# HyperDrive AI

Describe who you want to reach in one sentence. HyperDrive searches the live web, collects contacts, checks each one against the page it came from, and sends your campaign. Free, open source, MIT licensed.

**[Open the live app](https://hyperdrive-ai.vercel.app)** · [Guide](https://hyperdrive-ai.vercel.app/docs) · [Architecture](docs/ARCHITECTURE.md) · [Changelog](CHANGELOG.md)

![Describing an audience, the search finding and verifying leads, then a draft and a sent campaign](docs/demo.gif)

**[Watch the full walkthrough (80 seconds)](https://hyperdrive-ai.vercel.app/demo.mp4)**. It uses made-up businesses, and waiting time is shortened.

## Use the live app

You bring your own keys, so your usage and your data stay yours. Serper, Groq and Gemini have a free plan.

| Key | What it does | Where to get it |
| --- | --- | --- |
| Serper | Web search. Required to find leads | [serper.dev](https://serper.dev/api-key) |
| Cerebras, Groq or Gemini | AI. One is enough; more means fewer rate limits | [Cerebras](https://cloud.cerebras.ai), [Groq](https://console.groq.com/keys), [Gemini](https://aistudio.google.com/apikey) |
| SMTP or Resend | Sending email. Not needed just to find leads | A Gmail [app password](https://myaccount.google.com/apppasswords), or [Resend](https://resend.com) with your own domain |

1. Sign up and open **Settings**. Paste the keys and save.
2. Open **New Campaign** and describe who you want to reach, for example "independent dental clinics in Austin".
3. Wait a few minutes. You can close the page; the search carries on.
4. Describe your offer, edit the draft, and send.

The live app's sign-in runs in Clerk's development mode, which has room for about 100 users. If it is full, run your own copy.

## Run your own copy

### With Docker (easiest)

You need [Git](https://git-scm.com/downloads), [Docker Desktop](https://www.docker.com/products/docker-desktop/) and a free [Clerk](https://dashboard.clerk.com) application for sign-in.

```bash
git clone https://github.com/IBM07/Marketing_Agent.git
cd Marketing_Agent
cp .env.example .env
```

Open `.env` and fill in the two Clerk keys, `ENCRYPTION_KEY` and `CRON_SECRET`. The file says how to make each one. Then:

```bash
docker compose up --build -d
```

Open <http://localhost:3000>, sign up, and add your keys in Settings.

### Without Docker

You need [Node.js 22.13 or newer](https://nodejs.org), Git, a Clerk application, and a PostgreSQL database. A free one from [Neon](https://neon.tech) works.

```bash
git clone https://github.com/IBM07/Marketing_Agent.git
cd Marketing_Agent
npm install
cp .env.example .env
```

Fill in `.env`, including `DATABASE_URL`. Then create the tables and start the app:

```bash
npx prisma migrate deploy
npm run dev
```

### Update to the latest version

```bash
git pull
```

Then, with Docker, `docker compose up --build -d`. Without it, `npm install`, `npx prisma migrate deploy` and `npm run dev`.

### Put your own copy on Vercel

It runs on the free Hobby plan, which is for non-commercial use.

1. Fork this repository and import it at [vercel.com/new](https://vercel.com/new).
2. Under **Storage**, add a Neon Postgres database. It sets `DATABASE_URL`.
3. Add the other required variables from `.env.example`. Set `NEXT_PUBLIC_APP_URL` to your Vercel address.
4. Create the tables from your computer: put the same `DATABASE_URL` in `.env` and run `npx prisma migrate deploy`.
5. Redeploy.

Do not set shared search, AI or email keys on a public copy, or strangers will spend your credits.

## Settings for your own copy

Every variable is explained in [`.env.example`](.env.example). These are required: `DATABASE_URL` (not with Docker), `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `ENCRYPTION_KEY`, `CRON_SECRET` and `NEXT_PUBLIC_APP_URL`.

A daily job resumes campaigns that hit the daily limit and updates delivery reports. Vercel runs it for you. Elsewhere, run this once a day:

```bash
curl -H "Authorization: Bearer YOUR_CRON_SECRET" http://localhost:3000/api/cron/resume-campaigns
```

Docker publishes the app to your own machine only. If you expose it, put a reverse proxy in front and block `/.well-known/workflow/`, which the app uses to call itself.

## Troubleshooting

| Problem | What to do |
| --- | --- |
| "Add a Serper key ... in Settings" | Add a Serper key and one AI key in Settings |
| "Serper rejected your key" | The key is wrong or its free credits are used up |
| "Your AI provider's rate limit was reached" | Wait, or add a second AI provider |
| Leads found but not verified | The AI quota ran out before checking finished. The leads are still saved |
| Few leads | Some sites need JavaScript or block automated reading. Try a broader description. The Docker version includes a browser for such sites |
| Gmail rejects the login | Use an app password, not your normal password, with port 465 |
| Emails to anyone but you fail with Resend | Verify a domain in Resend and use it in Sender Email |
| `/api/health` says the database has an error | Check `DATABASE_URL`, then run `npx prisma migrate deploy` |

## Development

Next.js 15, React 19, TypeScript, PostgreSQL with Prisma, [Workflow SDK](https://workflow-sdk.dev), Clerk, Tailwind CSS.

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app, background work included |
| `npm test` | Unit tests |
| `npm run lint` | Lint |
| `npm run build` | Production build |
| `npm run test:e2e` | Browser tests; needs a Clerk test account |
| `npx workflow web` | Inspect searches and sends while developing |

See [CONTRIBUTING.md](CONTRIBUTING.md), and [SECURITY.md](SECURITY.md) to report a vulnerability.

## Responsible use

You are responsible for how you use this. Follow each site's terms and `robots.txt`, and follow [CAN-SPAM](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business), [GDPR](https://gdpr.eu/) and your local anti-spam law. Get consent where the law requires it. Every email carries an unsubscribe link, and opt-outs are always respected. See [TERMS.md](TERMS.md).

## Author

Built by **Ibrahim Aejaz**: [X](https://x.com/IBMAZ_10) · [LinkedIn](https://www.linkedin.com/in/mohammedibrahimaejaz/)

MIT licensed. See [LICENSE](LICENSE).
