import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_EXT_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

const ALLOWED_EXTS = new Set(["jpg", "jpeg", "png", "webp", "avif"]);

function sanitizeSlug(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "image"
  );
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart form data with an image file." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  const rawPrefix = String(formData.get("prefix") ?? "package");

  if (!file || !(file instanceof File)) {
    return NextResponse.json(
      { error: "No image file provided." },
      { status: 400 }
    );
  }

  if (file.size <= 0) {
    return NextResponse.json(
      { error: "Uploaded file is empty." },
      { status: 400 }
    );
  }

  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: "Image is too large. Maximum allowed size is 5 MB." },
      { status: 400 }
    );
  }

  const extFromName = path
    .extname(file.name || "")
    .replace(/^\./, "")
    .toLowerCase();
  const ext =
    MIME_EXT_MAP[file.type.toLowerCase()] ||
    (ALLOWED_EXTS.has(extFromName)
      ? extFromName === "jpeg"
        ? "jpg"
        : extFromName
      : "");

  if (!ext) {
    return NextResponse.json(
      {
        error:
          "Unsupported image format. Please upload JPG, PNG, WebP, or AVIF.",
      },
      { status: 400 }
    );
  }

  try {
    const uploadDir = path.join(process.cwd(), "public", "images", "uploads");
    await fs.mkdir(uploadDir, { recursive: true });

    const safePrefix = sanitizeSlug(rawPrefix);
    const stamp = Date.now().toString(36);
    const rand = crypto.randomBytes(4).toString("hex");
    const filename = `${safePrefix}-${stamp}-${rand}.${ext}`;

    const bytes = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(uploadDir, filename), bytes);

    return NextResponse.json({
      ok: true,
      url: `/api/media/uploads/${filename}`,
      filename,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to save image.",
      },
      { status: 500 }
    );
  }
}
