import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const destinationSchema = z.object({
  name: z.string().trim().min(2, "Destination name is required.").max(120),
  slug: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v ? v.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "") : "")),
  region: z.string().trim().min(2, "Region is required.").max(120),
  tagline: z.string().trim().min(2, "Tagline is required.").max(240),
  description: z.string().trim().min(10, "Description must be at least 10 characters.").max(3000),
  heroImage: z.string().trim().min(1, "Hero image URL is required.").max(2000),
  bestSeason: z.string().trim().min(2, "Best season is required.").max(120),
  featured: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await prisma.destination.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      packages: { select: { pricePerGuest: true } },
    },
  });

  return NextResponse.json({
    ok: true,
    destinations: rows.map((d) => ({
      id: d.id,
      slug: d.slug,
      name: d.name,
      region: d.region,
      tagline: d.tagline,
      description: d.description,
      heroImage: d.heroImage,
      bestSeason: d.bestSeason,
      featured: d.featured,
      sortOrder: d.sortOrder,
      packageCount: d.packages.length,
      startingPrice:
        d.packages.length > 0
          ? Math.min(...d.packages.map((p) => p.pricePerGuest))
          : 0,
    })),
  });
}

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

  const parsed = destinationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid destination fields." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const slug = d.slug || slugifyName(d.name);
  if (!slug) {
    return NextResponse.json({ error: "Could not derive a valid slug." }, { status: 400 });
  }

  try {
    const created = await prisma.destination.create({
      data: {
        slug,
        name: d.name,
        region: d.region,
        tagline: d.tagline,
        description: d.description,
        heroImage: d.heroImage,
        bestSeason: d.bestSeason,
        featured: d.featured,
        sortOrder: d.sortOrder,
      },
    });

    revalidatePath("/");
    revalidatePath("/destinations");
    revalidatePath("/admin");

    return NextResponse.json(
      {
        ok: true,
        destination: {
          ...created,
          packageCount: 0,
          startingPrice: 0,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to create destination.";
    if (/unique constraint/i.test(msg)) {
      return NextResponse.json(
        { error: `A destination with slug "${slug}" already exists.` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
