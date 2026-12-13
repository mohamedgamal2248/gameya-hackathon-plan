"use client";
import { backend } from "./backend";
import { todayInCairo } from "./format";

export type Circle = {
  id: string;
  name: string;
  monthly_amount: number;
  member_count: number;
  start_date: string;
  frequency: string;
  status: "forming" | "active" | "completed";
  organizer_id: string;
  invite_code: string;
  draw_commitment: string;
  draw_server_seed: string | null;
  draw_final_seed: string | null;
  draw_at: string | null;
  created_at: string;
};
export type Member = {
  id: string;
  user_id: string;
  role: "organizer" | "member";
  payout_order: number | null;
  join_nonce: string;
  joined_at: string;
  profiles: { display_name: string; phone: string | null } | null;
};
export type Cycle = { id: string; cycle_number: number; due_date: string; recipient_membership_id: string };
export type Payment = {
  id: string;
  cycle_id: string;
  membership_id: string;
  status: "pending" | "claimed" | "confirmed";
  receipt_key: string | null;
  claimed_at: string | null;
  confirmed_at: string | null;
};
export type SwapRequest = {
  id: string;
  from_membership_id: string;
  to_membership_id: string;
  status: "awaiting_peer" | "awaiting_organizer" | "approved" | "rejected" | "cancelled";
  created_at: string;
};
export type CircleBundle = { circle: Circle; members: Member[]; cycles: Cycle[]; payments: Payment[]; swaps: SwapRequest[] };

function must<T>(res: { data: T | null; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data as T;
}

/** Everything a circle page needs, read as the signed-in user (RLS decides what comes back). */
export async function loadCircle(id: string): Promise<CircleBundle | null> {
  const b = backend();
  const circle = must(await b.from("circles").select("*").eq("id", id).maybeSingle()) as Circle | null;
  if (!circle) return null;
  const [members, cycles, payments, swaps] = await Promise.all([
    b.from("memberships").select("id, user_id, role, payout_order, join_nonce, joined_at, profiles(display_name, phone)").eq("circle_id", id).order("joined_at"),
    b.from("cycles").select("id, cycle_number, due_date, recipient_membership_id").eq("circle_id", id).order("cycle_number"),
    b.from("payments").select("id, cycle_id, membership_id, status, receipt_key, claimed_at, confirmed_at").eq("circle_id", id),
    b.from("swap_requests").select("id, from_membership_id, to_membership_id, status, created_at").eq("circle_id", id).order("created_at"),
  ]);
  return {
    circle: { ...circle, monthly_amount: Number(circle.monthly_amount) },
    members: must(members) as unknown as Member[],
    cycles: must(cycles) as Cycle[],
    payments: must(payments) as Payment[],
    swaps: must(swaps) as SwapRequest[],
  };
}

/** The cycle "now": the latest one already due, or the first one before the circle starts. */
export function currentCycleNumber(cycles: Cycle[], today = todayInCairo()): number {
  let current = cycles[0]?.cycle_number ?? 1;
  for (const c of cycles) if (c.due_date <= today) current = c.cycle_number;
  return current;
}

export function memberName(m: Member | undefined): string {
  return m?.profiles?.display_name ?? "عضو";
}

export function newJoinNonceHex(): string {
  const buf = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(buf, (x) => x.toString(16).padStart(2, "0")).join("");
}

/** Members keep their own nonce on this device, so the verify page can show "your number is in the draw". */
export function rememberNonce(circleId: string, nonce: string) {
  try {
    localStorage.setItem(`gam3eyti:nonce:${circleId}`, nonce);
  } catch {}
}
export function recallNonce(circleId: string): string | null {
  try {
    return localStorage.getItem(`gam3eyti:nonce:${circleId}`);
  } catch {
    return null;
  }
}
