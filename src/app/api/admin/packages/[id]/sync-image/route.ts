import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { syncPackageImagesOnly } from "@/lib/sync-trustedgetaways";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const result = await syncPackageImagesOnly(id);
    const updated = await prisma.package.findFirst({
      where: { OR: [{ id }, { slug: id }] },
      select: { slug: true },
    });

    try {
      revalidatePath("/", "layout");
      revalidatePath("/journeys");
      revalidatePath("/destinations");
      if (updated?.slug) {
        revalidatePath(`/journeys/${updated.slug}`);
        revalidatePath(`/departure/${updated.slug}`);
      }
      revalidatePath("/admin");
    } catch {
      // ignore revalidation errors
    }

    return NextResponse.json({
      ok: true,
      heroImage: result.heroImage,
      galleryImages: result.galleryImages,
      sourceImageUrl: result.sourceImageUrl,
      heroImageLocked: Boolean(result.detailData?.heroImageLocked),
      downloadedCount: result.downloadedCount,
      message: result.message,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to sync package image.",
      },
      { status: 500 }
    );
  }
}
