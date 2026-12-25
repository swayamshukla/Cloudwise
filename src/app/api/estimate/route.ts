import { NextResponse } from "next/server";
import { formatZodError, parseBoundedJson } from "@/lib/api-utils";
import { runFullEstimate } from "@/lib/cost-engine";
import { normalizeWorkloadInput, workloadInputSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * Mandatory POST /api/estimate endpoint.
 * Validates incoming workload JSON, runs recommendation, 5-option cost calculation,
 * chronological elasticity simulation, and bonus pricing/break-even engines.
 */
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

  try {
    const normalized = normalizeWorkloadInput(validation.data);
    const estimate = runFullEstimate(normalized);

    return NextResponse.json(
      {
        success: true,
        scenarioName: estimate.workload.scenarioName,
        recommendedServiceModel: estimate.recommendation.serviceModel,
        recommendedDeploymentModel: estimate.recommendation.deploymentModel,
        recommendationReasons: estimate.recommendation.reasons,
        recommendation: estimate.recommendation,
        costBreakdown: estimate.costComparison,
        hourlyInstanceCalculation: estimate.costComparison.hourlyIaasBreakdown,
        elasticitySimulation: estimate.elasticitySimulation,
        slaBreachHours: estimate.elasticitySimulation.summary.slaBreachHours,
        savingsAndWaste: {
          overProvisioningWastePct:
            estimate.elasticitySimulation.summary.overProvisioningWastePct,
          dynamicUnusedCapacityPct:
            estimate.elasticitySimulation.summary.dynamicUnusedCapacityPct,
          moneySavedDailyINR: estimate.elasticitySimulation.summary.moneySavedDaily,
          moneySavedMonthlyINR: estimate.elasticitySimulation.summary.moneySavedMonthly,
          savingsPercentage: estimate.elasticitySimulation.summary.savingsPercentage,
        },
        mixedPricingPlan: estimate.mixedPricingPlan,
        breakEvenAnalysis: estimate.breakEvenAnalysis,
        warnings: estimate.warnings,
        currency: estimate.currency,
        disclaimer: estimate.disclaimer,
        generatedAt: estimate.generatedAt,
      },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to compute estimate.";
    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 500 }
    );
  }
}
