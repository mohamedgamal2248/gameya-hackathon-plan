/* eslint-disable @typescript-eslint/no-explicit-any -- test harness reads loosely typed Data API rows */
// End-to-end RLS and business-rule checks, run as real users through the Data API.
// Local stack or a preview deployment only, never production: it signs up 5 test users.
//
//   AMPLIFY_BACKEND_URL=http://localhost:3001 AMPLIFY_BACKEND_PUBLISHABLE_KEY=hpk_v1.local \
//   CHECK_PASSWORD="$(openssl rand -base64 18)" node scripts/check-rls.ts
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { computeCommitment, newJoinNonce, verifyDraw } from "../lib/draw/draw.ts";
import { verifyLedger, type LedgerRow } from "../lib/ledger/verify.ts";

type Client = ReturnType<typeof createClientFromEnv>;
type Res = { data: unknown; error: { code?: string; message?: string; details?: string } | null };

const password = process.env.CHECK_PASSWORD;
if (!password) throw new Error("set CHECK_PASSWORD");
const run = Date.now();
let passed = 0;
const failures: string[] = [];

function check(name: string, ok: boolean, info?: unknown) {
  if (ok) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failures.push(name);
    console.log(`  ✗ ${name}`, info === undefined ? "" : JSON.stringify(info));
  }
}
const ok = (r: Res) => r.error === null;
const empty = (r: Res) => r.error === null && Array.isArray(r.data) && r.data.length === 0;
const errHas = (r: Res, text: string) =>
  r.error !== null && `${r.error.code} ${r.error.message} ${r.error.details}`.includes(text);

