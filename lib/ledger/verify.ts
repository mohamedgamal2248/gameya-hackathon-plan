// Verifies the hash chain of a circle's ledger in the browser.
// Mirrors private.append_ledger in migrations/*_core_schema.sql.
import { sha256Hex } from "../draw/draw.ts";

export type LedgerRow = {
  id: number;
  circle_id: string;
  actor_id: string | null;
  event_type: string;
  payload: unknown;
  prev_hash: string;
  hash: string;
  canonical: string;
};

export type LedgerCheck = { ok: true; count: number } | { ok: false; failedAt: number; reason: string };

const GENESIS = "0".repeat(64);

export async function verifyLedger(rows: LedgerRow[]): Promise<LedgerCheck> {
  const sorted = [...rows].sort((a, b) => a.id - b.id);
  let prev = GENESIS;
  for (const row of sorted) {
    const parts = row.canonical.split("\n");
    // version, prev_hash, circle_id, event_type, actor_id, timestamp, payload (payload may hold no newlines: jsonb::text never does)
    if (parts.length !== 7 || parts[0] !== "gam3eyti:ledger:v1") return fail(row, "bad_format");
    const [, cPrev, cCircle, cType, cActor, , cPayload] = parts;
    if (row.prev_hash !== prev || cPrev !== prev) return fail(row, "broken_link");
    if (cCircle !== row.circle_id || cType !== row.event_type || cActor !== (row.actor_id ?? "")) {
      return fail(row, "fields_mismatch");
    }
    if (!sameJson(safeParse(cPayload), row.payload)) return fail(row, "payload_mismatch");
    if ((await sha256Hex(row.canonical)) !== row.hash) return fail(row, "hash_mismatch");
    prev = row.hash;
  }
  return { ok: true, count: sorted.length };
}

function fail(row: LedgerRow, reason: string): LedgerCheck {
  return { ok: false, failedAt: row.id, reason };
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return Symbol("invalid");
  }
}

function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a as object);
  const kb = Object.keys(b as object);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => sameJson((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}
