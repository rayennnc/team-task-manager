import { createHmac, timingSafeEqual } from "node:crypto";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

type SessionPayload = {
  userId: string;
  expiresAt: number;
};

function signPayload(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createDemoSessionToken(
  userId: string,
  secret: string,
  now = Date.now(),
) {
  const payload = Buffer.from(
    JSON.stringify({
      userId,
      expiresAt: Math.floor(now / 1000) + SESSION_MAX_AGE_SECONDS,
    } satisfies SessionPayload),
  ).toString("base64url");

  return `${payload}.${signPayload(payload, secret)}`;
}

export function verifyDemoSessionToken(
  token: string | undefined,
  secret: string,
  now = Date.now(),
): Pick<SessionPayload, "userId"> | null {
  if (!token) {
    return null;
  }

  const separator = token.indexOf(".");
  if (separator <= 0 || token.indexOf(".", separator + 1) !== -1) {
    return null;
  }

  const payload = token.slice(0, separator);
  const suppliedSignature = Buffer.from(token.slice(separator + 1), "base64url");
  const expectedSignature = Buffer.from(signPayload(payload, secret), "base64url");

  if (
    suppliedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(suppliedSignature, expectedSignature)
  ) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }
    throw error;
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("userId" in parsed) ||
    typeof parsed.userId !== "string" ||
    !parsed.userId ||
    !("expiresAt" in parsed) ||
    typeof parsed.expiresAt !== "number" ||
    !Number.isInteger(parsed.expiresAt) ||
    parsed.expiresAt <= Math.floor(now / 1000)
  ) {
    return null;
  }

  return { userId: parsed.userId };
}

export { SESSION_MAX_AGE_SECONDS };
