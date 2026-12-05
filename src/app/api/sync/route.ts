import { NextRequest, NextResponse } from "next/server";
import {
  syncSinglePackage,
  syncTrustedGetaways,
} from "@/lib/sync-trustedgetaways";
import { getSyncDashboardSnapshot } from "@/lib/sync-queries";

export async function GET() {
  try {
    const snapshot = await getSyncDashboardSnapshot();
    return NextResponse.json(snapshot);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load sync data",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const secret = process.env.SYNC_SECRET;
  if (secret) {
    const provided = request.headers.get("x-sync-secret");
    if (provided !== secret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  let identifier: string | null = null;
  try {
    const raw = await request.text();
    if (raw.trim()) {
      const body = JSON.parse(raw) as {
        packageSlug?: string;
        externalId?: string;
      };
      identifier =
        body.packageSlug?.trim() || body.externalId?.trim() || null;
    }
  } catch {
    // empty or non-JSON body defaults to full catalog sync
  }

  try {
    const result = identifier
      ? await syncSinglePackage(identifier)
      : await syncTrustedGetaways();
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Package sync failed. Check Chrome/network access.",
      },
      { status: 500 }
    );
  }
}
