# FINORA

FINORA is a personal finance dashboard built with Next.js, TypeScript, and Supabase. The interface defaults to Uzbek and also supports English and Russian. It includes a double-entry financial ledger, accounts, categories, recurring transactions, budgets, savings goals, exchange rates, notifications, analytics, and CSV/PDF exports.

## Requirements

- Node.js 22.12 or newer
- npm
- Docker Desktop for the local Supabase stack

## Run locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the local values printed by `npx supabase start`.
3. Start the local Supabase services with `npx supabase start`.
4. Apply migrations and seed the local database with `npx supabase db reset`.
5. Start Next.js with `npm run dev` and open `http://localhost:3000`.

Supabase Studio is disabled in `supabase/config.toml`; use the Supabase CLI to manage the local stack. Local email confirmation and recovery messages are captured by Mailpit at `http://localhost:54324`; they are not delivered to Gmail or other inboxes. Open Mailpit to retrieve the verification link during local signup tests. Do not commit `.env.local` or use local Supabase credentials in a hosted environment.

## Environment variables

| Variable                               | Required             | Purpose                                                       |
| -------------------------------------- | -------------------- | ------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Yes                  | Supabase project URL                                          |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes                  | Browser-safe Supabase publishable/anon key                    |
| `NEXT_PUBLIC_SITE_URL`                 | Hosted               | Canonical application origin; use HTTPS                       |
| `SUPABASE_SECRET_KEY`                  | Server features      | Server-only key for account deletion and scheduled automation |
| `CRON_SECRET`                          | Scheduled automation | Random secret with at least 32 characters                     |
| `ENABLE_GOOGLE_OAUTH`                  | Optional             | Set to `true` after configuring Google in Supabase Auth       |

Never expose `SUPABASE_SECRET_KEY` or `CRON_SECRET` to browser code. Configure the production site URL and redirect URLs in Supabase Auth to match the deployed HTTPS domain. Configure an SMTP provider before using email confirmation or password recovery outside local development.

## Database changes

SQL migrations live in `supabase/migrations`. Local development uses `npx supabase db reset`, which recreates the local database, applies all migrations, and loads `supabase/seed.sql`. To link a hosted project and apply migrations, review the target project and pending migration list first, then run `npx supabase link --project-ref <project-ref>` and `npx supabase db push`. These commands change the selected hosted database; do not run them against production without an approved release plan and backup.

## Checks

Run the validation commands from the project root:

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run test:integration
npx playwright install chromium
npm run test:e2e
npm run build
```

The integration suite uses PGlite to apply and exercise the SQL migrations. Browser end-to-end tests require the local Supabase stack. Set `FINORA_E2E_BROWSER_CHANNEL=chrome` only if you prefer an installed Chrome browser; otherwise Playwright uses its bundled Chromium.

## Deploy to Vercel

1. Create and configure a Supabase project, review the SQL migrations, then apply them with the Supabase CLI.
2. Set the environment variables above in Vercel for the intended environments. Use the Supabase publishable key in the public variable and keep the secret key server-only. Generate `CRON_SECRET` with a cryptographically secure random generator.
3. Set `NEXT_PUBLIC_SITE_URL` to the canonical HTTPS origin, and configure Supabase Auth site and redirect URLs for that same origin.
4. The included `vercel.json` schedules `/api/cron/finance` daily at 03:00 UTC. Set `CRON_SECRET` in Vercel; Vercel sends it as a bearer token and the endpoint returns `401` without a match or `503` when scheduled processing is not configured.
5. Configure production SMTP and, if needed, Google OAuth credentials and redirect URLs. Verify signup, recovery, deletion, exports, cron processing, and database access in a staging deployment before launch.
6. Replace or supplement the generic privacy policy and terms with the operator's legal name, contact details, jurisdiction, retention periods, and privacy request process. These details depend on the organization operating the deployment and are intentionally not invented in this repository.

Build locally with `npm run build`; run with `npm run start`. No deployment is performed by these commands.

### Verification email troubleshooting

The registration page can resend a confirmation message. For local development, open Mailpit at `http://localhost:54324`; local Supabase deliberately captures messages instead of sending them. A hosted Supabase project also restricts its built-in sender to authorized team email addresses and a low sending rate. For real users, configure a custom SMTP provider in Supabase Authentication settings, set a verified sender address, and publish the provider's SPF/DKIM DNS records. Then check Supabase Auth logs and the recipient's Spam folder if delivery still fails. Keep email confirmations enabled.

## Security and data handling

Supabase row-level policies scope financial records to their owner. Financial transactions are stored in the database ledger, and server-side privileged operations are isolated from client bundles. Treat descriptions, tags, and notes as private financial data; do not enter bank passwords or full payment card numbers. Review backups, access policies, retention, and incident response for the Supabase and hosting projects you operate.
