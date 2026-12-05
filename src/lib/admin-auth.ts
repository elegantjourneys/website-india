import crypto from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "ej_admin_session";

export interface AdminSession {
  email: string;
  name: string;
  role: "admin";
  exp: number;
}

function getSigningSecret(): string {
  const base =
    process.env.ADMIN_SECRET ||
    process.env.DATABASE_URL ||
    "elegant-journeys-local-admin-secret";
  return crypto.createHash("sha256").update(base).digest("hex");
}

export function getConfiguredAdminCredentials(): {
  email: string;
  password: string;
} {
  return {
    email: (
      process.env.ADMIN_EMAIL || "admin@elegantjourneys.travel"
    ).toLowerCase(),
    password: process.env.ADMIN_PASSWORD || "Admin@123",
  };
}

export function verifyAdminCredentials(
  emailInput: string,
  passwordInput: string
): boolean {
  const { email, password } = getConfiguredAdminCredentials();
  const normalizedEmail = emailInput.trim().toLowerCase();
  if (normalizedEmail !== email) return false;

  const expectedBuf = Buffer.from(password, "utf8");
  const actualBuf = Buffer.from(passwordInput, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function signSessionToken(session: AdminSession): string {
  const payload = Buffer.from(JSON.stringify(session), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined | null
): AdminSession | null {
  if (!token || !token.includes(".")) return null;
  const [payload, providedSig] = token.split(".", 2);
  if (!payload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as AdminSession;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
