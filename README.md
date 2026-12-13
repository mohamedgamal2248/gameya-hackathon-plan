# جمعيتي · Gam3eyti

**A fair, transparent way to run a *gam3eya*: the rotating savings circle that millions of Egyptians use instead of a bank loan.**
Everyone pays a fixed amount every month and one member takes the whole pot, in turn. Gam3eyti replaces the notebook and the WhatsApp arguments with a shared, append-only record and a **payout-order draw that every member can verify in their own browser**, so nobody has to trust the organizer, or us.

Built for **AWS Amplify Your Ideas**, category `#daily-life-enhancement`.

- **Live app:** _added after the production deploy_
- **Demo video:** _link_ · **Article:** [`docs/ARTICLE.md`](docs/ARTICLE.md)

| | |
|---|---|
| ![Dashboard](docs/screenshots/14-demo-dashboard.png) | ![Verify the draw](docs/screenshots/06-verify-draw.png) |

## What it does

- **Create a circle**: name, monthly amount (EGP), member count and start month. You get an invite link and a one-tap **WhatsApp share** (`wa.me`, no API).
- **Join from the link**: sign up with email (verification required), then join. The member's phone contributes a random number to the draw.
- **Verifiable draw** (the core feature, below): the organizer runs it once, everyone gets a locked payout order, and anyone can re-check it.
- **This month's board**: who receives, who paid, collection rate, and WhatsApp reminders (per member, or one message for the group).
- **Payments**: a member taps "I paid" and attaches a receipt photo (compressed in the browser); the organizer confirms or rejects. States: `pending → claimed → confirmed`.
- **Ledger**: every event (created, joined, draw, claimed, confirmed, swaps) in an **append-only, hash-chained** log that the browser re-verifies.
- **Turn swaps**: two members can trade future turns with the consent of both and the organizer. The original draw stays provable.
- **Reliability score** per member, from installments already past due.
- **Arabic-first**: RTL throughout, IBM Plex Sans Arabic, `ar-EG` digits, currency and dates.

Money never passes through the app: it tracks and organizes.

## The verifiable draw (commit-reveal)

The payout order is the #1 source of fights in a gam3eya. A plain "random" draw run by a server proves nothing: the server could retry until it likes the result. Gam3eyti uses **commit-reveal with contributions from every member**:

1. **Commit**: when the circle is created, Postgres generates a 32-byte `server_seed` and stores it in `circle_secrets`, a table that no API role can read. Only `commitment = sha256("gam3eyti:commit:v1:" + circle_id + ":" + server_seed)` is published, and it is also written to the ledger.
2. **Contribute**: each member's browser generates a 16-byte `join_nonce` when they join. It is stored with the membership, can't be changed, and is logged.
3. **Reveal**: when everyone has joined, `run_draw()` reveals the seed in one transaction and computes:
   ```
   final_seed = sha256("gam3eyti:draw:v1\n" + server_seed + "\n" +
                       join("\n", sorted by membership_id: membership_id + ":" + join_nonce))
   order      = members sorted by sha256(final_seed + ":" + membership_id)
   ```
4. **Verify**: the *Verify draw* page re-runs all of it in the browser with Web Crypto: the revealed seed matches the day-one commitment, **your own nonce** is in the input, and the order matches the one the draw wrote to the ledger.

The organizer can't steer the result because they never see the seed. The server can't steer it either, because the seed is committed before any nonce exists. A member can't steer it, because they don't know the seed. The honest limit: if the server operator colluded with the *last* member to join, they could bias the result. A public randomness beacon (for example drand) mixed in after the last join would close that gap.

The algorithm lives in [`lib/draw/draw.ts`](lib/draw/draw.ts). The SQL in `run_draw()` is tested to produce **byte-for-byte the same** commitment, seed and order (`scripts/check-rls.ts`).

## Architecture

