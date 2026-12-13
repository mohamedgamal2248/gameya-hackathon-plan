/* eslint-disable @typescript-eslint/no-explicit-any -- loosely typed Data API rows */
// Demo data: a 6-member circle that started two months ago, with real payment history.
// Everything goes through the same RPCs and RLS as the app, so the ledger is genuine.
//
// Local:    AMPLIFY_BACKEND_URL=http://localhost:3001 AMPLIFY_BACKEND_PUBLISHABLE_KEY=hpk_v1.local \
//           DEMO_PASSWORD='...' node scripts/seed-demo.ts
// Deployed: same, with the environment's URL and publishable key, AWS credentials for the
//           backend's account and AWS_REGION set (user creation is a signed admin call).
// Re-running reuses the demo users and creates a fresh circle.
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";
import { newJoinNonce } from "../lib/draw/draw.ts";

const url = process.env.AMPLIFY_BACKEND_URL!;
const password = process.env.DEMO_PASSWORD;
if (!url || !password) throw new Error("set AMPLIFY_BACKEND_URL, AMPLIFY_BACKEND_PUBLISHABLE_KEY and DEMO_PASSWORD");
const domain = process.env.DEMO_EMAIL_DOMAIN ?? "example.com";
const admin = createServerAdmin({ baseUrl: `${url}/auth` });

const people = [
  { key: "sara", name: "سارة", phone: "201001234567" },
  { key: "mona", name: "منى", phone: "201112345678" },
  { key: "karim", name: "كريم", phone: "201223456789" },
  { key: "yasmine", name: "ياسمين", phone: null },
  { key: "ahmed", name: "أحمد", phone: "201556789012" },
  { key: "hoda", name: "هدى", phone: null },
];

type Client = ReturnType<typeof createClientFromEnv>;
function must<T>(r: { data: T; error: any }, what: string): T {
  if (r.error) throw new Error(`${what}: ${r.error.code ?? ""} ${r.error.message}`);
  return r.data;
}

async function signIn(p: (typeof people)[number]): Promise<Client> {
  const email = `demo-${p.key}@${domain}`;
  const created = await admin.createUser({ email, password: password!, name: p.name, data: { emailVerified: true } } as any);
  if (created.error && !/exist/i.test(`${created.error.code} ${created.error.message}`)) {
    throw new Error(`create ${email}: ${created.error.message}`);
  }
  const c = createClientFromEnv();
  must(await c.auth.signIn.email({ email, password: password! }), `sign in ${email}`);
  const { data } = await c.auth.getSession();
  const id = data.session!.user.id;
  const existing = await c.from("profiles").select("id").eq("id", id).maybeSingle();
  if (!existing.data) must(await c.from("profiles").insert({ display_name: p.name, phone: p.phone }), `profile ${email}`);
  console.log(`  ${p.name}: ${email}`);
  return c;
}

console.log("users");
const clients = [] as Client[];
for (const p of people) clients.push(await signIn(p));
const [organizer, ...rest] = clients;

console.log("circle");
const start = new Date();
start.setUTCMonth(start.getUTCMonth() - 2, 1);
const startDate = start.toISOString().slice(0, 10);
const nonce = newJoinNonce();
const circleId = must(
  await organizer.rpc("create_circle", {
    p_name: "جمعية العيلة",
    p_monthly_amount: 2000,
    p_member_count: people.length,
    p_start_date: startDate,
    p_join_nonce: nonce,
  }),
  "create_circle",
) as string;
const { invite_code } = must(await organizer.from("circles").select("invite_code").eq("id", circleId).single(), "invite") as any;
for (const c of rest) must(await c.rpc("join_circle", { p_invite_code: invite_code, p_join_nonce: newJoinNonce() }), "join");
must(await organizer.rpc("run_draw", { p_circle_id: circleId }), "draw");

console.log("payments");
const cycles = must(await organizer.from("cycles").select("id, cycle_number").eq("circle_id", circleId).order("cycle_number"), "cycles") as any[];
const memberships = must(await organizer.from("memberships").select("id, user_id").eq("circle_id", circleId), "memberships") as any[];
const ids = await Promise.all(clients.map(async (c) => (await c.auth.getSession()).data.session!.user.id));
const clientOfMembership = new Map(memberships.map((m) => [m.id, clients[ids.indexOf(m.user_id)]]));
const payments = must(await organizer.from("payments").select("id, cycle_id, membership_id").eq("circle_id", circleId), "payments") as any[];
// A tiny receipt image (a white square), so some claims carry a receipt.
const receiptPng =
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4//8/AxbAOFQkAPoK/wEbBHTsAAAAAElFTkSuQmCC";

async function claim(p: any, withReceipt: boolean) {
  const c = clientOfMembership.get(p.membership_id)!;
  let receipt_key: string | undefined;
  if (withReceipt) {
    const r = must(
      await c.from("receipts").insert({ circle_id: circleId, payment_id: p.id, content_type: "image/png", data_base64: receiptPng }).select("id").single(),
      "receipt",
    ) as any;
    receipt_key = `db:${r.id}`;
  }
  must(await c.from("payments").update({ status: "claimed", ...(receipt_key ? { receipt_key } : {}) }).eq("id", p.id), "claim");
}
const confirm = async (p: any) => must(await organizer.from("payments").update({ status: "confirmed" }).eq("id", p.id), "confirm");

for (const cy of cycles) {
  const list = payments.filter((p) => p.cycle_id === cy.id);
  if (cy.cycle_number <= 2) {
    // Past months: everyone paid. One member was late in month 2 and paid cash (confirmed directly).
    for (const [i, p] of list.entries()) {
      if (cy.cycle_number === 2 && i === list.length - 1) {
        await confirm(p);
        continue;
      }
      await claim(p, i % 2 === 0);
      await confirm(p);
    }
  } else if (cy.cycle_number === 3) {
    // This month: 3 confirmed, 1 claimed with a receipt waiting for the organizer, 2 not yet.
    for (const [i, p] of list.entries()) {
      if (i < 3) {
        await claim(p, true);
        await confirm(p);
      } else if (i === 3) {
        await claim(p, true);
      }
    }
  }
}

console.log(`\ndone: circle ${circleId} (started ${startDate}), invite code ${invite_code}`);
console.log(`organizer login: demo-sara@${domain} with DEMO_PASSWORD`);
