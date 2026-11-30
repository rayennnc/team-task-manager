import assert from "node:assert/strict";
import test from "node:test";
import {
  createDemoSessionToken,
  verifyDemoSessionToken,
} from "../lib/demo-session-token";

const secret = "test-only-secret-with-at-least-32-characters";
const userId = "00000000-0000-4000-8000-000000000002";
const now = Date.UTC(2026, 10, 30);

test("accepts a valid signed demo session", () => {
  const token = createDemoSessionToken(userId, secret, now);

  assert.deepEqual(verifyDemoSessionToken(token, secret, now), { userId });
});

test("rejects a token with a modified signature", () => {
  const token = createDemoSessionToken(userId, secret, now);
  const tampered = `${token.slice(0, -1)}${token.endsWith("a") ? "b" : "a"}`;

  assert.equal(verifyDemoSessionToken(tampered, secret, now), null);
});

test("rejects an expired session", () => {
  const token = createDemoSessionToken(userId, secret, now);
  const expiredAt = now + 60 * 60 * 24 * 7 * 1000;

  assert.equal(verifyDemoSessionToken(token, secret, expiredAt), null);
});
