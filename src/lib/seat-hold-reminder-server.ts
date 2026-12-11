import { prisma } from "@/lib/prisma";
import { isMailerConfigured, sendMail } from "@/lib/mailer";
import {
  computeSeatHoldExpiry,
  DEFAULT_SEAT_HOLD_REMINDER_CONFIG,
  isSeatHoldRecord,
  renderSeatHoldReminderEmail,
  type SeatHoldReminderConfigDTO,
  type SeatHoldReminderLogDTO,
} from "@/lib/seat-hold-reminder";

interface RawConfigRow {
  id: string;
  autoEnabled: boolean;
  triggerHoursBefore: number[] | null;
  emailSubject: string;
  emailBody: string;
  updatedAt: Date | string;
}

interface RawLogRow {
  id: string;
  inquiryId: string;
  milestoneHours: number;
  sentType: string;
  recipientEmail: string;
  sentAt: Date | string;
}

export async function ensureSeatHoldReminderTables() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "SeatHoldReminderConfig" (
      "id" TEXT PRIMARY KEY,
      "autoEnabled" BOOLEAN NOT NULL DEFAULT false,
      "triggerHoursBefore" INTEGER[] NOT NULL DEFAULT ARRAY[10, 5, 2]::INTEGER[],
      "emailSubject" TEXT NOT NULL,
      "emailBody" TEXT NOT NULL,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "SeatHoldReminderLog" (
      "id" TEXT PRIMARY KEY,
      "inquiryId" TEXT NOT NULL,
      "milestoneHours" INTEGER NOT NULL DEFAULT 0,
      "sentType" TEXT NOT NULL DEFAULT 'MANUAL',
      "recipientEmail" TEXT NOT NULL,
      "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "SeatHoldReminderLog_inquiryId_idx"
    ON "SeatHoldReminderLog" ("inquiryId")
  `);
}

export async function getSeatHoldReminderConfig(): Promise<SeatHoldReminderConfigDTO> {
  try {
    const rows = await prisma.$queryRaw<RawConfigRow[]>`
      SELECT "id", "autoEnabled", "triggerHoursBefore", "emailSubject", "emailBody", "updatedAt"
      FROM "SeatHoldReminderConfig"
      WHERE "id" = 'default'
      LIMIT 1
    `;
    const row = rows[0];
    if (!row) return DEFAULT_SEAT_HOLD_REMINDER_CONFIG;
    return {
      id: row.id,
      autoEnabled: Boolean(row.autoEnabled),
      triggerHoursBefore: Array.isArray(row.triggerHoursBefore)
        ? row.triggerHoursBefore
            .map(Number)
            .filter((h) => Number.isInteger(h) && h >= 1 && h <= 23)
            .sort((a, b) => b - a)
        : [10, 5, 2],
      emailSubject:
        row.emailSubject || DEFAULT_SEAT_HOLD_REMINDER_CONFIG.emailSubject,
      emailBody: row.emailBody || DEFAULT_SEAT_HOLD_REMINDER_CONFIG.emailBody,
      updatedAt:
        row.updatedAt instanceof Date
          ? row.updatedAt.toISOString()
          : new Date(row.updatedAt).toISOString(),
    };
  } catch {
    return DEFAULT_SEAT_HOLD_REMINDER_CONFIG;
  }
}

export async function upsertSeatHoldReminderConfig(input: {
  autoEnabled: boolean;
  triggerHoursBefore: number[];
  emailSubject: string;
  emailBody: string;
}): Promise<SeatHoldReminderConfigDTO> {
  await ensureSeatHoldReminderTables();

  const cleanHours = Array.from(
    new Set(
      input.triggerHoursBefore.filter(
        (h) => Number.isInteger(h) && h >= 1 && h <= 23
      )
    )
  ).sort((a, b) => b - a);

  await prisma.$executeRaw`
    INSERT INTO "SeatHoldReminderConfig" (
      "id", "autoEnabled", "triggerHoursBefore", "emailSubject", "emailBody", "updatedAt"
    )
    VALUES (
      'default',
      ${input.autoEnabled},
      ${cleanHours}::INTEGER[],
      ${input.emailSubject},
      ${input.emailBody},
      NOW()
    )
    ON CONFLICT ("id")
    DO UPDATE SET
      "autoEnabled" = EXCLUDED."autoEnabled",
      "triggerHoursBefore" = EXCLUDED."triggerHoursBefore",
      "emailSubject" = EXCLUDED."emailSubject",
      "emailBody" = EXCLUDED."emailBody",
      "updatedAt" = NOW()
  `;

  return getSeatHoldReminderConfig();
}

export async function getSeatHoldReminderLogs(): Promise<SeatHoldReminderLogDTO[]> {
  try {
    const rows = await prisma.$queryRaw<RawLogRow[]>`
      SELECT "id", "inquiryId", "milestoneHours", "sentType", "recipientEmail", "sentAt"
      FROM "SeatHoldReminderLog"
      ORDER BY "sentAt" DESC
      LIMIT 500
    `;
    return rows.map((r) => ({
      id: r.id,
      inquiryId: r.inquiryId,
      milestoneHours: Number(r.milestoneHours) || 0,
      sentType: r.sentType === "AUTO" ? "AUTO" : "MANUAL",
      recipientEmail: r.recipientEmail,
      sentAt:
        r.sentAt instanceof Date
          ? r.sentAt.toISOString()
          : new Date(r.sentAt).toISOString(),
    }));
  } catch {
    return [];
  }
}

async function recordReminderLog(input: {
  inquiryId: string;
  milestoneHours: number;
  sentType: "AUTO" | "MANUAL";
  recipientEmail: string;
}): Promise<SeatHoldReminderLogDTO> {
  await ensureSeatHoldReminderTables();
  const id = `shr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  await prisma.$executeRaw`
    INSERT INTO "SeatHoldReminderLog" (
      "id", "inquiryId", "milestoneHours", "sentType", "recipientEmail", "sentAt"
    )
    VALUES (
      ${id},
      ${input.inquiryId},
      ${input.milestoneHours},
      ${input.sentType},
      ${input.recipientEmail},
      NOW()
    )
  `;
  return {
    id,
    inquiryId: input.inquiryId,
    milestoneHours: input.milestoneHours,
    sentType: input.sentType,
    recipientEmail: input.recipientEmail,
    sentAt: new Date().toISOString(),
  };
}

export async function sendManualSeatHoldReminder(
  inquiryId: string
): Promise<{ ok: true; log: SeatHoldReminderLogDTO } | { ok: false; error: string }> {
  if (!isMailerConfigured()) {
    return {
      ok: false,
      error: "SMTP mailer is not configured on this server.",
    };
  }

  const inquiry = await prisma.inquiry.findUnique({
    where: { id: inquiryId },
    include: { package: { select: { title: true } } },
  });
  if (!inquiry) {
    return { ok: false, error: "Inquiry / Seat Hold not found." };
  }

  const config = await getSeatHoldReminderConfig();
  const expiry = computeSeatHoldExpiry(inquiry.createdAt.toISOString());
  const mail = renderSeatHoldReminderEmail({
    config,
    fullName: inquiry.fullName,
    referenceCode: inquiry.referenceCode,
    packageTitle: inquiry.package?.title ?? "Curated Luxury Departure",
    hoursLeft: expiry.hoursLeftLabel,
    expiresAt: expiry.expiresAtLabel,
    travelDate: inquiry.travelDate ?? "Flexible",
    guestsCount: inquiry.guestsCount,
  });

  await sendMail({
    to: inquiry.email,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
  });

  const log = await recordReminderLog({
    inquiryId: inquiry.id,
    milestoneHours: 0,
    sentType: "MANUAL",
    recipientEmail: inquiry.email,
  });

  return { ok: true, log };
}

export async function processAutoSeatHoldReminders(): Promise<{
  checked: number;
  sent: number;
  skippedReason?: string;
  logs: SeatHoldReminderLogDTO[];
}> {
  const config = await getSeatHoldReminderConfig();
  if (!config.autoEnabled) {
    return { checked: 0, sent: 0, skippedReason: "Auto-reminders are paused.", logs: [] };
  }
  if (config.triggerHoursBefore.length === 0) {
    return { checked: 0, sent: 0, skippedReason: "No reminder hours selected.", logs: [] };
  }
  if (!isMailerConfigured()) {
    return { checked: 0, sent: 0, skippedReason: "SMTP mailer not configured.", logs: [] };
  }

  await ensureSeatHoldReminderTables();
  const nowMs = Date.now();
  const cutoffDate = new Date(nowMs - 24 * 60 * 60 * 1000);

  const candidates = await prisma.inquiry.findMany({
    where: {
      createdAt: { gte: cutoffDate },
      status: { notIn: ["CONFIRMED", "ARCHIVED"] },
    },
    include: { package: { select: { title: true } } },
    orderBy: { createdAt: "asc" },
  });

  const seatHolds = candidates.filter((c) =>
    isSeatHoldRecord(c.budgetTier, c.travelStyle)
  );
  if (seatHolds.length === 0) {
    return { checked: 0, sent: 0, logs: [] };
  }

  const existingLogs = await getSeatHoldReminderLogs();
  const sentSet = new Set(
    existingLogs
      .filter((l) => l.sentType === "AUTO")
      .map((l) => `${l.inquiryId}:${l.milestoneHours}`)
  );

  // Sort milestones descending [10, 5, 2]
  const milestonesDesc = [...config.triggerHoursBefore].sort((a, b) => b - a);
  const newLogs: SeatHoldReminderLogDTO[] = [];

  for (const hold of seatHolds) {
    const expiry = computeSeatHoldExpiry(hold.createdAt.toISOString(), nowMs);
    if (expiry.isExpired) continue;

    // Pick the tightest reached milestone (e.g. if 4.5h left, 5h is the active milestone)
    const reachedMilestones = milestonesDesc.filter(
      (h) => expiry.remainingHoursExact <= h
    );
    const targetMilestone = reachedMilestones[reachedMilestones.length - 1];
    if (!targetMilestone) continue;

    const key = `${hold.id}:${targetMilestone}`;
    if (sentSet.has(key)) continue;

    const mail = renderSeatHoldReminderEmail({
      config,
      fullName: hold.fullName,
      referenceCode: hold.referenceCode,
      packageTitle: hold.package?.title ?? "Curated Luxury Departure",
      hoursLeft: expiry.hoursLeftLabel,
      expiresAt: expiry.expiresAtLabel,
      travelDate: hold.travelDate ?? "Flexible",
      guestsCount: hold.guestsCount,
    });

    try {
      await sendMail({
        to: hold.email,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      });
      const log = await recordReminderLog({
        inquiryId: hold.id,
        milestoneHours: targetMilestone,
        sentType: "AUTO",
        recipientEmail: hold.email,
      });
      sentSet.add(key);
      newLogs.push(log);
    } catch {
      // Continue processing remaining holds if one recipient fails
    }
  }

  return {
    checked: seatHolds.length,
    sent: newLogs.length,
    logs: newLogs,
  };
}
