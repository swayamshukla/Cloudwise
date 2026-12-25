import { NextResponse } from "next/server";
import { CLOUD_CONFIG } from "@/config/cloud-config";

export const dynamic = "force-dynamic";

/**
 * Mandatory GET /health endpoint.
 * Returns ONLY environment-sourced roll number, problem number, and commit SHA.
 * Never hardcodes personal student details and never exposes secrets.
 */
export async function GET() {
  const rollNo = process.env.ROLL_NO?.trim() || "UNSET";
  const commit =
    process.env.COMMIT_SHA?.trim() ||
    process.env.VERCEL_GIT_COMMIT_SHA?.trim() ||
    "LOCAL_DEV";

  return NextResponse.json(
    {
      roll_no: rollNo,
      problem: CLOUD_CONFIG.app.problemNumber,
      commit,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
