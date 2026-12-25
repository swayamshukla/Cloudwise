import { NextResponse } from "next/server";
import { getDashboardSummary } from "@/lib/scenarios-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await getDashboardSummary();
  return NextResponse.json({
    success: true,
    ...data,
  });
}
