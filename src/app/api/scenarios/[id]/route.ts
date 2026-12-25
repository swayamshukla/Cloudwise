import { NextResponse } from "next/server";
import { formatZodError, parseBoundedJson } from "@/lib/api-utils";
import { classifyDatabaseError, getPrismaClient, isDatabaseConfigured } from "@/lib/prisma";
import {
  buildScenarioPersistencePayload,
  getScenarioByIdFromDb,
  mapScenarioRow,
} from "@/lib/scenarios-service";
import {
  normalizeWorkloadInput,
  scenarioIdSchema,
  workloadInputSchema,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idCheck = scenarioIdSchema.safeParse(id);
  if (!idCheck.success) {
    return NextResponse.json(
      { success: false, code: "INVALID_ID", error: "Invalid scenario ID format." },
      { status: 400 }
    );
  }

  const result = await getScenarioByIdFromDb(idCheck.data);
  if (!result.ok) {
    return NextResponse.json(
      { success: false, code: result.code, error: result.message },
      { status: result.status }
    );
  }

  return NextResponse.json({
    success: true,
    scenario: result.scenario,
  });
}

async function handleUpdate(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idCheck = scenarioIdSchema.safeParse(id);
  if (!idCheck.success) {
    return NextResponse.json(
      { success: false, code: "INVALID_ID", error: "Invalid scenario ID format." },
      { status: 400 }
    );
  }

  const parsedBody = await parseBoundedJson(request);
  if (!parsedBody.ok) {
    return parsedBody.response;
  }

  const validation = workloadInputSchema.safeParse(parsedBody.data);
  if (!validation.success) {
    return NextResponse.json(
      { success: false, ...formatZodError(validation.error) },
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
    const { data, estimate } = buildScenarioPersistencePayload(normalized);
    const prisma = getPrismaClient();
    const updated = await prisma.scenario.update({
      where: { id: idCheck.data },
      data,
    });

    return NextResponse.json({
      success: true,
      scenario: mapScenarioRow(updated),
      estimate,
    });
  } catch (error) {
    const err = classifyDatabaseError(error);
    return NextResponse.json(
      { success: false, code: err.code, error: err.message },
      { status: err.status }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  return handleUpdate(request, context);
}

export async function PUT(request: Request, context: RouteContext) {
  return handleUpdate(request, context);
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const idCheck = scenarioIdSchema.safeParse(id);
  if (!idCheck.success) {
    return NextResponse.json(
      { success: false, code: "INVALID_ID", error: "Invalid scenario ID format." },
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
    const prisma = getPrismaClient();
    await prisma.scenario.delete({ where: { id: idCheck.data } });
    return NextResponse.json({
      success: true,
      deletedId: idCheck.data,
    });
  } catch (error) {
    const err = classifyDatabaseError(error);
    return NextResponse.json(
      { success: false, code: err.code, error: err.message },
      { status: err.status }
    );
  }
}
