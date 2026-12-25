import type { ElasticityInstanceTypeId, VmSizeId } from "@/config/cloud-config";

export type ServiceModel = "IaaS" | "PaaS" | "SaaS";
export type DeploymentModel = "Public Cloud" | "Private Cloud" | "Hybrid Cloud" | "Community Cloud";
export type CostOptionId = "on-demand-iaas" | "reserved-iaas" | "paas" | "saas" | "on-premise";
export type TrafficTemplateId = "college-erp" | "food-delivery" | "ecommerce" | "custom";

export interface WorkloadInput {
  scenarioName: string;
  businessName?: string;
  users: number;
  storageGB: number;
  dataOutGB: number;
  osControlRequired: boolean;
  campusDataRequired: boolean;
  readyToUseSoftware?: boolean;
  needsPublicBurst?: boolean;
  isSharedMultiOrg?: boolean;
  trafficTemplate?: TrafficTemplateId;
  trafficCurve: number[];
}

export interface RuleEvaluation {
  id: string;
  category: "service" | "deployment";
  condition: string;
  resultingModel: ServiceModel | DeploymentModel;
  explanation: string;
  matched: boolean;
}

export interface AlternativeOption {
  model: ServiceModel | DeploymentModel;
  category: "service" | "deployment";
  summary: string;
  tradeoff: string;
}

export interface RecommendationResult {
  serviceModel: ServiceModel;
  deploymentModel: DeploymentModel;
  serviceRuleId: string;
  deploymentRuleId: string;
  reasons: string[];
  alternatives: AlternativeOption[];
  ruleTrace: RuleEvaluation[];
  assumptions: string[];
}

export interface HourlyIaasAllocation {
  hour: number;
  label: string;
  traffic: number;
  vmId: VmSizeId;
  vmName: string;
  instances: number;
  hourlyRateINR: number;
  effectiveCapacityRps: number;
  rawCapacityRps: number;
  hourlyCostINR: number;
}

export interface CostOptionBreakdown {
  id: CostOptionId;
  name: string;
  serviceModel: ServiceModel | "On-Premise";
  computeCost: number;
  storageCost: number;
  dataTransferCost: number;
  totalMonthlyCost: number;
  capacitySummary: string;
  billingNote: string;
  isCheapest: boolean;
  isRecommended: boolean;
  details: Record<string, string | number | boolean | null>;
  warnings: string[];
}

export interface CostComparisonResult {
  options: CostOptionBreakdown[];
  cheapestOptionId: CostOptionId;
  cheapestOptionName: string;
  recommendedOptionId: CostOptionId;
  peakTrafficRps: number;
  averageTrafficRps: number;
  storageCost: number;
  dataTransferCost: number;
  hourlyIaasBreakdown: HourlyIaasAllocation[];
  reservedSizing: {
    vmId: VmSizeId;
    vmName: string;
    instanceCount: number;
    hourlyRateINR: number;
    discountedHourlyRateINR: number;
    billedHours: number;
    effectiveCapacityRps: number;
    rawCapacityRps: number;
  };
  onPremiseBreakdown: {
    oneTimeServerPrice: number;
    amortizationMonths: number;
    amortizedMonthlyServerCost: number;
    monthlyPowerAndUpkeep: number;
    equivalentRawCapacityRps: number;
    equivalentEffectiveCapacityRps: number;
    exceedsEffectiveCapacity: boolean;
    exceedsRawCapacity: boolean;
    estimatedServersNeededAtPeak: number;
  };
  warnings: string[];
  explanations: string[];
  assumptions: string[];
}

export type ScalingEventType =
  | "initial"
  | "steady"
  | "scale_up_delayed"
  | "scale_up_active"
  | "scale_down";

export interface ElasticityHourPoint {
  hour: number;
  label: string;
  traffic: number;
  requiredInstances: number;
  activeInstances: number;
  pendingInstances: number;
  effectiveCapacityRps: number;
  rawCapacityRps: number;
  servedCapacityRps: number;
  utilizationPct: number;
  slaBreach: boolean;
  slaDeficitRps: number;
  scalingEvent: ScalingEventType;
  scalingNote: string;
  hourlyDynamicCost: number;
  hourlyFixedPeakCost: number;
}

