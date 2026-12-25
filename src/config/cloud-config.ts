/**
 * Central System Configuration — Single Source of Truth
 *
 * ABES Engineering College Cloud Hackathon 2026 — Problem Statement 2: CloudWise
 * ALL system parameters and the exact fictional ABES Cloud rate card live here.
 * Do NOT modify these values or invent real-world cloud provider pricing.
 * All currency amounts are simulated/fictional and expressed in Indian Rupees (INR / ₹).
 */

export type VmSizeId = "iaas-small" | "iaas-medium" | "iaas-large";
export type ElasticityInstanceTypeId = VmSizeId | "paas";

export interface InstanceSpec {
  id: ElasticityInstanceTypeId;
  name: string;
  shortName: string;
  category: "IaaS" | "PaaS";
  vCPU: number | null;
  ramGB: number | null;
  hourlyRateINR: number;
  capacityRps: number;
  description: string;
}

export const CLOUD_CONFIG = {
  app: {
    name: "CloudWise",
    fullName: "CloudWise – Intelligent Cloud Decision Platform",
    tagline: "Choose Smarter. Scale Faster. Spend Better.",
    problemNumber: 2,
    event: "ABES Engineering College Cloud Hackathon 2026",
    currencySymbol: "₹",
    currencyCode: "INR",
    pricingDisclaimer:
      "All amounts shown are simulated and fictional using the ABES Cloud Hackathon 2026 rate card in Indian Rupees (₹).",
  },

  systemParameters: {
    /** Decimal target utilization per instance (70%) */
    targetUtilization: 0.7,
    /** Target utilization expressed as percentage */
    targetUtilizationPercent: 70,
    /** Minimum active instances maintained every hour */
    minimumInstances: 1,
    /** Newly required instances take this many hours before serving traffic */
    scaleUpDelayHours: 1,
    /** Number of hours in the daily traffic simulation */
    simulationDurationHours: 24,
    /** Billing period in days for monthly estimates */
    monthlyBillingDays: 30,
    /** Total hours in a 30-day billing month (30 * 24) */
    monthlyHours: 720,
    /** Reserved IaaS discount fraction (40%) */
    reservedDiscount: 0.4,
    /** Reserved IaaS discount expressed as percentage */
    reservedDiscountPercent: 40,
    /** Maximum allowed request body size in bytes for API safety (100 KB) */
    maxRequestBodyBytes: 100 * 1024,
  },

  rateCard: {
    iaas: {
      small: {
        id: "iaas-small" as const,
        name: "IaaS VM Small",
        shortName: "VM Small",
        category: "IaaS" as const,
        vCPU: 2,
        ramGB: 4,
        hourlyRateINR: 4,
        capacityRps: 100,
        description: "2 vCPU, 4 GB RAM, 100 req/s capacity at ₹4/hr",
      },
      medium: {
        id: "iaas-medium" as const,
        name: "IaaS VM Medium",
        shortName: "VM Medium",
        category: "IaaS" as const,
        vCPU: 4,
        ramGB: 8,
        hourlyRateINR: 8,
        capacityRps: 200,
        description: "4 vCPU, 8 GB RAM, 200 req/s capacity at ₹8/hr",
      },
      large: {
        id: "iaas-large" as const,
        name: "IaaS VM Large",
        shortName: "VM Large",
        category: "IaaS" as const,
        vCPU: 8,
        ramGB: 16,
        hourlyRateINR: 16,
        capacityRps: 400,
        description: "8 vCPU, 16 GB RAM, 400 req/s capacity at ₹16/hr",
      },
    },

    reservedIaas: {
      discountRate: 0.4,
      multiplier: 0.6, // 1 - 0.40
      billedHoursPerMonth: 720,
      note: "Any VM size, 40% discount, charged for all 720 hours/month with the same capacity as on-demand IaaS.",
    },

    paas: {
      id: "paas" as const,
      name: "PaaS Instance",
      shortName: "PaaS",
      category: "PaaS" as const,
      vCPU: null,
      ramGB: null,
      hourlyRateINR: 6,
      capacityRps: 150,
      description: "Managed platform instance, 150 req/s capacity at ₹6/hr, scales 1 instance at a time",
    },

    saas: {
      perUserPerMonthINR: 150,
      capacityNote: "Unlimited capacity according to the supplied ABES Cloud rate card.",
    },

    onPremise: {
      oneTimeServerPriceINR: 240000,
      amortizationMonths: 36,
      monthlyPowerAndUpkeepINR: 3000,
      equivalentCapacityRps: 400, // Same server capacity as IaaS Large
      get amortizedMonthlyServerCostINR(): number {
        return this.oneTimeServerPriceINR / this.amortizationMonths;
      },
      get totalMonthlyComputeCostINR(): number {
        return this.amortizedMonthlyServerCostINR + this.monthlyPowerAndUpkeepINR;
      },
    },

    storage: {
      perGBMonthINR: 2,
    },

    dataTransferOut: {
      perGBINR: 5,
    },
  },

  /** Maximum number of months plotted in the Bonus Break-Even Analysis */
  breakEvenHorizonMonths: 60,

  /** Free-tier reference metadata documented from PDF (checked 28 Nov 2026) */
  freeTierLimits: {
    vercelHobby: {
      bandwidth: "~100 GB/month",
      functionDuration: "100 GB-hours/month",
      functionCalls: "100,000 calls/month",
      behaviorAtLimit: "Project pauses if limits are exceeded; no billing.",
    },
    neonFree: {
      storage: "1 GB per project",
      computeHours: "100 compute-hours/month",
      idleScaleToZero: "Scales to zero after 5 minutes idle (first query after idle may be slower).",
    },
  },
} as const;

