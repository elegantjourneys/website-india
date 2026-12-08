import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyOtpChallengeToken } from "@/lib/email-otp";

const verifyOtpSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  purpose: z.enum(["hold-seats", "inquire"]),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Please enter the 6-digit verification code."),
  challengeToken: z.string().trim().min(10, "Missing OTP challenge token."),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = verifyOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Please enter a valid 6-digit OTP.",
      },
      { status: 400 }
    );
  }

  const result = verifyOtpChallengeToken(
    parsed.data.challengeToken,
    parsed.data.email,
    parsed.data.purpose,
    parsed.data.otp
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    verifiedToken: result.verifiedToken,
  });
}
