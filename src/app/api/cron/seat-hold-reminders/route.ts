import { NextRequest, NextResponse } from "next/server";
import { processAutoSeatHoldReminders } from "@/lib/seat-hold-reminder-server";

function isAuthorizedCron(request: NextRequest): boolean {
  const expected =
    process.env.CRON_SECRET?.trim() ||
    process.env.ADMIN_SESSION_SECRET?.trim();
  if (!expected) return false;

  const authHeader = request.headers.get("authorization") || "";
  const bearer = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const querySecret = request.nextUrl.searchParams.get("secret")?.trim() || "";
  return bearer === expected || querySecret === expected;
}

async function handleCron(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await processAutoSeatHoldReminders();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to run seat hold reminder cron.",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return handleCron(request);
}

export async function POST(request: NextRequest) {
  return handleCron(request);
}
