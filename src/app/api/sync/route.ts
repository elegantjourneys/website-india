import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/admin-auth";
import {
  syncSinglePackage,
  syncTrustedGetaways,
  type SyncProgressEvent,
  type SyncResult,
} from "@/lib/sync-trustedgetaways";
import { getSyncDashboardSnapshot } from "@/lib/sync-queries";

function revalidateSyncedPaths(result: SyncResult) {
  try {
    revalidatePath("/", "layout");
    revalidatePath("/sync");
    revalidatePath("/destinations");
    for (const slug of result.updatedSlugs ?? []) {
      revalidatePath(`/journeys/${slug}`);
      revalidatePath(`/departure/${slug}`);
    }
    if (result.packageSlug) {
      revalidatePath(`/journeys/${result.packageSlug}`);
      revalidatePath(`/departure/${result.packageSlug}`);
    }
  } catch {
    // Ignore revalidation errors outside Next request stores
  }
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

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
  const session = await getAdminSession();
  const secret = process.env.SYNC_SECRET;
  const provided = request.headers.get("x-sync-secret");
  const hasSecretAuth = Boolean(secret && provided === secret);

  if (!session && !hasSecretAuth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let identifier: string | null = null;
  let streamMode = false;
  try {
    const raw = await request.text();
    if (raw.trim()) {
      const body = JSON.parse(raw) as {
        packageSlug?: string;
        externalId?: string;
        stream?: boolean;
      };
      identifier =
        body.packageSlug?.trim() || body.externalId?.trim() || null;
      streamMode = Boolean(body.stream);
    }
  } catch {
    // empty or non-JSON body defaults to full catalog sync
  }

  if (streamMode) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: SyncProgressEvent) => {
          try {
            controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
          } catch {
            // Stream closed by client
          }
        };

        try {
          const result = identifier
            ? await syncSinglePackage(identifier, send)
            : await syncTrustedGetaways(send);
          revalidateSyncedPaths(result);
        } catch (error) {
          send({
            type: "error",
            stage: "error",
            message:
              error instanceof Error
                ? error.message
                : "Package sync failed. Check Chrome/network access.",
            current: 0,
            total: 0,
            percent: 100,
          });
        } finally {
          try {
            controller.close();
          } catch {
            // already closed
          }
        }
      },
    });

    return new NextResponse(stream, {
      status: 200,
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  }

  try {
    const result = identifier
      ? await syncSinglePackage(identifier)
      : await syncTrustedGetaways();
    revalidateSyncedPaths(result);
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
