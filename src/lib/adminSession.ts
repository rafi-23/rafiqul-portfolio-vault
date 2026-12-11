import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed, stateless admin session tokens (no server-side session store
 * needed). A token is `${expiresAtMs}.${hmacHex}`; the HMAC covers the
 * expiry so a forged/edited expiry is rejected. Verified with a
 * constant-time comparison to avoid timing side-channels.
 */

export const ADMIN_SESSION_COOKIE = "admin_session";
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000; // 12 hours

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET ?? process.env.ADMIN_PASSCODE;
  if (!secret) {
    throw new Error(
      "Neither SESSION_SECRET nor ADMIN_PASSCODE is set — the admin area cannot issue or verify sessions without one.",
    );
  }
  return secret;
}

function sign(payload: string): string {
  return createHmac("sha256", getSessionSecret()).update(payload).digest("hex");
}

export function createSessionToken(): string {
  const expiresAt = Date.now() + SESSION_DURATION_MS;
  const payload = String(expiresAt);
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined | null): boolean {
  if (!token) {
    return false;
  }
  const [payload, signature] = token.split(".");
  if (!payload || !signature) {
    return false;
  }

  const expected = sign(payload);
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (signatureBuffer.length !== expectedBuffer.length || !timingSafeEqual(signatureBuffer, expectedBuffer)) {
    return false;
  }

  const expiresAt = Number(payload);
  return Number.isFinite(expiresAt) && Date.now() < expiresAt;
}

export function verifyPasscode(candidate: string): boolean {
  const actual = process.env.ADMIN_PASSCODE;
  if (!actual) {
    throw new Error("ADMIN_PASSCODE is not set — the admin area is unreachable until it is.");
  }
  const candidateBuffer = Buffer.from(candidate);
  const actualBuffer = Buffer.from(actual);
  if (candidateBuffer.length !== actualBuffer.length) {
    // Still do a comparison so this branch isn't a length-based timing
    // oracle; its result is discarded.
    timingSafeEqual(candidateBuffer, candidateBuffer);
    return false;
  }
  return timingSafeEqual(candidateBuffer, actualBuffer);
}
