import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const [destinations, packages, inquiries] = await Promise.all([
      prisma.destination.count(),
      prisma.package.count(),
      prisma.inquiry.count(),
    ]);

    return NextResponse.json({
      ok: true,
      database: "postgresql",
      connected: true,
      counts: { destinations, packages, inquiries },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        database: "postgresql",
        connected: false,
        message:
          error instanceof Error
            ? error.message
            : "PostgreSQL connection unavailable",
      },
      { status: 503 }
    );
  }
}
