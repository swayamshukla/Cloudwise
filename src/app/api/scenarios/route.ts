import { NextResponse } from "next/server";
import { formatZodError, parseBoundedJson } from "@/lib/api-utils";
import { classifyDatabaseError, getPrismaClient, isDatabaseConfigured } from "@/lib/prisma";
import {
  buildScenarioPersistencePayload,
  listScenariosFromDb,
  mapScenarioRow,
} from "@/lib/scenarios-service";
import { normalizeWorkloadInput, workloadInputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await listScenariosFromDb();
  if (!result.ok) {
    return NextResponse.json(
      {
        success: false,
        code: result.code,
        error: result.message,
      },
      { status: result.status }
    );
  }

  return NextResponse.json({
    success: true,
    count: result.scenarios.length,
    scenarios: result.scenarios,
  });
}

export async function POST(request: Request) {
  const parsedBody = await parseBoundedJson(request);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validation = workloadInputSchema.safeParse(parsedBody.data);
  if (!validation.success) {
    return NextResponse.json(
      {
        success: false,
        ...formatZodError(validation.error),
      },
      { status: 400 }
    );
  }

  if (!isDatabaseConfigured()) {
    const err = classifyDatabaseError(null);
    return NextResponse.json(
      { success: false, code: err.code, error: err.message },
      { status: err.status }
    );
  }

  try {
    const normalized = normalizeWorkloadInput(validation.data);
    // Always recalculate on the server — never trust client-supplied costs or recommendations.
    const { data, estimate } = buildScenarioPersistencePayload(normalized);
    const prisma = getPrismaClient();
    const created = await prisma.scenario.create({ data });

    return NextResponse.json(
      {
        success: true,
        scenario: mapScenarioRow(created),
        estimate,
      },
      { status: 201 }
    );
  } catch (error) {
    const err = classifyDatabaseError(error);
    return NextResponse.json(
      { success: false, code: err.code, error: err.message },
      { status: err.status }
    );
  }
}
