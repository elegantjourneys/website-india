import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const updateJournalSchema = z.object({
  title: z.string().trim().min(3, "Article title is required.").max(200),
  slug: z
    .string()
    .trim()
    .min(2, "Slug is required.")
    .max(180)
    .transform((v) => v.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "")),
  excerpt: z.string().trim().min(10, "Excerpt must be at least 10 characters.").max(600),
  content: z.string().trim().min(20, "Article content must be at least 20 characters.").max(12000),
  category: z.string().trim().min(2, "Category is required.").max(80),
  readTime: z.string().trim().min(2, "Read time is required.").max(40),
  coverImage: z.string().trim().min(1, "Cover image URL is required.").max(2000),
  authorName: z.string().trim().min(2, "Author name is required.").max(120),
  authorRole: z.string().trim().min(2, "Author role is required.").max(120),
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

  const parsed = updateJournalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid journal article fields." },
      { status: 400 }
    );
  }

  const a = parsed.data;
  try {
    const updated = await prisma.journalArticle.update({
      where: { id },
      data: {
        slug: a.slug,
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

    return NextResponse.json({
      ok: true,
      article: {
        ...updated,
        publishedAt: updated.publishedAt.toISOString(),
      },
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to update article.";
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
  await prisma.journalArticle.delete({ where: { id } });

  revalidatePath("/");
  revalidatePath("/journal");
  revalidatePath("/admin");

  return NextResponse.json({ ok: true });
}
