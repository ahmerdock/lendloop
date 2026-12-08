# LendLoop

**Borrow what you need. Lend what you don't.**

A neighbourhood tool library. Members list tools, request to borrow them for dates, owners
approve or decline, and loans are marked returned. n8n handles notifications and daily
overdue reminders, with HMAC-signed traffic in both directions.

Stack: Next.js 16 (App Router) · TypeScript · Clerk (auth) · Convex (database and backend
logic) · n8n 3.5 (self-hosted in Docker).

---

## Contents

1. [What it does](#what-it-does)
2. [Architecture](#architecture)
3. [Local setup](#local-setup)
4. [Trying the flows](#trying-the-flows)
5. [Environment variables](#environment-variables)
6. [Roles and access control](#roles-and-access-control)
7. [Security decisions](#security-decisions)
8. [Data minimisation](#data-minimisation)
9. [Reliability: retries, idempotency, visibility](#reliability-retries-idempotency-visibility)
10. [Project layout](#project-layout)
11. [What I would change for production](#what-i-would-change-for-production)

---

## What it does

**Public page (`/`)**: name, tagline, a read-only list of tools (name and category only, no
owner details) straight from Convex, and a "Sign in to lend or borrow" button (Clerk).

**Signed-in dashboard (`/dashboard`)**

| View                | What you can do                                                                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browse tools        | All tools with live availability (Available / On loan until X / Overdue), filter by category, request one for a date range                                                      |
| My listings         | List, edit and delete your own tools; see pending request counts                                                                                                                |
| My requests         | Track your requests; cancel while pending                                                                                                                                       |
| Incoming requests   | Approve or decline requests for your tools; mark loans returned                                                                                                                 |
| Admin (admins only) | Remove any listing, view all loans, mark lenders as **Trusted Lender**, see automation health (failed notifications with a Retry button, n8n workflow errors, recent reminders) |

Every loan card shows its **recent automation activity**, for example
"Owner notified of request · 3 minutes ago" or "Overdue reminder sent · 2 days ago".

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js app<br/>React + Convex client]
  end
  Clerk[(Clerk)]
  subgraph Convex
    Q[Queries / mutations<br/>RBAC checks]
    DB[(Tables: users, tools, loans,<br/>webhookDeliveries, reminders,<br/>automationErrors)]
    OUT[deliver action<br/>outbox + retries]
    HTTP[HTTP endpoints<br/>/automation/*]
  end
  subgraph n8n [n8n in Docker]
    W1[Loan event notifications]
    W2[Daily overdue reminders]
    W3[Error handler]
  end

  UI -- sign in --> Clerk
  UI -- JWT from Clerk --> Q
  Q <--> DB
  Q -- "same transaction:<br/>insert outbox row + schedule" --> OUT
  OUT -- "signed POST (HMAC)" --> W1
  W2 -- "signed GET overdue loans" --> HTTP
  W2 -- "signed POST reminder status" --> HTTP
  W1 -. on failure .-> W3
  W2 -. on failure .-> W3
  W3 -- "signed POST error report" --> HTTP
  HTTP <--> DB
```

**Why this shape**

- **Convex is the single source of truth and the security boundary.** All reads and writes
  go through Convex functions that check identity and role. The Next.js app holds no
  secrets beyond Clerk's keys and never talks to n8n.
- **Auth:** Clerk issues a JWT; `ConvexProviderWithClerk` forwards it; Convex verifies it
  against `CLERK_JWT_ISSUER_DOMAIN` (`convex/auth.config.ts`). Roles live in the Convex
  `users` table, not in Clerk metadata, so the client can never edit its own role.
- **Convex to n8n (notifications) uses a transactional outbox.** When a mutation changes a
  loan's status, it inserts a `webhookDeliveries` row and schedules a delivery action in
  the same transaction. If the mutation commits, the notification is guaranteed to be
  attempted; if it fails, nothing is sent. The action does the network call, because
  mutations cannot do I/O.
- **n8n to Convex (reminders, errors) uses Convex HTTP actions** that verify the
  signature before touching anything, then call _internal_ mutations that are not
  reachable from the browser.
- **Availability is derived, never stored**: it is computed from approved loans at
  query time, so it cannot drift out of sync.
- Loan dates are **calendar dates** (`YYYY-MM-DD`, inclusive) compared as strings, with
  "today" taken in UTC on the server. No timezone off-by-one bugs on due dates.

### Quick glossary (for readers new to the tools)

- **Convex**: a hosted backend where you write TypeScript functions (queries, mutations,
  actions) next to a reactive database. Queries are live: the UI updates automatically when
  data changes. Mutations are serialisable transactions. Actions can call the network.
- **Clerk**: hosted auth (sign-in UI, sessions, JWTs).
- **n8n**: a workflow automation tool. Workflows are graphs of nodes (webhook, schedule,
  HTTP request, code). Here it runs locally in Docker.

## Local setup

Prerequisites: Node 22.6+ (tested on 24), Docker Desktop running, free Clerk and Convex accounts.

### 1. Install

```bash
npm install
cp .env.example .env.local
```

### 2. Clerk

1. Create an application at [dashboard.clerk.com](https://dashboard.clerk.com) (email sign-in is enough).
2. **Configure → API keys**: put `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` in `.env.local`.
3. Activate the **Convex integration** at
   [dashboard.clerk.com/apps/setup/convex](https://dashboard.clerk.com/apps/setup/convex)
   and copy the **Frontend API URL** (looks like `https://verb-noun-00.clerk.accounts.dev`).
4. **Configure → Sessions → Customize session token**, add these claims and save. By
   default the token only carries the user id; Convex needs the first name for display
   and the email as the (mock) notification address:
   ```json
   {
     "email": "{{user.primary_email_address}}",
     "name": "{{user.full_name}}",
     "given_name": "{{user.first_name}}"
   }
   ```

### 3. Convex

```bash
npx convex dev
```

Choose **"Start without an account (run Convex locally)"**. Convex downloads its
open-source backend and runs it on your machine (API on `127.0.0.1:3210`, HTTP actions on
`:3211`), writes `CONVEX_DEPLOYMENT` and `NEXT_PUBLIC_CONVEX_URL` into `.env.local`, and
generates `convex/_generated`. No Convex account is needed, and because Convex and n8n are
both local, no tunnel is needed either. Leave it running (it hot-deploys your functions).

> If it fails with "Failed to fetch latest backend version", your DNS resolver cannot
> resolve `version.convex.dev`. Either switch DNS to 1.1.1.1, or pin the version:
> `npx convex dev --local-backend-version <version>` (get the current one with
> `curl https://version.convex.dev/v1/local_backend_version` from a working network).
>
> Prefer Convex cloud? Choose "Login or create an account" instead, then also do step 6.

In a second terminal:

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://verb-noun-00.clerk.accounts.dev
```

### 4. Run the app

```bash
npm run dev
```

Open <http://localhost:3000>, sign in once, then make yourself an admin. This is an
internal Convex function, deliberately not callable from the browser:

```bash
npx convex run users:setRole '{"email":"you@example.com","role":"admin"}'
# or, by id from the Convex dashboard's users table:
npx convex run users:setRole '{"userId":"<id>","role":"admin"}'
```

Optional sample data: `npx convex run devtools:seedTools '{"email":"you@example.com"}'`.

### 5. n8n

```bash
npm run secrets:init          # generates the HMAC secret into n8n/.env and Convex, never printed
docker compose up -d          # n8n on http://localhost:5678 (bound to 127.0.0.1)
```

With a local Convex backend, `secrets:init` also points Convex at the local n8n webhook
(`http://localhost:5678/webhook/lendloop-loan-events`) and points n8n at
`http://host.docker.internal:3211`, which is how the container reaches Convex on your machine.

Open <http://localhost:5678> and create the local owner account. Then import and publish
the three workflows from `n8n/workflows/`:

```bash
npm run n8n:import
```

(Or in the n8n UI: _Create workflow → ⋯ → Import from file_, for each file, then publish.)

### 6. Only with Convex cloud: let Convex reach n8n

Skip this with a local Convex backend. A cloud deployment cannot call your `localhost`. The `tunnel` profile starts a free
Cloudflare quick tunnel (no account) in front of a small Caddy gateway that forwards
**only** `POST /webhook/lendloop-loan-events`. The n8n editor and API are not exposed.

```bash
docker compose --profile tunnel up -d
npm run tunnel:connect        # reads the tunnel URL and sets N8N_LOAN_EVENTS_WEBHOOK_URL on Convex
```

The quick-tunnel URL changes when the tunnel restarts; run `npm run tunnel:connect` again.
The n8n to Convex direction needs no tunnel (n8n calls the public `.convex.site` URL).

## Trying the flows

Use two accounts (for example a normal and a private browser window).

1. **List**: user A lists a tool under _My listings_. It appears on the public page (name and category only).
2. **Request**: user B requests it from _Browse tools_. In n8n, _Executions_ shows the
   "loan event notifications" run with a mock message to A (email masked).
   The loan card shows "Owner notified of request".
3. **Approve / decline**: A approves under _Incoming requests_; B gets the "approved"
   notification. Overlapping pending requests are auto-declined.
4. **Return**: A marks it returned once the loan has started.
5. **Overdue reminder**: make an approved loan overdue, then run the reminder workflow:
   ```bash
   npx convex run devtools:makeOverdue '{"loanId":"<loan id from the Convex dashboard>"}'
   ```
   In n8n open "LendLoop: daily overdue reminders" and click _Execute workflow_ (it also
   runs daily at 09:00 UTC). The loan shows "Overdue reminder sent · just now". Run it
   again: no second reminder is sent or recorded.
6. **Admin**: as the admin, remove someone's listing from _Browse tools_, toggle
   **Trusted Lender** in _Admin → Members_, and see all loans.
7. **Failure visibility**:
   - Stop n8n (`docker compose stop n8n`) and create a request. Delivery retries
     with backoff (30 s, 2 min, 10 min, 30 min), then shows under _Admin → Automation
     health_ with a **Retry** button.
   - Set a wrong `CONVEX_SITE_URL` in `n8n/.env`, recreate n8n and run the reminder
     workflow. The HTTP node retries 3 times, the error workflow fires, and the failure
     appears under _Admin → n8n workflow errors_.

### Tests

```bash
npm test          # HMAC sign/verify (tamper, wrong secret, wrong endpoint, replay window, parity with n8n) and date logic
npm run lint
npm run typecheck
npm run format:check
```

A Husky pre-commit hook runs Prettier and ESLint on the staged files (lint-staged), then
the typecheck and the unit tests.

The n8n workflows were also tested end to end against a mock Convex server that used the
real `convex/lib/hmac.ts`: valid events → 202, tampered body or wrong secret → 401,
duplicate `eventId` → dropped, reminder write-backs verified, and a forced 500 → three
retries then an error report.

## Environment variables

| Variable                                      | Where it lives                       | Purpose / where to get it                                                             |
| --------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`           | `.env.local`                         | Clerk → API keys                                                                      |
| `CLERK_SECRET_KEY`                            | `.env.local`                         | Clerk → API keys (server only)                                                        |
| `CONVEX_DEPLOYMENT`, `NEXT_PUBLIC_CONVEX_URL` | `.env.local`                         | Written by `npx convex dev`                                                           |
| `CLERK_JWT_ISSUER_DOMAIN`                     | Convex deployment                    | Clerk Frontend API URL (Convex integration page)                                      |
| `LENDLOOP_HMAC_SECRET`                        | Convex deployment **and** `n8n/.env` | Generated by `npm run secrets:init`                                                   |
| `N8N_LOAN_EVENTS_WEBHOOK_URL`                 | Convex deployment                    | Set by `npm run secrets:init` (local) or `npm run tunnel:connect` (cloud)             |
| `CONVEX_SITE_URL`                             | `n8n/.env`                           | Convex HTTP actions URL as seen from the n8n container, set by `npm run secrets:init` |

All `.env*` files except the two `.env.example` templates are git-ignored. The workflow
JSON contains no secrets: nodes read `$env.LENDLOOP_HMAC_SECRET` and `$env.CONVEX_SITE_URL`
at run time.

## Roles and access control

Enforced in Convex functions (`convex/lib/auth.ts`, `convex/tools.ts`, `convex/loans.ts`).
The UI hides what you cannot do, but that is only convenience.

| Action                                               | User                                                      | Admin                                           |
| ---------------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------- |
| View public list                                     | anyone, even signed out                                   |                                                 |
| Browse with availability                             | signed in                                                 | signed in                                       |
| Create listing                                       | yes                                                       | yes                                             |
| Edit listing                                         | own only                                                  | own only (moderation is removal, not rewriting) |
| Delete / remove listing                              | own only, not while lent out                              | any, any time                                   |
| Request to borrow                                    | not own tool, no overlap with approved loans, max 30 days | same                                            |
| Approve / decline                                    | owner of the tool only                                    | owner only                                      |
| Cancel request                                       | the borrower only, while pending                          |                                                 |
| Mark returned                                        | owner of the tool                                         | any loan                                        |
| View loans                                           | own requests and requests for own tools                   | all                                             |
| Mark Trusted Lender, view members, automation health | no                                                        | yes                                             |
| Change roles                                         | no                                                        | CLI only (`users:setRole`, internal)            |

Other guarantees:

- Approve re-checks overlap inside the transaction. Convex mutations are serialisable,
  so two approvals for overlapping dates cannot both succeed.
- Errors are thrown as `ConvexError({ code, message })` with user-safe messages.
- Queries only ever return the other party's **first name**, never email.

## Security decisions

**HMAC-SHA256 in both directions** (`convex/lib/hmac.ts`, mirrored in the n8n Code nodes)

- Signed string: `${timestamp}.${audience}.${rawBody}`, sent as
  `X-LendLoop-Timestamp` and `X-LendLoop-Signature: sha256=<hex>`.
- **Timestamp** must be within 5 minutes: limits replay.
- **Audience** names the target endpoint (`n8n.loan-events`, `convex.overdue-loans`,
  `convex.reminder-status`, `convex.automation-errors`), so a signature captured for one
  endpoint cannot be replayed against another.
- **Raw bytes** are verified, not re-serialised JSON. In n8n the webhook keeps the raw
  body; in Convex the body is read as text, verified, and only then parsed.
- **Constant-time comparison** on both sides.
- Unsigned or bad requests get a bare `401` with no detail; the reason is logged server-side only.
- Request bodies over 64 KB are rejected; inputs are then validated by Convex validators on
  internal mutations.

**Secrets**

- Only in env vars: `.env.local` (Next.js), Convex deployment settings, `n8n/.env`.
- `npm run secrets:init` generates 256 bits with `openssl`, writes `n8n/.env` with mode
  `600`, and pipes the value into `npx convex env set` via stdin. It is never printed, and
  never appears in shell history or the process list.
- Exported workflow JSON contains no secrets or credentials.

**Network exposure**

- n8n is bound to `127.0.0.1`. When the tunnel is used, only one webhook route is
  reachable through a Caddy gateway with a body size limit; everything else returns 404.
- Admin-only and automation functions are `internal*` Convex functions where possible,
  so they are not part of the public API at all.

**n8n hardening in `docker-compose.yml`**: pinned image version, telemetry off, only the
`crypto` builtin allowed in Code nodes, workflows mounted read-only.

Trade-off: n8n Code nodes cannot read n8n credentials, so the HMAC secret is read from
the container environment (`N8N_BLOCK_ENV_ACCESS_IN_NODE=false`). That exposes container
env vars to anyone who can edit workflows. Acceptable for a single-owner local instance;
see production notes for the fix.

## Data minimisation

- **Public page**: name and category only. No owner, description or availability.
- **Signed-in users** see other members' first names only. Emails are visible only to admins.
- **Convex to n8n payload** carries just what a notification needs: event type and id,
  recipient first name and email, the other party's first name, tool name and dates. No
  notes, no user ids, no phone numbers. The n8n verify step drops headers and keeps only
  those fields.
- **Overdue endpoint** returns, per loan: loan id, reminder key, borrower first name and
  email, tool name, due date, days overdue.
- **Logs**: the mock senders mask emails (`s***@example.com`).
- **Error reports** from n8n to Convex contain workflow name, node name and error message,
  never item data.
- **Retention**: n8n prunes execution data after 7 days (`EXECUTIONS_DATA_MAX_AGE=168`).
- Clerk keeps credentials; Convex stores only first name, email, role and trusted flag.

## Reliability: retries, idempotency, visibility

| Concern                             | How it is handled                                                                                                                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lost notifications                  | Outbox row and scheduled delivery are written in the same transaction as the status change                                                                                                  |
| Duplicate notifications             | One outbox row per `${loanId}:${eventType}` (unique by lookup). The same id is sent as `Idempotency-Key`, and n8n's _Remove Duplicates_ node (history kept across executions) drops repeats |
| n8n down or slow                    | 10 s timeout, up to 5 attempts with backoff 0 s / 30 s / 2 min / 10 min / 30 min, then status `failed`                                                                                      |
| Failed notification visibility      | _Admin → Automation health_, with a manual Retry (same event id, still idempotent)                                                                                                          |
| Duplicate reminders                 | `reminderKey = ${loanId}:${date}`. The overdue endpoint skips loans already reminded today; the write-back upserts by key (`created` / `updated` / `unchanged`)                             |
| Convex unreachable from n8n         | HTTP nodes retry 3 times, 5 s apart                                                                                                                                                         |
| Workflow failure visibility         | Both workflows set the **error workflow**, which posts a signed summary to Convex (idempotent per execution id), shown to admins                                                            |
| Partial failure in a reminder batch | Each borrower is processed and written back individually; one failure does not stop the rest                                                                                                |
| Webhook latency                     | n8n answers `202 Accepted` right after verifying the signature, then processes                                                                                                              |

Known limitation: n8n records an `eventId` as seen when it passes the dedupe node, so if
the mock send node failed after that (it cannot today; a real email node could), a Convex
retry would be dropped. The error workflow would still surface it. The production fix is
in the next section.

## Project layout

```
convex/
  schema.ts            tables and indexes
  auth.config.ts       Clerk JWT verification
  lib/auth.ts          getCurrentUser / requireUser / requireAdmin (all RBAC goes through here)
  lib/hmac.ts          sign + verify, shared scheme with n8n
  lib/dates.ts         calendar-date helpers
  lib/constants.ts     categories, conditions, limits (shared with the UI)
  users.ts             profile sync, admin: members, trusted lender, setRole (internal)
  tools.ts             public list, browse with availability, CRUD
  loans.ts             request / approve / decline / cancel / markReturned, views + activity
  notifications.ts     outbox, signed delivery to n8n, retries, admin retry
  automation.ts        internal functions behind the n8n endpoints
  http.ts              signed HTTP endpoints for n8n
  devtools.ts          internal demo helpers (seed, make a loan overdue)
src/
  proxy.ts             Clerk route protection for /dashboard (Next 16 "proxy", formerly middleware)
  app/                 routes only: thin pages that render a feature
  features/            one folder per screen (home, browse-tools, my-listings, ...) with its hook and components
  layouts/             site header/footer and the dashboard shell
  components/          generic UI (button, card, badge, modal, theme toggle, ...)
  guards/ providers/   Convex auth guard; Convex + Clerk provider and the no-flash theme script
  hooks/ lib/ constants/ interfaces/   shared hooks, helpers, routes and types
n8n/
  workflows/           exported workflow JSON (no secrets)
  gateway/Caddyfile    the one-route public gateway for the tunnel profile
scripts/               secrets:init, tunnel:connect
tests/                 node:test unit tests
docker-compose.yml     n8n (+ optional gateway and tunnel)
```

The frontend conventions (naming, where a new file goes, how a feature is laid out) are in
[docs/structure.md](docs/structure.md).

## What I would change for production

- **Secrets**: use n8n external secrets (Vault, AWS Secrets Manager) referenced as
  `$secrets.*` instead of container env, and turn env access off again. Use **separate
  keys per direction**, with a key id header to allow rotation without downtime.
- **Hosting**: run Convex as a cloud (or properly self-hosted) deployment rather than the
  local dev backend, with separate dev and prod deployments.
- **Networking**: give n8n a stable HTTPS hostname behind a reverse proxy or private
  network (no quick tunnel), restrict the webhook route by source where possible, and keep
  the editor behind SSO or a VPN. Run n8n with Postgres, queue mode and external task runners.
- **Delivery semantics**: move the n8n dedupe after a successful send (or let n8n call back
  to Convex with "delivered"), so a failed send can be retried safely. Replace the mock
  senders with an email or SMS provider via n8n credentials, honouring user notification
  preferences and unsubscribe.
- **Data**: paginate list queries (`.paginate()`) instead of `take(n)`, add a dedicated
  index for live tools by category, and archive old outbox and reminder rows.
- **Time zones**: store each user's time zone and send reminders in their local morning;
  "overdue" is currently judged in UTC.
- **Abuse and safety**: rate-limit requests per user, add reporting and audit logs for
  admin actions (who removed what, when), and soft-delete user accounts on Clerk deletion
  via a Clerk webhook (also signature-verified).
- **Observability**: ship Convex and n8n logs to a central place, alert on failed
  deliveries and error-workflow events instead of relying on the admin page.
- **Testing**: add Convex function tests with `convex-test` for every RBAC rule, and
  Playwright tests for the main flows. CI runs lint, typecheck, tests and `next build`.
- **Compliance**: data retention policy for loans and reminders, export and delete-my-data
  endpoints, and a DPA with each processor (Clerk, Convex, email provider).