export const IAAS_VM_LIST: InstanceSpec[] = [
  CLOUD_CONFIG.rateCard.iaas.small,
  CLOUD_CONFIG.rateCard.iaas.medium,
  CLOUD_CONFIG.rateCard.iaas.large,
];

export const ELASTICITY_INSTANCES: Record<ElasticityInstanceTypeId, InstanceSpec> = {
  "iaas-small": CLOUD_CONFIG.rateCard.iaas.small,
  "iaas-medium": CLOUD_CONFIG.rateCard.iaas.medium,
  "iaas-large": CLOUD_CONFIG.rateCard.iaas.large,
  paas: CLOUD_CONFIG.rateCard.paas,
};

export const ELASTICITY_INSTANCE_LIST: InstanceSpec[] = [
  CLOUD_CONFIG.rateCard.iaas.small,
  CLOUD_CONFIG.rateCard.iaas.medium,
  CLOUD_CONFIG.rateCard.iaas.large,
  CLOUD_CONFIG.rateCard.paas,
];

/**
 * Core instance count formula from specification:
 * instancesNeeded = MAX(minimumInstances, CEILING(requestsPerSecond / (instanceCapacity * targetUtilization)))
 */
export function calculateRequiredInstances(
  requestsPerSecond: number,
  instanceCapacity: number,
  targetUtilization: number = CLOUD_CONFIG.systemParameters.targetUtilization,
  minimumInstances: number = CLOUD_CONFIG.systemParameters.minimumInstances
): number {
  if (requestsPerSecond <= 0) {
    return minimumInstances;
  }
  const effectiveCapacity = instanceCapacity * targetUtilization;
  if (effectiveCapacity <= 0) {
    throw new Error("Effective instance capacity must be greater than zero.");
  }
  // Guard against floating-point imprecision such as 70 / (100 * 0.70) === 1.0000000000000002
  const rawRatio = requestsPerSecond / effectiveCapacity;
  const roundedRatio = Math.abs(rawRatio - Math.round(rawRatio)) < 1e-9 ? Math.round(rawRatio) : rawRatio;
  return Math.max(minimumInstances, Math.ceil(roundedRatio));
}
