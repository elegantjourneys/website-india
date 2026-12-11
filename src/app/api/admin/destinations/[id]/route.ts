import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const updateDestinationSchema = z.object({
  name: z.string().trim().min(2, "Destination name is required.").max(120),
  slug: z
    .string()
    .trim()
    .min(2, "Slug is required.")
    .max(120)
    .transform((v) => v.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "")),
  region: z.string().trim().min(2, "Region is required.").max(120),
  tagline: z.string().trim().min(2, "Tagline is required.").max(240),
  description: z.string().trim().min(10, "Description must be at least 10 characters.").max(3000),
  heroImage: z.string().trim().min(1, "Hero image URL is required.").max(2000),
  bestSeason: z.string().trim().min(2, "Best season is required.").max(120),
  featured: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = updateDestinationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid destination fields." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  try {
    const updated = await prisma.destination.update({
      where: { id },
      data: {
        name: d.name,
        slug: d.slug,
        region: d.region,
        tagline: d.tagline,
        description: d.description,
        heroImage: d.heroImage,
        bestSeason: d.bestSeason,
        featured: d.featured,
        sortOrder: d.sortOrder,
      },
      include: {
        packages: { select: { pricePerGuest: true } },
      },
    });

    revalidatePath("/");
    revalidatePath("/destinations");
    revalidatePath("/admin");

    return NextResponse.json({
      ok: true,
      destination: {
        id: updated.id,
        slug: updated.slug,
        name: updated.name,
        region: updated.region,
        tagline: updated.tagline,
        description: updated.description,
        heroImage: updated.heroImage,
        bestSeason: updated.bestSeason,
        featured: updated.featured,
        sortOrder: updated.sortOrder,
        packageCount: updated.packages.length,
        startingPrice:
          updated.packages.length > 0
            ? Math.min(...updated.packages.map((p) => p.pricePerGuest))
            : 0,
      },
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to update destination.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  const existing = await prisma.destination.findUnique({
    where: { id },
    include: { _count: { select: { packages: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Destination not found." }, { status: 404 });
  }
  if (existing._count.packages > 0) {
    return NextResponse.json(
      {
        error: `Cannot delete "${existing.name}" because ${existing._count.packages} package(s) are linked to it.`,
      },
      { status: 409 }
    );
  }

  await prisma.destination.delete({ where: { id } });
  revalidatePath("/");
  revalidatePath("/destinations");
  revalidatePath("/admin");

  return NextResponse.json({ ok: true });
}
