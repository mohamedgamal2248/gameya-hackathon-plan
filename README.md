# جمعيتي (Gam3eyti)

> تنظيم الجمعية المصرية من غير ورق ولا خناقات: مين دفع، ومين عليه الدور، وقرعة عادلة يقدر أي عضو يتحقق منها بنفسه.
> Organize a rotating savings circle (gam3eya): track payments, and run a payout-order draw that every member can verify.

Built for the **AWS Amplify Your Ideas** hackathon — `#daily-life-enhancement`.

**Status:** 🚧 early development. Live app: _TBD_.

## The verifiable draw (commit-reveal)

The order in which members receive the pot is the #1 source of disputes. Gam3eyti makes it provably fair:

1. When a circle is created, the server generates a secret `server_seed` and publishes only its hash (the **commitment**).
2. Every member's browser contributes a random `join_nonce` when they join.
3. At draw time the seed is revealed and the order is `sha256(final_seed + ":" + membership_id)`, sorted ascending, where `final_seed` mixes the server seed with every member's nonce.
4. The **Verify draw** page recomputes everything in the browser: the commitment matches, your nonce is included, the order matches.

Neither the organizer nor the server operator can pick the order. Full spec: [`docs/PLAN.md`](docs/PLAN.md) §6. Code: [`lib/draw/draw.ts`](lib/draw/draw.ts).

## Repository layout

| Path | What |
|---|---|
| `docs/PLAN.md` | Full product + build plan (Arabic) |
| `docs/proof/` | Screenshots proving the Amplify skill was installed and used |
| `lib/draw/` | Verifiable draw algorithm (Web Crypto, runs on server and in browser) + tests |

## Run the tests

Requires Node.js 22.18+ (native TypeScript type stripping).

```bash
node --test "lib/**/*.test.ts"
```

## Built with the Amplify skill

_TBD — install command and screenshots from `docs/proof/`._

## Architecture

_TBD — Next.js on AWS Amplify, managed PostgreSQL with Row-Level Security, Better Auth, S3 for receipts._

## Running cost

_TBD — measured on the AWS free tier before submission._