// Local stack only: email verification is required, so open the link Mailpit caught.
const mailpit = process.env.MAILPIT_URL ?? "http://localhost:8025";
async function verifyEmail(email: string) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const list = await (await fetch(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json();
    const id = list.messages?.[0]?.ID;
    if (id) {
      const msg = await (await fetch(`${mailpit}/api/v1/message/${id}`)).json();
      const link = String(msg.Text).match(/https?:\/\/\S*verify-email\S*/)?.[0];
      if (!link) throw new Error(`no verification link for ${email}`);
      const res = await fetch(link, { redirect: "manual" });
      if (res.status >= 400) throw new Error(`verify ${email}: ${res.status}`);
      return;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no verification email for ${email}`);
}

async function user(tag: string): Promise<{ c: Client; id: string; email: string }> {
  const c = createClientFromEnv();
  const email = `check-${tag}-${run}@example.com`;
  const up = await c.auth.signUp.email({ email, password: password!, name: tag });
  if (up.error) throw new Error(`sign-up ${tag}: ${up.error.message}`);
  await verifyEmail(email);
  const inn = await c.auth.signIn.email({ email, password: password! });
  if (inn.error) throw new Error(`sign-in ${tag}: ${inn.error.message}`);
  const { data } = await c.auth.getSession();
  const id = data.session!.user.id;
  const prof = await c.from("profiles").insert({ display_name: `اختبار ${tag}`, phone: "201000000000" }).select();
  if (prof.error) throw new Error(`profile ${tag}: ${prof.error.message}`);
  return { c, id, email };
}

console.log("users");
const A = await user("organizer");
const B = await user("member-b");
const C = await user("member-c");
const D = await user("outsider");
const E = await user("late");
console.log("  test users:", [A, B, C, D, E].map((u) => u.email).join(", "));

console.log("profiles");
check("cannot insert a profile for someone else", !ok(await D.c.from("profiles").insert({ id: A.id, display_name: "x" }) as Res));

console.log("create circle");
const created = (await A.c.rpc("create_circle", {
  p_name: "جمعية الاختبار",
  p_monthly_amount: 1000,
  p_member_count: 3,
  p_start_date: "2027-01-01",
  p_join_nonce: newJoinNonce(),
})) as Res;
check("organizer creates a circle", ok(created), created.error);
const circleId = created.data as string;
const circle = (await A.c.from("circles").select("*").eq("id", circleId).single()) as Res;
const inviteCode = (circle.data as { invite_code: string }).invite_code;
check("commitment published, seed hidden", !!(circle.data as any).draw_commitment && (circle.data as any).draw_server_seed === null);
check("outsider cannot read the circle", empty((await D.c.from("circles").select("id").eq("id", circleId)) as Res));
check("nobody can read circle_secrets", errHas((await A.c.from("circle_secrets").select("*")) as Res, "42501"));
const preview = (await D.c.rpc("circle_invite_preview", { p_invite_code: inviteCode })) as Res;
check("invite preview works with the code", ok(preview) && (preview.data as any[])[0]?.joined_count === 1, preview);

console.log("join");
check("bad nonce refused", errHas((await B.c.rpc("join_circle", { p_invite_code: inviteCode, p_join_nonce: "xyz" })) as Res, "invalid_nonce"));
check("member B joins", ok((await B.c.rpc("join_circle", { p_invite_code: inviteCode, p_join_nonce: newJoinNonce() })) as Res));
check("member C joins", ok((await C.c.rpc("join_circle", { p_invite_code: inviteCode, p_join_nonce: newJoinNonce() })) as Res));
check("circle full refuses outsider", errHas((await D.c.rpc("join_circle", { p_invite_code: inviteCode, p_join_nonce: newJoinNonce() })) as Res, "circle_full"));
check("B sees co-member profiles", ((await B.c.from("profiles").select("id")) as any).data.length === 3);
check("outsider sees only own profile", ((await D.c.from("profiles").select("id")) as any).data.length === 1);
check("member cannot rename circle", empty((await B.c.from("circles").update({ name: "مخترقة" }).eq("id", circleId).select()) as Res));
check("organizer can rename while forming", ok((await A.c.from("circles").update({ name: "جمعية الاختبار ✓" }).eq("id", circleId).select()) as Res));
check("member_count not updatable", errHas((await A.c.from("circles").update({ member_count: 2 }).eq("id", circleId)) as Res, "42501"));

console.log("draw");
check("member cannot run the draw", errHas((await B.c.rpc("run_draw", { p_circle_id: circleId })) as Res, "only_organizer"));
const drawn = (await A.c.rpc("run_draw", { p_circle_id: circleId })) as Res;
check("organizer runs the draw", ok(drawn), drawn.error);
check("draw cannot run twice", errHas((await A.c.rpc("run_draw", { p_circle_id: circleId })) as Res, "already_drawn"));
const after = ((await B.c.from("circles").select("*").eq("id", circleId).single()) as any).data;
const members = ((await B.c.from("memberships").select("id, join_nonce, payout_order").eq("circle_id", circleId)) as any).data as {
  id: string; join_nonce: string; payout_order: number;
}[];
const report = await verifyDraw({
  circleId,
  commitment: after.draw_commitment,
  serverSeed: after.draw_server_seed,
  members: members.map((m) => ({ membershipId: m.id, joinNonce: m.join_nonce })),
  recordedOrder: [...members].sort((a, b) => a.payout_order - b.payout_order).map((m) => m.id),
  recordedFinalSeed: after.draw_final_seed,
});
check("SQL commitment == TS commitment", report.commitmentMatches, await computeCommitment(circleId, after.draw_server_seed));
check("SQL final seed == TS final seed", report.finalSeedMatches === true);
check("SQL order == TS order", report.orderMatches);
check("payout_order is locked", errHas((await A.c.from("memberships").update({ payout_order: 1 }).eq("circle_id", circleId)) as Res, "42501"));
check("organizer cannot rename after draw", empty((await A.c.from("circles").update({ name: "x" }).eq("id", circleId).select()) as Res));
check("late joiner refused after draw", errHas((await E.c.rpc("join_circle", { p_invite_code: inviteCode, p_join_nonce: newJoinNonce() })) as Res, "circle_not_forming"));
const cycles = ((await B.c.from("cycles").select("*").eq("circle_id", circleId)) as any).data;
check("3 cycles created", cycles.length === 3);
check("outsider sees no cycles", empty((await D.c.from("cycles").select("id").eq("circle_id", circleId)) as Res));

console.log("payments");
const mine = async (u: { c: Client; id: string }) => {
  const ms = ((await u.c.from("memberships").select("id").eq("circle_id", circleId).eq("user_id", u.id).single()) as any).data;
  const p = ((await u.c.from("payments").select("*").eq("membership_id", ms.id).order("cycle_id")) as any).data;
  return { membershipId: ms.id as string, payments: p as { id: string; status: string; cycle_id: string }[] };
};
const bPay = await mine(B);
const cPay = await mine(C);
check("9 payments visible to members", ((await B.c.from("payments").select("id").eq("circle_id", circleId)) as any).data.length === 9);
check("outsider sees no payments", empty((await D.c.from("payments").select("id").eq("circle_id", circleId)) as Res));

const rec = (await C.c.from("receipts").insert({
  circle_id: circleId, payment_id: cPay.payments[0].id, content_type: "image/png", data_base64: "iVBORw0KGgo=",
}).select("id")) as Res;
check("payer uploads own receipt", ok(rec), rec.error);
check("cannot upload receipt for someone else's payment", !ok((await C.c.from("receipts").insert({
  circle_id: circleId, payment_id: bPay.payments[0].id, content_type: "image/png", data_base64: "iVBORw0KGgo=",
})) as Res));
check("outsider cannot read receipts", empty((await D.c.from("receipts").select("id").eq("circle_id", circleId)) as Res));
const recId = (rec.data as { id: string }[])[0].id;
check("C claims with receipt", ok((await C.c.from("payments").update({ status: "claimed", receipt_key: `db:${recId}` }).eq("id", cPay.payments[0].id).select()) as Res));
check("receipt key must point to own payment's receipt", errHas((await B.c.from("payments").update({ receipt_key: `db:${recId}` }).eq("id", bPay.payments[0].id)) as Res, "receipt_not_found"));

check("B claims own payment", ok((await B.c.from("payments").update({ status: "claimed" }).eq("id", bPay.payments[0].id).select()) as Res));
check("B cannot touch C's payment", empty((await B.c.from("payments").update({ status: "claimed" }).eq("id", cPay.payments[1].id).select()) as Res));
check("B cannot confirm own payment", errHas((await B.c.from("payments").update({ status: "confirmed" }).eq("id", bPay.payments[0].id)) as Res, "only_organizer_confirms"));
check("organizer confirms B", ok((await A.c.from("payments").update({ status: "confirmed" }).eq("id", bPay.payments[0].id).select()) as Res));
check("confirmed is final", errHas((await A.c.from("payments").update({ status: "pending" }).eq("id", bPay.payments[0].id)) as Res, "payment_already_confirmed"));
check("organizer rejects C's claim", ok((await A.c.from("payments").update({ status: "pending" }).eq("id", cPay.payments[0].id).select()) as Res));
check("organizer cannot claim for a member", errHas((await A.c.from("payments").update({ status: "claimed" }).eq("id", cPay.payments[1].id)) as Res, "only_payer_claims"));
const bogus = (await B.c.from("payments").update({ status: "bogus" }).eq("id", bPay.payments[1].id)) as Res;
check("cannot jump to an invalid state", errHas(bogus, "invalid_transition") || errHas(bogus, "23514"), bogus.error);
check("confirmed_by cannot be forged", errHas((await A.c.from("payments").update({ confirmed_by: B.id }).eq("id", cPay.payments[1].id)) as Res, "42501"));

console.log("ledger");
const ledger = ((await B.c.from("ledger_events").select("*").eq("circle_id", circleId).order("id")) as any).data as LedgerRow[];
const types = ledger.map((e) => e.event_type);
check("ledger has the full history", JSON.stringify(types) === JSON.stringify([
  "circle_created", "joined", "joined", "joined", "draw", "payment_claimed", "payment_claimed", "payment_confirmed", "payment_rejected",
]), types);
const chain = await verifyLedger(ledger);
check("ledger hash chain verifies", chain.ok, chain);
const tampered = ledger.map((e, i) => (i === 2 ? { ...e, payload: { ...(e.payload as object), role: "organizer" } } : e));
check("tampered ledger detected", !(await verifyLedger(tampered)).ok);
check("member cannot insert ledger events", errHas((await B.c.from("ledger_events").insert({ circle_id: circleId, event_type: "fake", prev_hash: "0", hash: "x", canonical: "x" })) as Res, "42501"));
check("organizer cannot update ledger", errHas((await A.c.from("ledger_events").update({ event_type: "x" }).eq("circle_id", circleId)) as Res, "42501"));
check("organizer cannot delete ledger", errHas((await A.c.from("ledger_events").delete().eq("circle_id", circleId)) as Res, "42501"));
check("outsider cannot read ledger", empty((await D.c.from("ledger_events").select("id").eq("circle_id", circleId)) as Res));

console.log("swaps");
const ms = ((await A.c.from("memberships").select("id, user_id, payout_order").eq("circle_id", circleId)) as any).data as { id: string; user_id: string; payout_order: number }[];
const mOf = (u: { id: string }) => ms.find((m) => m.user_id === u.id)!;
const orderBefore = new Map(ms.map((m) => [m.id, m.payout_order]));
check("outsider cannot request a swap", errHas((await D.c.rpc("request_swap", { p_circle_id: circleId, p_to_membership_id: mOf(C).id })) as Res, "not_a_member"));
const req = (await B.c.rpc("request_swap", { p_circle_id: circleId, p_to_membership_id: mOf(C).id })) as Res;
check("B asks C to swap", ok(req), req.error);
check("only one open swap per member", errHas((await B.c.rpc("request_swap", { p_circle_id: circleId, p_to_membership_id: mOf(A).id })) as Res, "swap_already_open"));
check("cannot insert swap rows directly", errHas((await B.c.from("swap_requests").insert({ circle_id: circleId, from_membership_id: mOf(B).id, to_membership_id: mOf(C).id })) as Res, "42501"));
check("organizer cannot accept for C", errHas((await A.c.rpc("respond_swap", { p_request_id: req.data, p_accept: true })) as Res, "only_swap_peer"));
check("C accepts", ok((await C.c.rpc("respond_swap", { p_request_id: req.data, p_accept: true })) as Res));
check("member cannot approve", errHas((await B.c.rpc("decide_swap", { p_request_id: req.data, p_approve: true })) as Res, "only_organizer"));
check("order unchanged before organizer approves", ((await B.c.from("memberships").select("payout_order").eq("id", mOf(B).id).single()) as any).data.payout_order === orderBefore.get(mOf(B).id));
check("organizer approves", ok((await A.c.rpc("decide_swap", { p_request_id: req.data, p_approve: true })) as Res));
const after2 = ((await B.c.from("memberships").select("id, payout_order").eq("circle_id", circleId)) as any).data as { id: string; payout_order: number }[];
const po = new Map(after2.map((m) => [m.id, m.payout_order]));
check("B and C traded turns", po.get(mOf(B).id) === orderBefore.get(mOf(C).id) && po.get(mOf(C).id) === orderBefore.get(mOf(B).id) && po.get(mOf(A).id) === orderBefore.get(mOf(A).id));
const cyc2 = ((await B.c.from("cycles").select("cycle_number, recipient_membership_id").eq("circle_id", circleId)) as any).data as { cycle_number: number; recipient_membership_id: string }[];
check("cycle recipients follow the swap", cyc2.every((c) => po.get(c.recipient_membership_id) === c.cycle_number));
const req2 = (await C.c.rpc("request_swap", { p_circle_id: circleId, p_to_membership_id: mOf(A).id })) as Res;
check("organizer taking part approves by accepting", ok((await A.c.rpc("respond_swap", { p_request_id: req2.data, p_accept: true })) as Res) &&
  ((await A.c.from("swap_requests").select("status").eq("id", req2.data as string).single()) as any).data.status === "approved");
const ledger2 = ((await B.c.from("ledger_events").select("*").eq("circle_id", circleId).order("id")) as any).data as LedgerRow[];
check("ledger still verifies after swaps", (await verifyLedger(ledger2)).ok);
const drawEvent = ledger2.find((e) => e.event_type === "draw")!.payload as { order: string[] };
const reverify = await verifyDraw({
  circleId, commitment: after.draw_commitment, serverSeed: after.draw_server_seed,
  members: members.map((m) => ({ membershipId: m.id, joinNonce: m.join_nonce })), recordedOrder: drawEvent.order,
});
check("original draw still verifies against the ledger", reverify.orderMatches && reverify.commitmentMatches);

console.log("signed out");
const anon = createClientFromEnv();
check("anon reads no circles", !ok((await anon.from("circles").select("id")) as Res) || empty((await anon.from("circles").select("id")) as Res));
check("anon cannot create a circle", !ok((await anon.rpc("create_circle", { p_name: "x", p_monthly_amount: 1, p_member_count: 2, p_start_date: "2027-01-01", p_join_nonce: newJoinNonce() })) as Res));

console.log(`\n${passed} passed, ${failures.length} failed`);
console.log(`circle ${circleId} and the test users above stay in this database (the ledger is append-only by design).`);
if (failures.length) process.exit(1);
