# Gam3eyti: making Egypt's favorite savings circle provably fair

> Draft for the AWS Builder Center article. Tag: `#daily-life-enhancement`. Replace the bracketed parts before publishing.

## Overview

Gam3eyti (جمعيتي, "my circle") is an Arabic-first web app for running a *gam3eya*, the rotating savings and credit association that is part of everyday life in Egypt and across the region. A group of friends, relatives or coworkers each pay a fixed amount every month, and each month one of them receives the whole pot. Six people paying 2,000 EGP means that, once during the six months, you get 12,000 EGP with no bank, no interest and no paperwork.

The app does not move money. It does the part that usually lives in a notebook and a WhatsApp group: who joined, the order in which people get paid, who has paid this month, receipts, reminders, and a history nobody can quietly edit. It runs on AWS Amplify Gen 3 with a managed PostgreSQL backend, and I built it with Claude Code and the AWS Amplify skill.

## Why it matters

A gam3eya runs on trust, and that trust breaks in predictable places. "Did Karim actually pay?" "Why does the organizer's sister always get the first turn?" "I sent the money, here's a screenshot... somewhere in the chat." The payout order matters most: an early turn is an interest-free loan, and a late turn is forced saving. When the order is decided by the organizer pulling names from a bag, or simply announced, suspicion follows.

Gam3eyti gives every member the same live board: this month's recipient, who paid, who claimed a payment and is waiting for confirmation, and a collection percentage. Payment claims carry a receipt photo, and the organizer confirms or rejects. Reminders are one tap away as ready-made WhatsApp messages. Everything is in Arabic, right to left, with Egyptian number and currency formatting.

## The aha moment: a draw nobody can rig, including me

My first plan was simple: when the organizer presses "Draw", the server picks a random seed, sorts members by `sha256(seed + member_id)`, and publishes the seed so anyone can re-run the math. It looked verifiable, but it wasn't. Re-running the math only proves the *computation* is right. It says nothing about whether someone tried a hundred seeds and kept the one they liked.

The fix is a classic commit-reveal, with every member taking part:

1. When the circle is created, Postgres generates a secret seed and stores it in a table that no API role can read. It publishes only a hash of the seed, the *commitment*, on day one.
2. Each member's browser generates its own random number when they join.
3. At draw time, the secret is revealed, and the order comes from the seed **and every member's number** together.
4. Any member opens "Verify draw" and their browser recomputes everything: the revealed seed matches the day-one commitment, *their own* number is in the input, and the order matches what was recorded.

The organizer never sees the seed, the server committed before any member contributed, and no member knows the seed. The result: trust in the circle comes from math instead of from someone's word. That was the moment the project clicked for me. The second one came soon after: the same SQL that runs the draw in Postgres and the TypeScript that verifies it in the browser had to agree byte for byte, and an automated test now proves they do.

The same idea protects the history. Every event goes into an append-only ledger where each row stores the hash of the previous one. Updates and deletes are blocked by a trigger for every role, and the browser re-verifies the chain each time you open the ledger.

## Tip for the community

Put your authorization in the database and test it as real users. With Amplify Gen 3, each table's migration carries its grants, Row-Level Security policies and, where invariants matter, small `SECURITY DEFINER` functions that check `auth.uid()` explicitly. I then wrote a script that signs up five real users (an organizer, two members, an outsider and a latecomer) and runs 65 checks through the Data API: outsiders see nothing, members can't confirm their own payments, a confirmed payment is final, nobody can read the draw secret, the ledger rejects updates, and so on. The Amplify skill pushed me toward this pattern: it flags tables without grants, warns that SQL run as admin bypasses RLS, and insists on testing as users. Run `local db lint` before every deploy.

A second tip: let your browser tests find your UX bugs. A three-browser Playwright run (organizer plus two members) found that people who verified their email from an invite link landed back on the invite page signed out. A unit test would never have caught that.

## What I learned and would change

- **Commit-reveal has one honest gap.** If the server operator colluded with the last member to join, they could bias the order. Mixing in a public randomness beacon (such as drand) after the last join would close it, and that's next.
- **Receipts in Postgres were the right call for an MVP.** Because the same RLS that guards payments also guards receipt images, there is only one permission system to get right. At scale I would move images to S3 through an Amplify integration and keep the access check in the database.
- **Swaps needed more care than expected.** Letting two members trade turns changes the recorded order, which would make the draw "fail" verification. The fix was to verify against the order the draw wrote to the ledger, and to show each approved swap as its own signed event.
- I would add Arabic auth emails next. The built-in templates are English, Spanish and Chinese; Arabic needs a custom SMTP sender.

## Running cost

[Fill in after launch from `aws amplifygen3 app get` (BCU-hours this month, storage) and the Amplify pricing page.] The app is designed to stay small: no servers to run, no file bucket, receipts compressed to about 300 KB in the browser, and every page reads only the current circle. A circle of 6 members over 6 months produces about 36 payments and 36 receipts.

## Try it

- Live app: [URL]
- Code: [GitHub URL]
- Video: [URL]
