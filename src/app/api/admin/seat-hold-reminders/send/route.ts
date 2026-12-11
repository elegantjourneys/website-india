import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import {
  processAutoSeatHoldReminders,
  sendManualSeatHoldReminder,
} from "@/lib/seat-hold-reminder-server";

const sendSchema = z.union([
  z.object({
    inquiryId: z.string().trim().min(1),
    runAuto: z.literal(false).optional(),
  }),
  z.object({
    runAuto: z.literal(true),
  }),
]);

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = sendSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Specify inquiryId or runAuto: true." },
      { status: 400 }
    );
  }

  try {
    if ("runAuto" in parsed.data && parsed.data.runAuto) {
      const result = await processAutoSeatHoldReminders();
      return NextResponse.json({ ok: true, ...result });
    }

    const { inquiryId } = parsed.data as { inquiryId: string };
    const result = await sendManualSeatHoldReminder(inquiryId);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true, log: result.log });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to send reminder.",
      },
      { status: 500 }
    );
  }
}