```
Browser (Next.js 16 App Router, React 19, Tailwind 4, RTL)
  │  @aws-amplifygen3/backend-client-js, with the user's JWT on every call
  ▼
Amplify Gen 3 backend
  ├─ Auth (email + password, required email verification)
  ├─ Data API (PostgREST-compatible: /rest and /rest/rpc)
  └─ Managed PostgreSQL 17
       ├─ Row-Level Security on every table (members see only their circles)
       ├─ RPCs with explicit auth.uid() checks: create_circle, join_circle, run_draw, swaps
       ├─ Trigger-enforced payment state machine (who can move which state)
       └─ Append-only, hash-chained ledger_events
Hosting: Amplify Gen 3 (aws amplifygen3 deploy), Next.js adapter
```

**Security model.** All authorization is in Postgres, so it holds whatever client calls the API:

| Table | Read | Write |
|---|---|---|
| `circles`, `memberships`, `cycles`, `payments`, `receipts`, `ledger_events`, `swap_requests` | members of that circle | through RPCs or guarded updates only |
| `circle_secrets` | nobody (no grant) | `create_circle` / `run_draw` only |
| `payments` | members | payer: `pending → claimed`; organizer: `→ confirmed`, `claimed → pending`; `confirmed` is final |
| `receipts` | members | the payer, for their own unconfirmed payment |
| `ledger_events` | members | functions append; `UPDATE`/`DELETE`/`TRUNCATE` blocked by trigger, for everyone |
| `profiles` | yourself and people you share a circle with | yourself |

Receipt photos are stored in Postgres (compressed client-side to ≤ ~500 KB) so that **the same RLS that guards payments guards the images**; there is no second permission system to get wrong. `payments.receipt_key` is prefixed (`db:` today) so an S3 integration can be added later.

## Built with the Amplify skill

The whole backend and deploy flow was built by Claude Code using the **AWS Amplify skill** from the AWS Agent Toolkit:

```bash
aws agent-toolkit add-skill --skill-name aws-amplify --agent claude-code
```

Proof: [`docs/proof/`](docs/proof). The skill drove `aws amplifygen3 local init --type fullstack`, the migration workflow (`local migration create/apply`), grants + RLS patterns, `local db lint` and the deploy steps.

## Run it locally

Requires Node.js 22.18+, Docker, and AWS CLI v2.36+ (for `aws amplifygen3`).

```bash
npm install
aws amplifygen3 local run          # starts Postgres + auth + Data API + Mailpit, applies migrations, runs `next dev`
```

Open http://localhost:3000. Verification emails land in Mailpit at http://localhost:8025.

```bash
npm test                                    # draw algorithm unit tests
AMPLIFY_BACKEND_URL=http://localhost:3001 AMPLIFY_BACKEND_PUBLISHABLE_KEY=hpk_v1.local \
  CHECK_PASSWORD="$(openssl rand -base64 18)" npm run check:rls        # 65 RLS + business-rule checks as real users
E2E_PASSWORD="$(openssl rand -base64 18)" node scripts/e2e.ts         # 3 browsers, full story, screenshots
AMPLIFY_BACKEND_URL=http://localhost:3001 AMPLIFY_BACKEND_PUBLISHABLE_KEY=hpk_v1.local \
  DEMO_PASSWORD='choose-one' node scripts/seed-demo.ts                  # 6-member demo circle with history
```

## Running cost

Measured on the deployed app after launch (`aws amplifygen3 app get` → *BCU-hours this month*), against the allowances on the [Amplify pricing page](https://aws.amazon.com/amplify/pricing/). _Numbers added after the production deploy._

## Project layout

| Path | What |
|---|---|
| `migrations/` | The schema: tables, grants, RLS, RPCs, triggers |
| `lib/draw/` | Commit-reveal draw (Web Crypto, shared by server tests and the browser) |
| `lib/ledger/verify.ts` | Re-verifies the ledger's hash chain in the browser |
| `app/` | Pages (Next.js App Router) |
| `scripts/` | RLS checks, browser e2e, demo seed |
| `docs/PLAN.md` | Original build plan (Arabic) with what changed |
