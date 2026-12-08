// Run with: npm test   (Node's built-in test runner; Node 22.6+ strips the TS types)
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  signPayload,
  verifySignature,
} from "../convex/lib/hmac.ts";

const secret = "unit-test-secret";
const audience = "convex.reminder-status";
const body = JSON.stringify({ reminderKey: "abc:2026-12-08", status: "sent" });

async function signed(
  overrides: { secret?: string; audience?: string; now?: number } = {},
) {
  const h = await signPayload(
    overrides.secret ?? secret,
    overrides.audience ?? audience,
    body,
    overrides.now,
  );
  return {
    timestampHeader: h[TIMESTAMP_HEADER],
    signatureHeader: h[SIGNATURE_HEADER],
  };
}

test("accepts a correctly signed request", async () => {
  const result = await verifySignature({
    secret,
    audience,
    rawBody: body,
    ...(await signed()),
  });
  assert.deepEqual(result, { ok: true });
});

test("matches the n8n side (Node crypto createHmac)", async () => {
  // The n8n Code nodes sign with Node's crypto module; both must produce the same digest.
  const h = await signed();
  const expected = createHmac("sha256", secret)
    .update(`${h.timestampHeader}.${audience}.${body}`)
    .digest("hex");
  assert.equal(h.signatureHeader, `sha256=${expected}`);
});

test("rejects a tampered body", async () => {
  const result = await verifySignature({
    secret,
    audience,
    rawBody: body.replace("sent", "failed"),
    ...(await signed()),
  });
  assert.equal(result.ok, false);
});

test("rejects the wrong secret", async () => {
  const result = await verifySignature({
    secret,
    audience,
    rawBody: body,
    ...(await signed({ secret: "someone-else" })),
  });
  assert.equal(result.ok, false);
});

test("rejects a signature made for another endpoint", async () => {
  const result = await verifySignature({
    secret,
    audience,
    rawBody: body,
    ...(await signed({ audience: "convex.automation-errors" })),
  });
  assert.equal(result.ok, false);
});

test("rejects stale timestamps (replay window is 5 minutes)", async () => {
  const tenMinutesAgo = Date.now() - 10 * 60 * 1000;
  const result = await verifySignature({
    secret,
    audience,
    rawBody: body,
    ...(await signed({ now: tenMinutesAgo })),
  });
  assert.deepEqual(result, {
    ok: false,
    reason: "timestamp outside allowed window",
  });
});

test("rejects missing headers", async () => {
  const result = await verifySignature({
    secret,
    audience,
    rawBody: body,
    timestampHeader: null,
    signatureHeader: null,
  });
  assert.equal(result.ok, false);
});
