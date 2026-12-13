// Verifiable commit-reveal draw for Gam3eyti.
// Uses only Web Crypto so the exact same code runs on the server and in the browser.
// The spec lives in docs/PLAN.md section 6; any change here is a breaking change (bump v1).

export type DrawMember = { membershipId: string; joinNonce: string };

export type DrawResult = {
  finalSeed: string;
  order: { membershipId: string; key: string; payoutOrder: number }[];
};

export type VerifyInput = {
  circleId: string;
  commitment: string;
  serverSeed: string;
  members: DrawMember[];
  recordedOrder: string[]; // membership ids, payout order 1..n
  recordedFinalSeed?: string;
};

export type VerifyReport = {
  commitmentMatches: boolean;
  finalSeedMatches: boolean | null; // null when no recorded final seed was given
  orderMatches: boolean;
  computed: DrawResult;
};

const HEX = /^[0-9a-f]+$/;
const encoder = new TextEncoder();

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(input));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomHex(bytes: number): string {
  const buf = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** 32-byte server seed, generated once at circle creation. */
export const newServerSeed = () => randomHex(32);
/** 16-byte nonce, generated in the member's browser when joining. */
export const newJoinNonce = () => randomHex(16);

function assertHex(value: string, length: number, name: string): void {
  if (value.length !== length || !HEX.test(value)) {
    throw new Error(`${name} must be ${length} lowercase hex characters`);
  }
}

export async function computeCommitment(circleId: string, serverSeed: string): Promise<string> {
  assertHex(serverSeed, 64, "serverSeed");
  return sha256Hex(`gam3eyti:commit:v1:${circleId}:${serverSeed}`);
}

export async function computeFinalSeed(serverSeed: string, members: DrawMember[]): Promise<string> {
  assertHex(serverSeed, 64, "serverSeed");
  if (members.length === 0) throw new Error("draw needs at least one member");
  const ids = new Set<string>();
  for (const m of members) {
    assertHex(m.joinNonce, 32, "joinNonce");
    if (ids.has(m.membershipId)) throw new Error(`duplicate membership ${m.membershipId}`);
    ids.add(m.membershipId);
  }
  // Plain code-unit comparison, matching Postgres `ORDER BY id COLLATE "C"` on uuid text.
  const lines = [...members]
    .sort((a, b) => cmp(a.membershipId, b.membershipId))
    .map((m) => `${m.membershipId}:${m.joinNonce}`);
  return sha256Hex(`gam3eyti:draw:v1\n${serverSeed}\n${lines.join("\n")}`);
}

export async function computeDraw(serverSeed: string, members: DrawMember[]): Promise<DrawResult> {
  const finalSeed = await computeFinalSeed(serverSeed, members);
  const keyed = await Promise.all(
    members.map(async (m) => ({
      membershipId: m.membershipId,
      key: await sha256Hex(`${finalSeed}:${m.membershipId}`),
    })),
  );
  keyed.sort((a, b) => cmp(a.key, b.key) || cmp(a.membershipId, b.membershipId));
  return { finalSeed, order: keyed.map((k, i) => ({ ...k, payoutOrder: i + 1 })) };
}

export async function verifyDraw(input: VerifyInput): Promise<VerifyReport> {
  const commitment = await computeCommitment(input.circleId, input.serverSeed);
  const computed = await computeDraw(input.serverSeed, input.members);
  const ids = computed.order.map((o) => o.membershipId);
  return {
    commitmentMatches: commitment === input.commitment,
    finalSeedMatches:
      input.recordedFinalSeed === undefined ? null : input.recordedFinalSeed === computed.finalSeed,
    orderMatches:
      ids.length === input.recordedOrder.length && ids.every((id, i) => id === input.recordedOrder[i]),
    computed,
  };
}

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
