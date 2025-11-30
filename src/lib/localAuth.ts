import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";

type Role = "superadmin" | "admin_instansi" | string;

export type TokenPayload = {
  userId: string;
  email: string;
  role: Role;
  organization_id: string | null;
  exp: number;
};

const DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const tokenSecret =
  process.env.AUTH_SECRET ||
  process.env.LOCAL_AUTH_SECRET ||
  (process.env.NODE_ENV === "development" ? "dev-secret-change-me" : undefined);

if (!tokenSecret) {
  throw new Error("AUTH_SECRET or LOCAL_AUTH_SECRET is required for signing auth cookies.");
}

const base64Url = (input: Buffer) =>
  input
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const base64UrlToBuffer = (value: string) => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  return Buffer.from(padded, "base64");
};

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hashBuffer = scryptSync(password, salt, 64);
  return { salt, hash: hashBuffer.toString("hex") };
}

export function validatePassword(password: string, salt: string, expectedHash: string) {
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  if (expected.length !== derived.length) return false;
  return timingSafeEqual(derived, expected);
}

export function signSession(payload: Omit<TokenPayload, "exp">, ttlSeconds = DEFAULT_TTL_SECONDS) {
  const header = { alg: "HS256", typ: "JWT" };
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const fullPayload = { ...payload, exp };

  const headerEncoded = base64Url(Buffer.from(JSON.stringify(header)));
  const payloadEncoded = base64Url(Buffer.from(JSON.stringify(fullPayload)));
  const data = `${headerEncoded}.${payloadEncoded}`;

  const signature = createHmac("sha256", tokenSecret).update(data).digest();
  const signatureEncoded = base64Url(signature);

  return `${data}.${signatureEncoded}`;
}

export function verifySession(token: string): TokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [header, payload, signature] = parts;
  const data = `${header}.${payload}`;
  const expectedSig = createHmac("sha256", tokenSecret).update(data).digest();
  const providedSig = base64UrlToBuffer(signature);

  if (expectedSig.length !== providedSig.length || !timingSafeEqual(expectedSig, providedSig)) {
    return null;
  }

  try {
    const parsedPayload = JSON.parse(base64UrlToBuffer(payload).toString("utf8")) as TokenPayload;
    if (parsedPayload.exp && parsedPayload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsedPayload;
  } catch (err) {
    console.error("Failed to parse auth token", err);
    return null;
  }
}
