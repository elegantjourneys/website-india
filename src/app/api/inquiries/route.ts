import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const inquirySchema = z.object({
  fullName: z.string().trim().min(2, "Please provide your full name."),
  email: z.string().trim().email("Please enter a valid email address."),
  phone: z.string().trim().optional().nullable(),
  packageSlug: z.string().trim().optional().nullable(),
  destinationSlug: z.string().trim().optional().nullable(),
  travelDate: z.string().trim().optional().nullable(),
  durationDays: z.coerce.number().int().min(2).max(45).optional().nullable(),
  guestsCount: z.coerce.number().int().min(1).max(24).default(2),
  budgetTier: z.string().trim().min(2, "Please choose a preferred investment tier."),
  travelStyle: z.string().trim().optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

function generateReferenceCode(): string {
  const year = new Date().getFullYear();
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `EI-${year}-${digits}`;
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = inquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please review the highlighted inquiry fields.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;

  try {
    let packageId: string | null = null;
    if (data.packageSlug) {
      const pkg = await prisma.package.findUnique({
        where: { slug: data.packageSlug },
        select: { id: true },
      });
      packageId = pkg?.id ?? null;
    }

    const inquiry = await prisma.inquiry.create({
      data: {
        referenceCode: generateReferenceCode(),
        fullName: data.fullName,
        email: data.email,
        phone: data.phone || null,
        packageId,
        destinationSlug: data.destinationSlug || null,
        travelDate: data.travelDate || null,
        durationDays: data.durationDays ?? null,
        guestsCount: data.guestsCount,
        budgetTier: data.budgetTier,
        travelStyle: data.travelStyle || null,
        notes: data.notes || null,
        status: "NEW",
      },
      select: {
        id: true,
        referenceCode: true,
        fullName: true,
        email: true,
        status: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ inquiry }, { status: 201 });
  } catch (error) {
    console.error("Failed to save inquiry in PostgreSQL:", error);
    return NextResponse.json(
      {
        error:
          "PostgreSQL database is not connected yet. Set DATABASE_URL in .env and run `npm run db:push` to store concierge inquiries.",
      },
      { status: 503 }
    );
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const ref = searchParams.get("ref")?.trim().toUpperCase();

  if (!ref) {
    return NextResponse.json(
      { error: "Provide a concierge reference code (?ref=EI-2026-XXXX)." },
      { status: 400 }
    );
  }

  try {
    const inquiry = await prisma.inquiry.findUnique({
      where: { referenceCode: ref },
      select: {
        referenceCode: true,
        fullName: true,
        destinationSlug: true,
        travelDate: true,
        durationDays: true,
        guestsCount: true,
        budgetTier: true,
        travelStyle: true,
        status: true,
        createdAt: true,
        package: { select: { title: true, slug: true } },
      },
    });

    if (!inquiry) {
      return NextResponse.json(
        { error: `No concierge request found for reference ${ref}.` },
        { status: 404 }
      );
    }

    return NextResponse.json({ inquiry });
  } catch {
    return NextResponse.json(
      { error: "PostgreSQL database connection unavailable." },
      { status: 503 }
    );
  }
}
