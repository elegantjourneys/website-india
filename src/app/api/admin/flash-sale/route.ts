import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import {
  getFlashSaleRule,
  upsertFlashSaleRule,
} from "@/lib/flash-sale-server";

const flashSaleSchema = z.object({
  enabled: z.boolean(),
  title: z.string().trim().min(1).max(180),
  subtitle: z.string().trim().max(400).default(""),
  badgeText: z.string().trim().min(1).max(60).default("FLASH SALE"),
  bannerImage: z
    .string()
    .trim()
    .min(1)
    .max(2000)
    .default("/images/flash-sale-banner.jpg"),
  discountType: z.enum(["PERCENT", "FLAT"]),
  discountValue: z.coerce.number().min(0).max(500000),
  scheduleMode: z.enum(["ALWAYS", "DATE_RANGE", "WEEKLY_WINDOW"]),
  daysOfWeek: z.array(z.coerce.number().int().min(0).max(6)).default([0]),
  startTime: z
    .string()
    .trim()
    .regex(/^\d{1,2}:\d{2}$/, "Invalid start time (HH:MM)")
    .default("18:00"),
  endTime: z
    .string()
    .trim()
    .regex(/^\d{1,2}:\d{2}$/, "Invalid end time (HH:MM)")
    .default("20:00"),
  startAt: z.string().nullable().optional(),
  endAt: z.string().nullable().optional(),
  showUpcomingTeaser: z.boolean().default(false),
  targetScope: z.enum(["ALL", "SELECTED"]).default("ALL"),
  packageSlugs: z.array(z.string().trim()).default([]),
});

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const flashSale = await getFlashSaleRule();
    return NextResponse.json({ ok: true, flashSale });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load flash sale.",
      },
      { status: 500 }
    );
  }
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
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const parsed = flashSaleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid flash sale payload.",
      },
      { status: 400 }
    );
  }

  const d = parsed.data;
  if (d.discountType === "PERCENT" && d.discountValue > 90) {
    return NextResponse.json(
      { error: "Percentage discount cannot exceed 90%." },
      { status: 400 }
    );
  }

  try {
    const flashSale = await upsertFlashSaleRule({
      ...d,
      startAt: d.startAt ?? null,
      endAt: d.endAt ?? null,
    });

    try {
      revalidatePath("/", "layout");
      revalidatePath("/journeys");
      revalidatePath("/destinations");
      revalidatePath("/admin");
    } catch {
      // ignore revalidation errors
    }

    return NextResponse.json({ ok: true, flashSale });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to save flash sale.",
      },
      { status: 500 }
    );
  }
}
