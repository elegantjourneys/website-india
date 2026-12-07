import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import {
  getCommissionRule,
  upsertCommissionRule,
} from "@/lib/commission-server";

const conditionSchema = z.object({
  id: z.string().trim().min(1),
  minPrice: z.number().int().min(0).max(100000000),
  maxPrice: z.number().int().min(0).max(100000000).nullable(),
  type: z.enum(["FLAT", "PERCENT"]),
  value: z.number().min(0).max(10000000),
});

const commissionSchema = z.object({
  enabled: z.boolean(),
  mode: z.enum(["CONDITIONS", "TIERED", "PERCENT", "FLAT"]),
  thresholdAmount: z.number().int().min(0).max(10000000),
  percentRate: z.number().min(0).max(100),
  flatAmount: z.number().int().min(0).max(1000000),
  conditions: z.array(conditionSchema).max(30).optional(),
});

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const rule = await getCommissionRule();
    return NextResponse.json({ ok: true, rule });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to load commission rule.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = commissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid commission rule settings." },
      { status: 400 }
    );
  }

  try {
    const rule = await upsertCommissionRule(parsed.data);
    revalidatePath("/", "layout");
    return NextResponse.json({ ok: true, rule });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to persist commission rule.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return PATCH(request);
}
