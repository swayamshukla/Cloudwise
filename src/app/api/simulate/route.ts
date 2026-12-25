import { NextResponse } from "next/server";
import { formatZodError, parseBoundedJson } from "@/lib/api-utils";
import { runElasticitySimulation } from "@/lib/elasticity-engine";
import { elasticityInputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const parsedBody = await parseBoundedJson(request);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validation = elasticityInputSchema.safeParse(parsedBody.data);
  if (!validation.success) {
    return NextResponse.json(
      { success: false, ...formatZodError(validation.error) },
      { status: 400 }
    );
  }

  try {
    const simulation = runElasticitySimulation(validation.data);
    return NextResponse.json({ success: true, simulation });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Simulation failed.";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
