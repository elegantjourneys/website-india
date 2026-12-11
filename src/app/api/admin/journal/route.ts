import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const journalSchema = z.object({
  title: z.string().trim().min(3, "Article title is required.").max(200),
  slug: z
    .string()
    .trim()
    .max(180)
    .optional()
    .transform((v) => (v ? v.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "") : "")),
  excerpt: z.string().trim().min(10, "Excerpt must be at least 10 characters.").max(600),
  content: z.string().trim().min(20, "Article content must be at least 20 characters.").max(12000),
  category: z.string().trim().min(2, "Category is required.").max(80),
  readTime: z.string().trim().min(2, "Read time is required.").max(40),
  coverImage: z.string().trim().min(1, "Cover image URL is required.").max(2000),
  authorName: z.string().trim().min(2, "Author name is required.").max(120),
  authorRole: z.string().trim().min(2, "Author role is required.").max(120),
});

function slugifyTitle(title: string): string {
  return title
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

  const rows = await prisma.journalArticle.findMany({
    orderBy: { publishedAt: "desc" },
  });

  return NextResponse.json({
    ok: true,
    articles: rows.map((a) => ({
      ...a,
      publishedAt: a.publishedAt.toISOString(),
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

  const parsed = journalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid journal article fields." },
      { status: 400 }
    );
  }

  const a = parsed.data;
  const slug = a.slug || slugifyTitle(a.title);
  if (!slug) {
    return NextResponse.json({ error: "Could not derive a valid slug." }, { status: 400 });
  }

  try {
    const created = await prisma.journalArticle.create({
      data: {
        slug,
        title: a.title,
        excerpt: a.excerpt,
        content: a.content,
        category: a.category,
        readTime: a.readTime,
        coverImage: a.coverImage,
        authorName: a.authorName,
        authorRole: a.authorRole,
      },
    });

    revalidatePath("/");
    revalidatePath("/journal");
    revalidatePath("/admin");

    return NextResponse.json(
      {
        ok: true,
        article: {
          ...created,
          publishedAt: created.publishedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to create article.";
    if (/unique constraint/i.test(msg)) {
      return NextResponse.json(
        { error: `An article with slug "${slug}" already exists.` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
