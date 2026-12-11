import { isHtmlContent, sanitizeRichHtml, stripHtmlTags } from "@/lib/rich-text";

export interface SeatHoldReminderConfigDTO {
  id: string;
  autoEnabled: boolean;
  triggerHoursBefore: number[]; // e.g. [10, 5, 2]
  emailSubject: string;
  emailBody: string;
  updatedAt: string;
}

export interface SeatHoldReminderLogDTO {
  id: string;
  inquiryId: string;
  milestoneHours: number; // 10, 5, 2 for auto; 0 for manual
  sentType: "AUTO" | "MANUAL";
  recipientEmail: string;
  sentAt: string;
}

export const REMINDER_HOUR_OPTIONS = [10, 5, 2] as const;

export const REMINDER_PLACEHOLDERS = [
  { key: "{{fullName}}", desc: "Guest full name" },
  { key: "{{referenceCode}}", desc: "Hold reference code" },
  { key: "{{packageTitle}}", desc: "Package title" },
  { key: "{{hoursLeft}}", desc: "Hours remaining" },
  { key: "{{expiresAt}}", desc: "Hold expiry date & time (IST)" },
  { key: "{{travelDate}}", desc: "Departure date" },
  { key: "{{guestsCount}}", desc: "Travellers count" },
] as const;

export const DEFAULT_SEAT_HOLD_REMINDER_CONFIG: SeatHoldReminderConfigDTO = {
  id: "default",
  autoEnabled: false,
  triggerHoursBefore: [10, 5, 2],
  emailSubject:
    "Reminder: Your 24h Seat Hold ({{referenceCode}}) expires in {{hoursLeft}} — ELEGANT JOURNEYS",
  emailBody: `<p>Dear {{fullName}},</p>
<p>This is a friendly reminder that your <strong>24-hour priority seat hold</strong> for <strong>{{packageTitle}}</strong> (Reference: <strong>{{referenceCode}}</strong>) is scheduled to expire in <strong>{{hoursLeft}}</strong> (at <strong>{{expiresAt}}</strong>).</p>
<p>To lock in your seats and avoid automatic release back to live inventory, please reply to this email or contact our concierge desk at <a href="mailto:sales@elegantjourneys.in">sales@elegantjourneys.in</a>.</p>
<p>Warm regards,<br/><strong>ELEGANT JOURNEYS Concierge</strong></p>`,
  updatedAt: new Date(0).toISOString(),
};

export function isSeatHoldRecord(
  budgetTier: string,
  travelStyle?: string | null
): boolean {
  return /seat hold/i.test(`${budgetTier} ${travelStyle ?? ""}`);
}

export function computeSeatHoldExpiry(
  createdAtIso: string,
  nowMs: number = Date.now()
): {
  expiresAtMs: number;
  expiresAtLabel: string;
  remainingMs: number;
  remainingHoursExact: number;
  hoursLeftLabel: string;
  isExpired: boolean;
} {
  const createdMs = new Date(createdAtIso).getTime();
  const expiresAtMs = createdMs + 24 * 60 * 60 * 1000;
  const remainingMs = expiresAtMs - nowMs;
  const remainingHoursExact = remainingMs / (60 * 60 * 1000);
  const isExpired = remainingMs <= 0;

  let hoursLeftLabel = "Expired";
  if (!isExpired) {
    const hrs = Math.floor(remainingMs / (60 * 60 * 1000));
    const mins = Math.floor((remainingMs % (60 * 60 * 1000)) / (60 * 1000));
    hoursLeftLabel = hrs > 0 ? `${hrs}h ${mins}m` : `${Math.max(1, mins)}m`;
  }

  const expiresAtLabel = new Date(expiresAtMs).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }) + " IST";

  return {
    expiresAtMs,
    expiresAtLabel,
    remainingMs,
    remainingHoursExact,
    hoursLeftLabel,
    isExpired,
  };
}

export function renderSeatHoldReminderEmail(params: {
  config: SeatHoldReminderConfigDTO;
  fullName: string;
  referenceCode: string;
  packageTitle: string;
  hoursLeft: string;
  expiresAt: string;
  travelDate: string;
  guestsCount: number;
}): { subject: string; html: string; text: string } {
  const vars: Record<string, string> = {
    "{{fullName}}": params.fullName,
    "{{referenceCode}}": params.referenceCode,
    "{{packageTitle}}": params.packageTitle,
    "{{hoursLeft}}": params.hoursLeft,
    "{{expiresAt}}": params.expiresAt,
    "{{travelDate}}": params.travelDate || "Flexible",
    "{{guestsCount}}": String(params.guestsCount),
  };

  const replaceVars = (str: string) => {
    let out = str;
    for (const [token, val] of Object.entries(vars)) {
      out = out.split(token).join(val);
    }
    return out;
  };

  const subject = replaceVars(params.config.emailSubject);
  const rawBody = replaceVars(params.config.emailBody);
  const formattedBodyHtml = isHtmlContent(rawBody)
    ? sanitizeRichHtml(rawBody)
    : `<p style="white-space:pre-line;margin:0 0 12px 0;">${rawBody
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")}</p>`;

  const html = `
<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background:#F5F7FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
    <div style="max-width:620px;margin:24px auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E5DEC9;box-shadow:0 8px 24px rgba(16,28,48,0.08);">
      <div style="background:linear-gradient(135deg,#1E3250,#101C30);padding:24px 28px;color:#FFFFFF;">
        <div style="font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#E2B96F;font-weight:700;">
          ELEGANT JOURNEYS · 24H SEAT HOLD REMINDER
        </div>
        <h1 style="margin:8px 0 0 0;font-size:22px;font-weight:600;color:#FFFFFF;">
          ${params.packageTitle}
        </h1>
      </div>

      <div style="padding:24px 28px;">
        <div style="margin-bottom:20px;padding:14px 16px;border-radius:12px;background:#FFFBEB;border:1px solid #FDE68A;">
          <div style="font-size:12px;color:#92400E;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;">
            Hold Reference: ${params.referenceCode} · Remaining Time: ${params.hoursLeft}
          </div>
          <div style="margin-top:4px;font-size:12px;color:#78350F;">
            Hold Expires: <strong>${params.expiresAt}</strong> · Departure: <strong>${params.travelDate || "Flexible"}</strong> · Guests: <strong>${params.guestsCount}</strong>
          </div>
        </div>

        <div style="font-size:14px;line-height:1.65;color:#1F2937;">
          ${formattedBodyHtml}
        </div>
      </div>

      <div style="padding:16px 28px;background:#F8FAFC;border-top:1px solid #E5E7EB;font-size:12px;color:#64748B;">
        ELEGANT JOURNEYS · Concierge Desk: <a href="mailto:sales@elegantjourneys.in" style="color:#1E3250;font-weight:600;">sales@elegantjourneys.in</a>
      </div>
    </div>
  </body>
</html>`.trim();

  const text = `${subject}\n\nHold Reference: ${params.referenceCode}\nPackage: ${params.packageTitle}\nRemaining Time: ${params.hoursLeft} (Expires: ${params.expiresAt})\n\n${stripHtmlTags(rawBody)}\n\nELEGANT JOURNEYS · sales@elegantjourneys.in`;

  return { subject, html, text };
}
