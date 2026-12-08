import {
  formatTravellerSummaryLine,
  type BookingSelectionSnapshot,
} from "@/lib/package-pricing";

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInr(amount: number | null | undefined): string {
  if (amount == null || !Number.isFinite(amount)) return "—";
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

function renderKeyValueRows(
  rows: Array<{ label: string; value: string | null | undefined; highlight?: boolean }>
): string {
  return rows
    .filter((r) => r.value !== null && r.value !== undefined && r.value !== "")
    .map(
      (r, idx) => `
      <tr>
        <td style="padding:10px 14px;border-bottom:1px solid #EFEAE0;font-size:12px;font-weight:600;color:#64748B;width:38%;vertical-align:top;${
          idx % 2 === 0 ? "background-color:#FCFAF6;" : "background-color:#FFFFFF;"
        }">${escapeHtml(r.label)}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #EFEAE0;font-size:13px;font-weight:${
          r.highlight ? "700" : "500"
        };color:${r.highlight ? "#1E3250" : "#1E293B"};vertical-align:top;${
        idx % 2 === 0 ? "background-color:#FCFAF6;" : "background-color:#FFFFFF;"
      }">${escapeHtml(r.value)}</td>
      </tr>`
    )
    .join("");
}

function renderEmailLayout({
  preheader,
  eyebrow,
  title,
  subtitle,
  bodyHtml,
  footerNote,
}: {
  preheader: string;
  eyebrow: string;
  title: string;
  subtitle?: string;
  bodyHtml: string;
  footerNote?: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F1EA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1E293B;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(
    preheader
  )}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F4F1EA;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:620px;background-color:#FFFFFF;border:1px solid #E5DEC9;border-radius:18px;overflow:hidden;box-shadow:0 12px 30px rgba(15,23,42,0.08);">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#1E3250 0%,#101E34 100%);background-color:#1E3250;padding:28px 30px;text-align:left;border-bottom:3px solid #B4833E;">
              <div style="font-size:11px;font-weight:700;letter-spacing:2.4px;text-transform:uppercase;color:#E2B96F;">ELEGANT JOURNEYS</div>
              <div style="margin-top:8px;font-size:11px;font-weight:600;letter-spacing:1.4px;text-transform:uppercase;color:#CBD5E1;">${escapeHtml(
                eyebrow
              )}</div>
              <h1 style="margin:6px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.25;font-weight:600;color:#FFFFFF;">${escapeHtml(
                title
              )}</h1>
              ${
                subtitle
                  ? `<p style="margin:8px 0 0;font-size:13px;line-height:1.5;color:#E2E8F0;">${escapeHtml(
                      subtitle
                    )}</p>`
                  : ""
              }
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:28px 30px;font-size:14px;line-height:1.6;color:#334155;">
              ${bodyHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#FAF8F3;border-top:1px solid #EAE3D2;padding:20px 30px;font-size:12px;line-height:1.6;color:#64748B;">
              ${
                footerNote
                  ? `<p style="margin:0 0 10px;color:#475569;">${escapeHtml(
                      footerNote
                    )}</p>`
                  : ""
              }
              <p style="margin:0;">
                <strong style="color:#1E3250;">ELEGANT JOURNEYS</strong> · Luxury Travel Concierge<br/>
                Email: <a href="mailto:sales@elegantjourneys.in" style="color:#8F6327;text-decoration:none;font-weight:600;">sales@elegantjourneys.in</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildOtpVerificationEmail({
  fullName,
  otp,
  purpose,
  expiresMinutes = 10,
}: {
  fullName?: string;
  otp: string;
  purpose: "hold-seats" | "inquire";
  expiresMinutes?: number;
}): { subject: string; html: string; text: string } {
  const greetingName = fullName?.trim() ? fullName.trim() : "Guest";
  const actionLabel =
    purpose === "hold-seats"
      ? "24-Hour Seat Hold Request"
      : "Bespoke Concierge Inquiry";

  const subject = `${otp} is your ELEGANT JOURNEYS verification code`;

  const bodyHtml = `
    <p style="margin:0 0 14px;">Dear <strong style="color:#1E3250;">${escapeHtml(
      greetingName
    )}</strong>,</p>
    <p style="margin:0 0 20px;">
      Please enter the one-time verification code below to confirm your email address for your <strong>${escapeHtml(
        actionLabel
      )}</strong> with ELEGANT JOURNEYS.
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 22px;">
      <tr>
        <td align="center" style="background-color:#FAF6EE;border:1.5px dashed #B4833E;border-radius:14px;padding:22px 16px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#8F6327;">Verification OTP Code</div>
          <div style="margin-top:8px;font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:700;letter-spacing:8px;color:#1E3250;">${escapeHtml(
            otp
          )}</div>
          <div style="margin-top:8px;font-size:12px;color:#64748B;">Valid for ${expiresMinutes} minutes</div>
        </td>
      </tr>
    </table>

    <p style="margin:0;font-size:12px;color:#64748B;">
      If you did not request this verification code, you may safely ignore this email. Never share your OTP with anyone.
    </p>
  `;

  const html = renderEmailLayout({
    preheader: `Your ELEGANT JOURNEYS OTP code is ${otp}`,
    eyebrow: "Email Verification",
    title: "Verify Your Email Address",
    subtitle: actionLabel,
    bodyHtml,
    footerNote: `This verification code expires in ${expiresMinutes} minutes.`,
  });

  const text = [
    `ELEGANT JOURNEYS — Email Verification`,
    ``,
    `Dear ${greetingName},`,
    ``,
    `Your one-time verification code (OTP) for your ${actionLabel} is: ${otp}`,
    ``,
    `This code is valid for ${expiresMinutes} minutes.`,
    `If you did not request this code, please ignore this email.`,
    ``,
    `Support: sales@elegantjourneys.in`,
  ].join("\n");

  return { subject, html, text };
}

export interface SubmissionEmailDetails {
  isSeatHold: boolean;
  referenceCode: string;
  fullName: string;
  email: string;
  phone: string | null;
  packageTitle: string | null;
  destinationName: string | null;
  selectedPlan: string | null;
  selectedCity: string | null;
  travelDate: string | null;
  durationDays: number | null;
  guestsCount: number;
  budgetTier: string;
  travelStyle: string | null;
  notes: string | null;
  upiRef: string | null;
  holdAmountInr: number | null;
  submittedAtIst: string;
  pricing?: {
    basePricePerGuest: number;
    commissionAmount: number;
    finalPricePerGuest: number;
    appliedLabel: string;
  } | null;
  bookingSummary?: BookingSelectionSnapshot | null;
  adminDashboardUrl?: string;
}

function renderBookingQuoteHtml(b: BookingSelectionSnapshot): string {
  const perAdultWithFlight = b.perAdultPrice + b.flightAddOnPerPax;
  const travellerRows = renderKeyValueRows([
    { label: `Adults (Min ${b.minPax})`, value: String(b.adults) },
    { label: `Child with bed (${b.childWbLabel})`, value: String(b.childWb) },
    { label: `Child no bed (${b.childWobLabel})`, value: String(b.childWob) },
    { label: "Infants (Up to 2 yrs)", value: String(b.infants) },
    {
      label: `Optional Add-ons (${b.availableAddonsCount})`,
      value:
        b.selectedAddons.length > 0
          ? b.selectedAddons
              .map(
                (a) =>
                  `${a.title} (+${formatInr(a.pricePerPerson)}/pax = ${formatInr(
                    a.totalCost
                  )})`
              )
              .join(", ")
          : "None selected",
    },
    ...(b.totalFlightTransferCost > 0
      ? [
          {
            label: `Connecting Flight (${b.departureCity || ""})`,
            value: `${formatInr(b.flightAddOnPerPax)} × ${b.payingGuests} = ${formatInr(
              b.totalFlightTransferCost
            )}`,
          },
        ]
      : []),
    ...(b.totalCabCost > 0
      ? [
          {
            label: `Connecting Cab (${b.cabVehicle === "xl" ? "XL" : "Sedan"} × ${
              b.numCabs
            })`,
            value: formatInr(b.totalCabCost),
          },
        ]
      : []),
  ]);

  return `
    <div style="margin-top:20px;">
      <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#8F6327;margin-bottom:8px;">
        Travellers, Add-ons &amp; Quoted Package Summary
      </div>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #E5DEC9;border-radius:12px;overflow:hidden;border-collapse:separate;">
        ${travellerRows}
      </table>

      <div style="margin-top:12px;background-color:#FAF6EE;border:1px solid #E7DEC9;border-radius:12px;padding:16px 18px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="font-size:13px;font-weight:600;color:#334155;">
              ${escapeHtml(b.planName)} · ${escapeHtml(
    formatTravellerSummaryLine(b)
  )}
            </td>
            <td align="right" style="font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:700;color:#1E3250;">
              ${escapeHtml(formatInr(b.totalPackageCost))}
            </td>
          </tr>
        </table>
        <div style="margin-top:6px;font-size:12px;color:#475569;">
          ${escapeHtml(formatInr(perAdultWithFlight))} per adult · <strong style="color:#1E3250;">${
    b.flightsIncluded ? "Flights included" : "Flights not included"
  }</strong>
        </div>
        <div style="margin-top:4px;font-size:11.5px;font-weight:600;color:#64748B;">
          ${escapeHtml(b.taxNote)}
        </div>
      </div>
    </div>
  `;
}

function renderBookingQuoteText(b: BookingSelectionSnapshot): string[] {
  const perAdultWithFlight = b.perAdultPrice + b.flightAddOnPerPax;
  return [
    ``,
    `TRAVELLERS & QUOTE BREAKDOWN`,
    `Adults (Min ${b.minPax}): ${b.adults}`,
    `Child with bed (${b.childWbLabel}): ${b.childWb}`,
    `Child no bed (${b.childWobLabel}): ${b.childWob}`,
    `Infants (Up to 2 yrs): ${b.infants}`,
    `Optional Add-ons (${b.availableAddonsCount}): ${
      b.selectedAddons.length > 0
        ? b.selectedAddons
            .map((a) => `${a.title} (+${formatInr(a.pricePerPerson)}/pax)`)
            .join(", ")
        : "None selected"
    }`,
    `${b.planName} · ${formatTravellerSummaryLine(b)}: ${formatInr(
      b.totalPackageCost
    )}`,
    `${formatInr(perAdultWithFlight)} per adult · ${
      b.flightsIncluded ? "Flights included" : "Flights not included"
    }`,
    b.taxNote,
  ];
}

export function buildUserConfirmationEmail(
  details: SubmissionEmailDetails
): { subject: string; html: string; text: string } {
  const titleText = details.isSeatHold
    ? "24-Hour Seat Hold Received"
    : "Bespoke Concierge Inquiry Received";

  const subject = details.isSeatHold
    ? `Seat Hold Received (${details.referenceCode}) · ${
        details.packageTitle || "ELEGANT JOURNEYS"
      }`
    : `Inquiry Confirmed (${details.referenceCode}) · ELEGANT JOURNEYS`;

  const rowsHtml = renderKeyValueRows([
    { label: "Reference Code", value: details.referenceCode, highlight: true },
    { label: "Journey / Package", value: details.packageTitle || "Custom Bespoke Route" },
    { label: "Destination", value: details.destinationName },
    { label: "Selected Plan", value: details.selectedPlan },
    { label: "Departure City", value: details.selectedCity },
    { label: "Travel Date", value: details.travelDate || "Flexible / To be finalized" },
    {
      label: "Duration",
      value: details.durationDays
        ? `${Math.max(1, details.durationDays - 1)} Nights / ${details.durationDays} Days`
        : null,
    },
    {
      label: details.isSeatHold ? "Seats Requested" : "Guests",
      value: `${details.guestsCount} ${details.guestsCount === 1 ? "Guest" : "Guests"}`,
    },
    ...(details.isSeatHold
      ? [
          {
            label: "24h Hold Deposit",
            value:
              details.holdAmountInr != null
                ? `${formatInr(details.holdAmountInr)} (₹1,000 × ${details.guestsCount})`
                : details.budgetTier,
            highlight: true,
          },
          { label: "UPI / UTR Reference", value: details.upiRef, highlight: true },
        ]
      : [
          { label: "Investment Tier", value: details.budgetTier },
          { label: "Travel Style", value: details.travelStyle },
        ]),
    ...(details.pricing
      ? [
          {
            label: "Indicative Fare / Guest",
            value: `${formatInr(details.pricing.finalPricePerGuest)}`,
          },
        ]
      : []),
  ]);

  const nextStepsHtml = details.isSeatHold
    ? `<div style="margin-top:20px;background-color:#ECFDF5;border:1px solid #A7F3D0;border-radius:12px;padding:14px 16px;font-size:12.5px;color:#065F46;">
         <strong style="display:block;margin-bottom:4px;color:#064E3B;">What happens next?</strong>
         Our finance &amp; concierge team will verify your UPI reference (<strong>${escapeHtml(
           details.upiRef || "Pending"
         )}</strong>) and confirm your 24-hour seat lock. Your ₹1,000/seat deposit is 100% adjusted toward your final booking within 24 hours.
       </div>`
    : `<div style="margin-top:20px;background-color:#EFF6FF;border:1px solid #BFDBFE;border-radius:12px;padding:14px 16px;font-size:12.5px;color:#1E3A8A;">
         <strong style="display:block;margin-bottom:4px;color:#1E3250;">What happens next?</strong>
         A dedicated ELEGANT JOURNEYS travel specialist is reviewing your request and will share a tailored itinerary &amp; live availability within 24 hours.
       </div>`;

  const bodyHtml = `
    <p style="margin:0 0 12px;">Dear <strong style="color:#1E3250;">${escapeHtml(
      details.fullName
    )}</strong>,</p>
    <p style="margin:0 0 18px;">
      Thank you for choosing <strong>ELEGANT JOURNEYS</strong>. We have verified your email address and recorded your ${
        details.isSeatHold ? "24-hour seat hold submission" : "concierge inquiry"
      } under dossier <strong style="color:#1E3250;">${escapeHtml(
    details.referenceCode
  )}</strong>.
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #E5DEC9;border-radius:12px;overflow:hidden;border-collapse:separate;">
      ${rowsHtml}
    </table>

    ${details.bookingSummary ? renderBookingQuoteHtml(details.bookingSummary) : ""}

    ${
      details.notes && !details.isSeatHold
        ? `<div style="margin-top:16px;background-color:#FAF9F6;border:1px solid #EAE5DC;border-radius:10px;padding:12px 14px;font-size:12.5px;color:#475569;">
             <strong style="display:block;margin-bottom:4px;color:#1E3250;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Your Notes</strong>
             ${escapeHtml(details.notes)}
           </div>`
        : ""
    }

    ${nextStepsHtml}
  `;

  const html = renderEmailLayout({
    preheader: `${titleText} — Reference ${details.referenceCode}`,
    eyebrow: details.isSeatHold ? "24-Hour Seat Hold Confirmation" : "Concierge Dossier",
    title: titleText,
    subtitle: `Reference Code: ${details.referenceCode}`,
    bodyHtml,
    footerNote: `Need immediate assistance? Reply directly to this email or write to sales@elegantjourneys.in quoting ${details.referenceCode}.`,
  });

  const text = [
    `ELEGANT JOURNEYS — ${titleText}`,
    `Reference Code: ${details.referenceCode}`,
    ``,
    `Dear ${details.fullName},`,
    `Thank you. Your ${
      details.isSeatHold ? "24-hour seat hold request" : "concierge inquiry"
    } has been recorded.`,
    ``,
    `Package: ${details.packageTitle || "Custom Bespoke Route"}`,
    details.destinationName ? `Destination: ${details.destinationName}` : null,
    details.selectedPlan ? `Plan: ${details.selectedPlan}` : null,
    details.selectedCity ? `Departure City: ${details.selectedCity}` : null,
    `Travel Date: ${details.travelDate || "Flexible"}`,
    `Guests / Seats: ${details.guestsCount}`,
    details.isSeatHold && details.holdAmountInr != null
      ? `Hold Deposit: ${formatInr(details.holdAmountInr)}`
      : `Investment Tier: ${details.budgetTier}`,
    details.upiRef ? `UPI Reference: ${details.upiRef}` : null,
    details.pricing
      ? `Indicative Fare / Guest: ${formatInr(details.pricing.finalPricePerGuest)}`
      : null,
    ...(details.bookingSummary
      ? renderBookingQuoteText(details.bookingSummary)
      : []),
    ``,
    `For assistance, write to sales@elegantjourneys.in quoting ${details.referenceCode}.`,
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, html, text };
}

export function buildAdminNotificationEmail(
  details: SubmissionEmailDetails
): { subject: string; html: string; text: string } {
  const kindLabel = details.isSeatHold ? "24h Seat Hold" : "Concierge Lead";
  const subject = `[${kindLabel}] ${details.referenceCode} · ${details.fullName} — ${
    details.packageTitle || details.destinationName || "Custom Request"
  }`;

  const guestRows = renderKeyValueRows([
    { label: "Request Type", value: kindLabel, highlight: true },
    { label: "Reference Code", value: details.referenceCode, highlight: true },
    { label: "Guest Name", value: details.fullName, highlight: true },
    { label: "Email (OTP Verified)", value: `${details.email} ✓` },
    { label: "Phone / WhatsApp", value: details.phone || "Not provided" },
    { label: "Submitted At (IST)", value: details.submittedAtIst },
  ]);

  const tripRows = renderKeyValueRows([
    { label: "Package", value: details.packageTitle || "Custom Bespoke Route", highlight: true },
    { label: "Destination", value: details.destinationName },
    { label: "Selected Plan", value: details.selectedPlan },
    { label: "Departure City", value: details.selectedCity },
    { label: "Travel Date", value: details.travelDate || "Not specified" },
    {
      label: "Duration",
      value: details.durationDays
        ? `${Math.max(1, details.durationDays - 1)}N / ${details.durationDays}D`
        : null,
    },
    { label: "Guests / Seats", value: String(details.guestsCount) },
    { label: "Tier / Deposit Type", value: details.budgetTier },
    { label: "Travel Style", value: details.travelStyle },
    ...(details.isSeatHold
      ? [
          {
            label: "Hold Deposit Paid",
            value:
              details.holdAmountInr != null
                ? formatInr(details.holdAmountInr)
                : null,
            highlight: true,
          },
          { label: "UPI / UTR Reference", value: details.upiRef, highlight: true },
        ]
      : []),
  ]);

  const pricingBlock = details.pricing
    ? `
      <div style="margin-top:20px;">
        <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#8F6327;margin-bottom:8px;">
          Captured Pricing Snapshot (${escapeHtml(details.pricing.appliedLabel)})
        </div>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #A7F3D0;border-radius:12px;overflow:hidden;border-collapse:separate;">
          <tr>
            <td width="33%" align="center" style="background-color:#FFFFFF;padding:12px;border-right:1px solid #E2E8F0;">
              <div style="font-size:10px;text-transform:uppercase;color:#64748B;font-weight:700;">Base Price</div>
              <div style="margin-top:4px;font-size:16px;font-weight:700;color:#1E293B;">${escapeHtml(
                formatInr(details.pricing.basePricePerGuest)
              )}</div>
            </td>
            <td width="33%" align="center" style="background-color:#FFFBEB;padding:12px;border-right:1px solid #FDE68A;">
              <div style="font-size:10px;text-transform:uppercase;color:#92400E;font-weight:700;">Commission</div>
              <div style="margin-top:4px;font-size:16px;font-weight:700;color:#B45309;">+${escapeHtml(
                formatInr(details.pricing.commissionAmount)
              )}</div>
            </td>
            <td width="34%" align="center" style="background-color:#059669;padding:12px;color:#FFFFFF;">
              <div style="font-size:10px;text-transform:uppercase;color:#D1FAE5;font-weight:700;">Final Selling Price</div>
              <div style="margin-top:4px;font-size:16px;font-weight:700;color:#FFFFFF;">${escapeHtml(
                formatInr(details.pricing.finalPricePerGuest)
              )}</div>
            </td>
          </tr>
        </table>
      </div>`
    : "";

  const bodyHtml = `
    <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#8F6327;margin-bottom:8px;">
      Guest Contact &amp; Lead Info
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #E5DEC9;border-radius:12px;overflow:hidden;border-collapse:separate;">
      ${guestRows}
    </table>

    <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#8F6327;margin:20px 0 8px;">
      Package &amp; Booking Details
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #E5DEC9;border-radius:12px;overflow:hidden;border-collapse:separate;">
      ${tripRows}
    </table>

    ${details.bookingSummary ? renderBookingQuoteHtml(details.bookingSummary) : ""}

    ${pricingBlock}

    ${
      details.notes
        ? `<div style="margin-top:18px;background-color:#FAF9F6;border:1px solid #E2E8F0;border-radius:12px;padding:14px 16px;">
             <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#475569;margin-bottom:6px;">Submitted Notes &amp; Breakdown</div>
             <div style="font-size:13px;line-height:1.55;color:#1E293B;white-space:pre-line;">${escapeHtml(
               details.notes
             )}</div>
           </div>`
        : ""
    }

    ${
      details.adminDashboardUrl
        ? `<div style="margin-top:24px;text-align:center;">
             <a href="${escapeHtml(
               details.adminDashboardUrl
             )}" style="display:inline-block;background-color:#1E3250;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;padding:12px 24px;border-radius:999px;">
               Open Admin Dashboard
             </a>
           </div>`
        : ""
    }
  `;

  const html = renderEmailLayout({
    preheader: `${kindLabel} ${details.referenceCode} from ${details.fullName}`,
    eyebrow: `Admin Alert · ${kindLabel}`,
    title: `New ${kindLabel}: ${details.referenceCode}`,
    subtitle: `From ${details.fullName} (${details.email})`,
    bodyHtml,
    footerNote: "Guest email was verified via OTP before submission.",
  });

  const text = [
    `ADMIN ALERT — ${kindLabel} (${details.referenceCode})`,
    `Submitted At (IST): ${details.submittedAtIst}`,
    ``,
    `GUEST DETAILS`,
    `Name: ${details.fullName}`,
    `Email (OTP Verified): ${details.email}`,
    `Phone: ${details.phone || "Not provided"}`,
    ``,
    `BOOKING / INQUIRY DETAILS`,
    `Package: ${details.packageTitle || "Custom Bespoke Route"}`,
    details.destinationName ? `Destination: ${details.destinationName}` : null,
    details.selectedPlan ? `Plan: ${details.selectedPlan}` : null,
    details.selectedCity ? `City: ${details.selectedCity}` : null,
    `Travel Date: ${details.travelDate || "Not specified"}`,
    `Duration: ${details.durationDays ? `${details.durationDays}D` : "—"}`,
    `Guests / Seats: ${details.guestsCount}`,
    `Tier / Type: ${details.budgetTier}`,
    details.upiRef ? `UPI Ref: ${details.upiRef}` : null,
    details.holdAmountInr != null
      ? `Hold Deposit: ${formatInr(details.holdAmountInr)}`
      : null,
    details.pricing
      ? `Pricing Snapshot: Base ${formatInr(
          details.pricing.basePricePerGuest
        )} + Commission ${formatInr(
          details.pricing.commissionAmount
        )} = Selling ${formatInr(details.pricing.finalPricePerGuest)} (${
          details.pricing.appliedLabel
        })`
      : null,
    ...(details.bookingSummary
      ? renderBookingQuoteText(details.bookingSummary)
      : []),
    details.notes ? `\nNotes:\n${details.notes}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, html, text };
}
