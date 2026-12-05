import { NextRequest, NextResponse } from "next/server";
import { getPackages } from "@/lib/queries";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category") ?? undefined;
  const destination = searchParams.get("destination") ?? undefined;
  const q = searchParams.get("q") ?? undefined;

  const result = await getPackages({ category, destination, q });
  return NextResponse.json(result);
}
