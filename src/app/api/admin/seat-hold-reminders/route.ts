import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import {
  getSeatHoldReminderConfig,
  getSeatHoldReminderLogs,
  upsertSeatHoldReminderConfig,
} from "@/lib/seat-hold-reminder-server";

const reminderConfigSchema = z.object({
  autoEnabled: z.boolean(),
  triggerHoursBefore: z
    .array(z.coerce.number().int().min(1).max(23))
    .default([10, 5, 2]),
  emailSubject: z
    .string()
    .trim()
    .min(3, "Email subject is required.")
    .max(240),
  emailBody: z
    .string()
    .trim()
    .min(10, "Email body is required.")
    .max(15000),
});

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [config, logs] = await Promise.all([
    getSeatHoldReminderConfig(),
    getSeatHoldReminderLogs(),
  ]);

  return NextResponse.json({ ok: true, config, logs });
}

export async function PATCH(request: NextRequest) {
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

  const parsed = reminderConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid reminder configuration.",
      },
      { status: 400 }
    );
  }

  try {
    const config = await upsertSeatHoldReminderConfig(parsed.data);
    return NextResponse.json({ ok: true, config });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to save reminder settings.",
      },
      { status: 500 }
    );
  }
}
