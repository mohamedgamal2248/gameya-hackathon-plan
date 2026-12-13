import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  computeCommitment,
  computeDraw,
  computeFinalSeed,
  newJoinNonce,
  newServerSeed,
  sha256Hex,
  verifyDraw,
  type DrawMember,
} from "./draw.ts";

const circleId = "11111111-1111-4111-8111-111111111111";
const serverSeed = "a".repeat(64);
const members: DrawMember[] = [
  { membershipId: "00000000-0000-4000-8000-000000000003", joinNonce: "3".repeat(32) },
  { membershipId: "00000000-0000-4000-8000-000000000001", joinNonce: "1".repeat(32) },
  { membershipId: "00000000-0000-4000-8000-000000000002", joinNonce: "2".repeat(32) },
];

const nodeSha = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

test("sha256Hex matches node:crypto", async () => {
  for (const s of ["", "abc", "جمعيتي", "x".repeat(1000)]) {
    assert.equal(await sha256Hex(s), nodeSha(s));
  }
});

test("commitment follows the spec string exactly", async () => {
  assert.equal(
    await computeCommitment(circleId, serverSeed),
    nodeSha(`gam3eyti:commit:v1:${circleId}:${serverSeed}`),
  );
});

test("final seed is independent of input order and follows the spec", async () => {
  const expected = nodeSha(
    `gam3eyti:draw:v1\n${serverSeed}\n` +
      [
        `00000000-0000-4000-8000-000000000001:${"1".repeat(32)}`,
        `00000000-0000-4000-8000-000000000002:${"2".repeat(32)}`,
        `00000000-0000-4000-8000-000000000003:${"3".repeat(32)}`,
      ].join("\n"),
  );
  assert.equal(await computeFinalSeed(serverSeed, members), expected);
  assert.equal(await computeFinalSeed(serverSeed, [...members].reverse()), expected);
});

test("order is sorted by sha256(finalSeed:membershipId)", async () => {
  const { finalSeed, order } = await computeDraw(serverSeed, members);
  const expected = members
    .map((m) => ({ id: m.membershipId, key: nodeSha(`${finalSeed}:${m.membershipId}`) }))
    .sort((a, b) => (a.key < b.key ? -1 : 1))
    .map((x) => x.id);
  assert.deepEqual(order.map((o) => o.membershipId), expected);
  assert.deepEqual(order.map((o) => o.payoutOrder), [1, 2, 3]);
});

test("changing any single nonce changes the final seed", async () => {
  const base = await computeFinalSeed(serverSeed, members);
  const tweaked = members.map((m, i) => (i === 0 ? { ...m, joinNonce: "4".repeat(32) } : m));
  assert.notEqual(await computeFinalSeed(serverSeed, tweaked), base);
});

test("verifyDraw accepts an honest draw", async () => {
  const commitment = await computeCommitment(circleId, serverSeed);
  const draw = await computeDraw(serverSeed, members);
  const report = await verifyDraw({
    circleId,
    commitment,
    serverSeed,
    members,
    recordedOrder: draw.order.map((o) => o.membershipId),
    recordedFinalSeed: draw.finalSeed,
  });
  assert.equal(report.commitmentMatches, true);
  assert.equal(report.finalSeedMatches, true);
  assert.equal(report.orderMatches, true);
});

test("verifyDraw catches a swapped seed or a tampered order", async () => {
  const commitment = await computeCommitment(circleId, serverSeed);
  const draw = await computeDraw(serverSeed, members);
  const ids = draw.order.map((o) => o.membershipId);

  const otherSeed = await verifyDraw({
    circleId, commitment, serverSeed: "b".repeat(64), members, recordedOrder: ids,
  });
  assert.equal(otherSeed.commitmentMatches, false);

  const swapped = [ids[1], ids[0], ...ids.slice(2)];
  const tampered = await verifyDraw({ circleId, commitment, serverSeed, members, recordedOrder: swapped });
  assert.equal(tampered.commitmentMatches, true);
  assert.equal(tampered.orderMatches, false);
});

test("rejects malformed inputs", async () => {
  await assert.rejects(computeCommitment(circleId, "short"));
  await assert.rejects(computeFinalSeed(serverSeed, []));
  await assert.rejects(computeFinalSeed(serverSeed, [{ membershipId: "x", joinNonce: "ZZ" }]));
  await assert.rejects(computeFinalSeed(serverSeed, [members[0], members[0]]));
});

test("random generators produce the expected shapes", () => {
  assert.match(newServerSeed(), /^[0-9a-f]{64}$/);
  assert.match(newJoinNonce(), /^[0-9a-f]{32}$/);
  assert.notEqual(newServerSeed(), newServerSeed());
});
