import crypto from "node:crypto";

export type OtpPurpose = "hold-seats" | "inquire";

interface OtpChallengePayload {
  type: "otp_challenge";
  email: string;
  purpose: OtpPurpose;
  otpHash: string;
  exp: number;
}

interface EmailVerifiedPayload {
  type: "email_verified";
  email: string;
  purpose: OtpPurpose;
  verifiedAt: number;
  exp: number;
}

function getOtpSecret(): string {
  const base =
    process.env.OTP_SECRET ||
    process.env.ADMIN_SECRET ||
    process.env.DATABASE_URL ||
    "elegant-journeys-otp-secret";
  return crypto.createHash("sha256").update(`otp:${base}`).digest("hex");
}

function hashOtp(otp: string): string {
  return crypto
    .createHmac("sha256", getOtpSecret())
    .update(`code:${otp.trim()}`)
    .digest("hex");
}

function signPayload(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getOtpSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifySignedPayload<T>(token: string): T | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, providedSig] = token.split(".", 2);
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getOtpSecret())
    .update(encoded)
    .digest("base64url");

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    return JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as T;
  } catch {
    return null;
  }
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function createOtpChallengeToken(
  email: string,
  purpose: OtpPurpose,
  otp: string,
  ttlMs = 10 * 60 * 1000
): string {
  const payload: OtpChallengePayload = {
    type: "otp_challenge",
    email: email.trim().toLowerCase(),
    purpose,
    otpHash: hashOtp(otp),
    exp: Date.now() + ttlMs,
  };
  return signPayload(payload);
}

export function createEmailVerifiedToken(
  email: string,
  purpose: OtpPurpose,
  ttlMs = 60 * 60 * 1000
): string {
  const payload: EmailVerifiedPayload = {
    type: "email_verified",
    email: email.trim().toLowerCase(),
    purpose,
    verifiedAt: Date.now(),
    exp: Date.now() + ttlMs,
  };
  return signPayload(payload);
}

export function verifyOtpChallengeToken(
  challengeToken: string,
  email: string,
  purpose: OtpPurpose,
  otpInput: string
):
  | { ok: true; verifiedToken: string }
  | { ok: false; error: string } {
  const payload = verifySignedPayload<OtpChallengePayload>(challengeToken);
  if (!payload || payload.type !== "otp_challenge") {
    return { ok: false, error: "Invalid OTP session. Please request a new code." };
  }
  if (!payload.exp || Date.now() > payload.exp) {
    return { ok: false, error: "This OTP has expired. Please request a new code." };
  }
  if (payload.email !== email.trim().toLowerCase()) {
    return {
      ok: false,
      error: "Email address changed. Please request a new OTP for this email.",
    };
  }
  if (payload.purpose !== purpose) {
    return { ok: false, error: "OTP purpose mismatch. Please request a new code." };
  }

  const providedHash = Buffer.from(hashOtp(otpInput), "utf8");
  const expectedHash = Buffer.from(payload.otpHash, "utf8");
  if (
    providedHash.length !== expectedHash.length ||
    !crypto.timingSafeEqual(providedHash, expectedHash)
  ) {
    return { ok: false, error: "Incorrect OTP code. Please check and try again." };
  }

  return {
    ok: true,
    verifiedToken: createEmailVerifiedToken(email, purpose),
  };
}

export function verifyEmailVerifiedToken(
  verifiedToken: string | null | undefined,
  email: string,
  expectedPurpose?: OtpPurpose
): { ok: true } | { ok: false; error: string } {
  if (!verifiedToken) {
    return {
      ok: false,
      error: "Please verify your email address with an OTP before submitting.",
    };
  }

  const payload = verifySignedPayload<EmailVerifiedPayload>(verifiedToken);
  if (!payload || payload.type !== "email_verified") {
    return {
      ok: false,
      error: "Email verification is invalid. Please verify your email with an OTP.",
    };
  }
  if (!payload.exp || Date.now() > payload.exp) {
    return {
      ok: false,
      error: "Your email verification expired. Please verify with a new OTP.",
    };
  }
  if (payload.email !== email.trim().toLowerCase()) {
    return {
      ok: false,
      error: "The submitted email differs from the verified email. Please re-verify via OTP.",
    };
  }
  if (expectedPurpose && payload.purpose !== expectedPurpose) {
    return {
      ok: false,
      error: "Email verification does not match this form. Please verify again.",
    };
  }

  return { ok: true };
}
