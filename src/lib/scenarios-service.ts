import { CLOUD_CONFIG } from "@/config/cloud-config";
import { runFullEstimate } from "@/lib/cost-engine";
import { classifyDatabaseError, getPrismaClient, isDatabaseConfigured } from "@/lib/prisma";
import type {
  CostComparisonResult,
  ElasticitySimulationResult,
  RecommendationResult,
  SavedScenarioDTO,
  WorkloadInput,
} from "@/lib/types";
import type { Scenario } from "@prisma/client";

export function mapScenarioRow(row: Scenario): SavedScenarioDTO {
  return {
    id: row.id,
    scenarioName: row.scenarioName,
    businessName: row.businessName,
    users: row.users,
    storageGB: row.storageGB,
    dataOutGB: row.dataOutGB,
    osControlRequired: row.osControlRequired,
    campusDataRequired: row.campusDataRequired,
    readyToUseSoftware: row.readyToUseSoftware,
    needsPublicBurst: row.needsPublicBurst,
    isSharedMultiOrg: row.isSharedMultiOrg,
    trafficTemplate: row.trafficTemplate,
    trafficCurve: Array.isArray(row.trafficCurve)
      ? (row.trafficCurve as number[]).map((v) => Number(v))
      : [],
    recommendedServiceModel: row.recommendedServiceModel,
    recommendedDeploymentModel: row.recommendedDeploymentModel,
    costBreakdown: row.costBreakdown as unknown as CostComparisonResult,
    recommendationDetails: (row.recommendationDetails as unknown as RecommendationResult) ?? null,
    elasticitySummary:
      (row.elasticitySummary as unknown as ElasticitySimulationResult["summary"]) ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listScenariosFromDb(): Promise<
  | { ok: true; scenarios: SavedScenarioDTO[] }
  | { ok: false; status: number; code: string; message: string }
> {
  if (!isDatabaseConfigured()) {
    const err = classifyDatabaseError(null);
    return { ok: false, ...err };
  }
  try {
    const prisma = getPrismaClient();
    const rows = await prisma.scenario.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return { ok: true, scenarios: rows.map(mapScenarioRow) };
  } catch (error) {
    const err = classifyDatabaseError(error);
    return { ok: false, ...err };
  }
}

export async function getScenarioByIdFromDb(id: string): Promise<
  | { ok: true; scenario: SavedScenarioDTO }
  | { ok: false; status: number; code: string; message: string }
> {
  if (!isDatabaseConfigured()) {
    const err = classifyDatabaseError(null);
    return { ok: false, ...err };
  }
  try {
    const prisma = getPrismaClient();
    const row = await prisma.scenario.findUnique({ where: { id } });
    if (!row) {
      return {
        ok: false,
        status: 404,
        code: "NOT_FOUND",
        message: "The requested scenario does not exist or has been deleted.",
      };
    }
    return { ok: true, scenario: mapScenarioRow(row) };
  } catch (error) {
    const err = classifyDatabaseError(error);
    return { ok: false, ...err };
  }
}

export function buildScenarioPersistencePayload(input: WorkloadInput) {
  const estimate = runFullEstimate(input);
  return {
    estimate,
    data: {
      scenarioName: estimate.workload.scenarioName,
      businessName: estimate.workload.businessName,
      users: estimate.workload.users,
      storageGB: estimate.workload.storageGB,
      dataOutGB: estimate.workload.dataOutGB,
      osControlRequired: estimate.workload.osControlRequired,
      campusDataRequired: estimate.workload.campusDataRequired,
      readyToUseSoftware: estimate.workload.readyToUseSoftware,
      needsPublicBurst: estimate.workload.needsPublicBurst,
      isSharedMultiOrg: estimate.workload.isSharedMultiOrg,
      trafficTemplate: estimate.workload.trafficTemplate,
      trafficCurve: estimate.workload.trafficCurve,
      recommendedServiceModel: estimate.recommendation.serviceModel,
      recommendedDeploymentModel: estimate.recommendation.deploymentModel,
      costBreakdown: JSON.parse(JSON.stringify(estimate.costComparison)),
      recommendationDetails: JSON.parse(JSON.stringify(estimate.recommendation)),
      elasticitySummary: JSON.parse(JSON.stringify(estimate.elasticitySimulation.summary)),
    },
  };
}

export interface DashboardSummaryData {
  dbConnected: boolean;
  dbError: string | null;
  totalScenarios: number;
  lastCalculatedMonthlyCost: number | null;
  lastCalculatedCheapestOption: string | null;
  recommendedServiceModel: string | null;
  recommendedDeploymentModel: string | null;
  peakTrafficRps: number | null;
  estimatedResourceRequirement: string | null;
  recentScenarios: SavedScenarioDTO[];
  pricingDisclaimer: string;
}

export async function getDashboardSummary(): Promise<DashboardSummaryData> {
  const res = await listScenariosFromDb();
  if (!res.ok) {
    return {
      dbConnected: false,
      dbError: res.message,
      totalScenarios: 0,
      lastCalculatedMonthlyCost: null,
      lastCalculatedCheapestOption: null,
      recommendedServiceModel: null,
      recommendedDeploymentModel: null,
      peakTrafficRps: null,
      estimatedResourceRequirement: null,
      recentScenarios: [],
      pricingDisclaimer: CLOUD_CONFIG.app.pricingDisclaimer,
    };
  }

  const latest = res.scenarios[0] ?? null;
  const cheapest = latest
    ? latest.costBreakdown?.options?.find((o) => o.isCheapest) ?? null
    : null;

  const estimatedResourceRequirement = latest
    ? `${latest.costBreakdown.reservedSizing.instanceCount}× ${latest.costBreakdown.reservedSizing.vmName} (or ${latest.elasticitySummary?.peakRequiredInstances ?? 1}× elastic peak)`
    : null;

  return {
    dbConnected: true,
    dbError: null,
    totalScenarios: res.scenarios.length,
    lastCalculatedMonthlyCost: cheapest ? cheapest.totalMonthlyCost : null,
    lastCalculatedCheapestOption: cheapest ? cheapest.name : null,
    recommendedServiceModel: latest ? latest.recommendedServiceModel : null,
    recommendedDeploymentModel: latest ? latest.recommendedDeploymentModel : null,
    peakTrafficRps: latest ? latest.costBreakdown.peakTrafficRps : null,
    estimatedResourceRequirement,
    recentScenarios: res.scenarios.slice(0, 5),
    pricingDisclaimer: CLOUD_CONFIG.app.pricingDisclaimer,
  };
}