export interface ElasticitySimulationInput {
  trafficCurve: number[];
  instanceType: ElasticityInstanceTypeId;
  targetUtilization: number;
  minimumInstances: number;
  scaleUpDelayHours: number;
}

export interface ElasticitySimulationResult {
  instanceType: ElasticityInstanceTypeId;
  instanceName: string;
  hourlyRateINR: number;
  instanceCapacityRps: number;
  targetUtilization: number;
  minimumInstances: number;
  scaleUpDelayHours: number;
  hourly: ElasticityHourPoint[];
  summary: {
    peakTrafficRps: number;
    averageTrafficRps: number;
    peakRequiredInstances: number;
    maxActiveInstances: number;
    totalDemandRpsHours: number;
    totalFixedEffectiveCapRpsHours: number;
    totalDynamicEffectiveCapRpsHours: number;
    overProvisioningWastePct: number;
    dynamicUnusedCapacityPct: number;
    totalDynamicDailyCost: number;
    totalDynamicMonthlyCost: number;
    fixedPeakDailyCost: number;
    fixedPeakMonthlyCost: number;
    moneySavedDaily: number;
    moneySavedMonthly: number;
    savingsPercentage: number;
    slaBreachCount: number;
    slaBreachHours: number[];
    slaBreachLabels: string[];
    scalingEventsCount: number;
  };
  assumptions: string[];
}

export interface BreakEvenPoint {
  month: number;
  cloudCumulativeINR: number;
  onPremiseCumulativeINR: number;
  cloudMonthlyINR: number;
  onPremiseMonthlyINR: number;
}

export interface BreakEvenResult {
  horizonMonths: number;
  comparisonCloudOptionName: string;
  cloudMonthlyCostINR: number;
  onPremiseUpfrontINR: number;
  onPremiseMonthlyRecurringINR: number; // power/upkeep + storage + egress
  onPremiseAmortizedMonthlyINR: number;
  breakEvenMonth: number | null; // null if never breaks even in horizon
  summary: string;
  points: BreakEvenPoint[];
  assumptions: string[];
}

export interface MixedPlanCandidate {
  reservedCount: number;
  reservedMonthlyCostINR: number;
  onDemandMonthlyCostINR: number;
  computeTotalINR: number;
  savingsVsOnDemandINR: number;
  isOptimal: boolean;
}

export interface MixedPricingResult {
  vmId: VmSizeId;
  vmName: string;
  peakRequiredInstances: number;
  recommendedReservedCount: number;
  onDemandPeakCapacityInstances: number;
  computeCostINR: number;
  storageCostINR: number;
  dataTransferCostINR: number;
  totalMonthlyCostINR: number;
  pureOnDemandComputeINR: number;
  pureReservedComputeINR: number;
  savingsVsPureOnDemandINR: number;
  savingsVsPureOnDemandPct: number;
  savingsVsPureReservedINR: number;
  explanation: string;
  candidates: MixedPlanCandidate[];
  assumptions: string[];
}

export interface FullEstimateResult {
  success: true;
  generatedAt: string;
  currency: "INR";
  disclaimer: string;
  workload: Required<Pick<WorkloadInput, "scenarioName" | "businessName" | "users" | "storageGB" | "dataOutGB" | "osControlRequired" | "campusDataRequired" | "readyToUseSoftware" | "needsPublicBurst" | "isSharedMultiOrg" | "trafficTemplate" | "trafficCurve">>;
  recommendation: RecommendationResult;
  costComparison: CostComparisonResult;
  elasticitySimulation: ElasticitySimulationResult;
  mixedPricingPlan: MixedPricingResult;
  breakEvenAnalysis: BreakEvenResult;
  warnings: string[];
}

export interface SavedScenarioDTO {
  id: string;
  scenarioName: string;
  businessName: string;
  users: number;
  storageGB: number;
  dataOutGB: number;
  osControlRequired: boolean;
  campusDataRequired: boolean;
  readyToUseSoftware: boolean;
  needsPublicBurst: boolean;
  isSharedMultiOrg: boolean;
  trafficTemplate: string;
  trafficCurve: number[];
  recommendedServiceModel: string;
  recommendedDeploymentModel: string;
  costBreakdown: CostComparisonResult;
  recommendationDetails: RecommendationResult | null;
  elasticitySummary: ElasticitySimulationResult["summary"] | null;
  createdAt: string;
  updatedAt: string;
}
