// HMAC-SHA256 signing shared by both directions of the Convex <-> n8n integration.
//
// Signed message:  `${timestamp}.${audience}.${rawBody}`
//   timestamp  unix seconds, sent in X-LendLoop-Timestamp; rejected if older than 5 min
//   audience   names the receiving endpoint (e.g. "convex.reminder-status"), so a
//              signature captured for one endpoint cannot be replayed against another
//   rawBody    the exact bytes sent ("" for GET)
// Signature header:  X-LendLoop-Signature: sha256=<hex>
//
// Uses Web Crypto, which the default Convex runtime provides, so no "use node" needed.

export const SIGNATURE_HEADER = "X-LendLoop-Signature";
export const TIMESTAMP_HEADER = "X-LendLoop-Timestamp";
export const MAX_SKEW_SECONDS = 300;

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function hmacSha256Hex(
  secret: string,
  message: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}

/** Constant-time string comparison so the check does not leak timing information. */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function signPayload(
  secret: string,
  audience: string,
  rawBody: string,
  now: number = Date.now(),
): Promise<Record<string, string>> {
  const timestamp = Math.floor(now / 1000).toString();
  const signature = await hmacSha256Hex(
    secret,
    `${timestamp}.${audience}.${rawBody}`,
  );
  return {
    [TIMESTAMP_HEADER]: timestamp,
    [SIGNATURE_HEADER]: `sha256=${signature}`,
  };
}

export type VerifyResult = { ok: true } | { ok: false; reason: string };

export async function verifySignature(opts: {
  secret: string;
  audience: string;
  rawBody: string;
  timestampHeader: string | null;
  signatureHeader: string | null;
  now?: number;
}): Promise<VerifyResult> {
  const { secret, audience, rawBody, timestampHeader, signatureHeader } = opts;
  if (!timestampHeader || !signatureHeader) {
    return { ok: false, reason: "missing signature headers" };
  }
  const timestamp = Number(timestampHeader);
  if (!Number.isInteger(timestamp)) {
    return { ok: false, reason: "bad timestamp" };
  }
  const nowSeconds = Math.floor((opts.now ?? Date.now()) / 1000);
  if (Math.abs(nowSeconds - timestamp) > MAX_SKEW_SECONDS) {
    return { ok: false, reason: "timestamp outside allowed window" };
  }
  const expected = `sha256=${await hmacSha256Hex(
    secret,
    `${timestampHeader}.${audience}.${rawBody}`,
  )}`;
  if (!timingSafeEqual(expected, signatureHeader)) {
    return { ok: false, reason: "signature mismatch" };
  }
  return { ok: true };
}
