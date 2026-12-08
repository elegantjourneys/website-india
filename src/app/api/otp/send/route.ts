import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createOtpChallengeToken,
  generateOtpCode,
} from "@/lib/email-otp";
import { buildOtpVerificationEmail } from "@/lib/email-templates";
import { isMailerConfigured, sendMail } from "@/lib/mailer";

const sendOtpSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  purpose: z.enum(["hold-seats", "inquire"]),
  fullName: z.string().trim().max(120).optional(),
});

const globalForOtpRate = globalThis as unknown as {
  otpCooldown?: Map<string, number>;
};

const COOLDOWN_MS = 15 * 1000;

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = sendOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Please enter a valid email address.",
      },
      { status: 400 }
    );
  }

  if (!isMailerConfigured()) {
    return NextResponse.json(
      { error: "Email service is not configured on the server." },
      { status: 503 }
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const key = `${parsed.data.purpose}:${normalizedEmail}`;
  if (!globalForOtpRate.otpCooldown) {
    globalForOtpRate.otpCooldown = new Map<string, number>();
  }

  const lastSentAt = globalForOtpRate.otpCooldown.get(key) ?? 0;
  const elapsed = Date.now() - lastSentAt;
  if (elapsed < COOLDOWN_MS) {
    const waitSec = Math.ceil((COOLDOWN_MS - elapsed) / 1000);
    return NextResponse.json(
      {
        error: `Please wait ${waitSec}s before requesting another OTP code.`,
      },
      { status: 429 }
    );
  }

  const otp = generateOtpCode();
  const challengeToken = createOtpChallengeToken(
    normalizedEmail,
    parsed.data.purpose,
    otp
  );

  try {
    const mail = buildOtpVerificationEmail({
      fullName: parsed.data.fullName,
      otp,
      purpose: parsed.data.purpose,
      expiresMinutes: 10,
    });

    await sendMail({
      to: normalizedEmail,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    });

    globalForOtpRate.otpCooldown.set(key, Date.now());

    return NextResponse.json({
      ok: true,
      challengeToken,
      expiresInSeconds: 600,
    });
  } catch (error) {
    console.error("Failed to send OTP email:", error);
    return NextResponse.json(
      {
        error:
          "Unable to send verification email right now. Please check your email address and try again.",
      },
      { status: 502 }
    );
  }
}
