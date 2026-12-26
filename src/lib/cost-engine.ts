import {
  CLOUD_CONFIG,
  IAAS_VM_LIST,
  calculateRequiredInstances,
  type ElasticityInstanceTypeId,
  type VmSizeId,
} from "@/config/cloud-config";
import { runElasticitySimulation } from "@/lib/elasticity-engine";
import { evaluateRecommendations } from "@/lib/recommendation-engine";
import type {
  BreakEvenPoint,
  BreakEvenResult,
  CostComparisonResult,
  CostOptionBreakdown,
  CostOptionId,
  FullEstimateResult,
  HourlyIaasAllocation,
  MixedPlanCandidate,
  MixedPricingResult,
  RecommendationResult,
  WorkloadInput,
} from "@/lib/types";
import { HOUR_LABELS } from "@/lib/traffic-templates";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function toVmSizeId(id: ElasticityInstanceTypeId): VmSizeId {
  if (id === "iaas-small" || id === "iaas-medium" || id === "iaas-large") {
    return id;
  }
  throw new Error(`Expected an IaaS VM size id, received "${id}".`);
}

/**
 * Selects the smallest VM size that can serve `trafficRps` in a single instance
 * respecting target utilization (70%). If traffic exceeds a single Large VM's
 * effective capacity (280 req/s), provisions multiple Large VMs.
 */
export function selectSmallestVmForTraffic(
  trafficRps: number,
  targetUtilization: number = CLOUD_CONFIG.systemParameters.targetUtilization,
  minimumInstances: number = CLOUD_CONFIG.systemParameters.minimumInstances
): { vm: (typeof IAAS_VM_LIST)[number]; instances: number } {
  for (const vm of IAAS_VM_LIST) {
    const effectiveCap = vm.capacityRps * targetUtilization;
    if (trafficRps <= effectiveCap + 1e-9) {
      return { vm, instances: minimumInstances };
    }
  }
  const large = CLOUD_CONFIG.rateCard.iaas.large;
  return {
    vm: large,
    instances: calculateRequiredInstances(
      trafficRps,
      large.capacityRps,
      targetUtilization,
      minimumInstances
    ),
  };
}

/**
 * Calculates monthly costs for all 5 models strictly using src/config/cloud-config.ts.
 */
export function calculateCostComparison(
  input: WorkloadInput,
  recommendation?: RecommendationResult
): CostComparisonResult {
  const rec = recommendation ?? evaluateRecommendations(input);
  const { targetUtilization, minimumInstances, scaleUpDelayHours, monthlyBillingDays, monthlyHours } =
    CLOUD_CONFIG.systemParameters;

  const storageCost = round2(input.storageGB * CLOUD_CONFIG.rateCard.storage.perGBMonthINR);
  const dataTransferCost = round2(
    input.dataOutGB * CLOUD_CONFIG.rateCard.dataTransferOut.perGBINR
  );

  const peakTrafficRps = Math.max(...input.trafficCurve);
  const averageTrafficRps = round2(
    input.trafficCurve.reduce((s, v) => s + v, 0) / input.trafficCurve.length
  );

  // 1. On-Demand IaaS — smallest VM per hour respecting 70% utilization & min 1 instance
  const hourlyIaasBreakdown: HourlyIaasAllocation[] = input.trafficCurve.map((traffic, hour) => {
    const { vm, instances } = selectSmallestVmForTraffic(
      traffic,
      targetUtilization,
      minimumInstances
    );
    const hourlyCostINR = round2(instances * vm.hourlyRateINR);
    return {
      hour,
      label: HOUR_LABELS[hour],
      traffic,
      vmId: toVmSizeId(vm.id),
      vmName: vm.name,
      instances,
      hourlyRateINR: vm.hourlyRateINR,
      effectiveCapacityRps: round2(instances * vm.capacityRps * targetUtilization),
      rawCapacityRps: round2(instances * vm.capacityRps),
      hourlyCostINR,
    };
  });
  const onDemandDailyCompute = round2(
    hourlyIaasBreakdown.reduce((s, h) => s + h.hourlyCostINR, 0)
  );
  const onDemandComputeCost = round2(onDemandDailyCompute * monthlyBillingDays);
  const onDemandTotal = round2(onDemandComputeCost + storageCost + dataTransferCost);

  // 2. Reserved IaaS — peak-sized VM with 40% discount billed across all 720 hours/month
  const reservedPick = selectSmallestVmForTraffic(
    peakTrafficRps,
    targetUtilization,
    minimumInstances
  );
  const discountedHourlyRate = round2(
    reservedPick.vm.hourlyRateINR * CLOUD_CONFIG.rateCard.reservedIaas.multiplier
  );
  const reservedComputeCost = round2(
    reservedPick.instances * discountedHourlyRate * monthlyHours
  );
  const reservedTotal = round2(reservedComputeCost + storageCost + dataTransferCost);

  // 3. PaaS — chronological simulation with 150 req/s capacity, ₹6/hr, and 1-hour scale-up delay
  const paasSim = runElasticitySimulation({
    trafficCurve: input.trafficCurve,
    instanceType: "paas",
    targetUtilization,
    minimumInstances,
    scaleUpDelayHours,
  });
  const paasComputeCost = paasSim.summary.totalDynamicMonthlyCost;
  const paasTotal = round2(paasComputeCost + storageCost + dataTransferCost);

  // 4. SaaS — ₹150 per user per month + storage + data transfer
  const saasComputeCost = round2(input.users * CLOUD_CONFIG.rateCard.saas.perUserPerMonthINR);
  const saasTotal = round2(saasComputeCost + storageCost + dataTransferCost);

  // 5. On-Premise — (240000 / 36) + 3000 + storage + data transfer (exact PDF formula)
  const onPremCfg = CLOUD_CONFIG.rateCard.onPremise;
  const amortizedServerCost = round2(onPremCfg.oneTimeServerPriceINR / onPremCfg.amortizationMonths);
  const upkeepCost = round2(onPremCfg.monthlyPowerAndUpkeepINR);
  const onPremComputeCost = round2(amortizedServerCost + upkeepCost);
  const onPremTotal = round2(onPremComputeCost + storageCost + dataTransferCost);

  const onPremRawCap = onPremCfg.equivalentCapacityRps; // 400 req/s
  const onPremEffectiveCap = round2(onPremRawCap * targetUtilization); // 280 req/s
  const exceedsEffectiveCapacity = peakTrafficRps > onPremEffectiveCap + 1e-9;
  const exceedsRawCapacity = peakTrafficRps > onPremRawCap + 1e-9;
  const estimatedServersNeededAtPeak = calculateRequiredInstances(
    peakTrafficRps,
    onPremRawCap,
    targetUtilization,
    1
  );

  const warnings: string[] = [];
  const paasWarnings: string[] = [];
  if (paasSim.summary.slaBreachCount > 0) {
    const msg = `PaaS experiences ${paasSim.summary.slaBreachCount} SLA breach hour(s) (${paasSim.summary.slaBreachLabels.join(", ")}) due to the ${scaleUpDelayHours}-hour scale-up delay.`;
    paasWarnings.push(msg);
    warnings.push(msg);
  }

  const onPremWarnings: string[] = [];
  if (exceedsRawCapacity) {
    const msg = `On-premise single-server capacity limitation: peak traffic (${peakTrafficRps} req/s) exceeds absolute capacity (${onPremRawCap} req/s). Approximately ${estimatedServersNeededAtPeak} servers would be needed to stay within ${CLOUD_CONFIG.systemParameters.targetUtilizationPercent}% target utilization.`;
    onPremWarnings.push(msg);
    warnings.push(msg);
  } else if (exceedsEffectiveCapacity) {
    const msg = `On-premise headroom warning: peak traffic (${peakTrafficRps} req/s) exceeds the ${CLOUD_CONFIG.systemParameters.targetUtilizationPercent}% target effective capacity (${onPremEffectiveCap} req/s) of a single Large-equivalent server (${onPremRawCap} req/s raw).`;
    onPremWarnings.push(msg);
    warnings.push(msg);
  }

  const recommendedOptionId: CostOptionId =
    rec.serviceModel === "IaaS"
      ? reservedTotal < onDemandTotal
        ? "reserved-iaas"
        : "on-demand-iaas"
      : rec.serviceModel === "PaaS"
        ? "paas"
        : "saas";

  const rawOptions: Omit<CostOptionBreakdown, "isCheapest" | "isRecommended">[] = [
    {
      id: "on-demand-iaas",
      name: "On-Demand IaaS",
      serviceModel: "IaaS",
      computeCost: onDemandComputeCost,
      storageCost,
      dataTransferCost,
      totalMonthlyCost: onDemandTotal,
      capacitySummary: `Dynamic per-hour sizing (peak: ${reservedPick.instances}× ${reservedPick.vm.shortName})`,
      billingNote: `Sum of 24 hourly VM costs (₹${onDemandDailyCompute.toFixed(2)}/day) × ${monthlyBillingDays} days`,
      details: {
        dailyComputeCost: onDemandDailyCompute,
        peakVmType: reservedPick.vm.name,
        peakInstances: reservedPick.instances,
        targetUtilizationPct: CLOUD_CONFIG.systemParameters.targetUtilizationPercent,
      },
      warnings: [],
    },
    {
      id: "reserved-iaas",
      name: "Reserved IaaS",
      serviceModel: "IaaS",
      computeCost: reservedComputeCost,
      storageCost,
      dataTransferCost,
      totalMonthlyCost: reservedTotal,
      capacitySummary: `${reservedPick.instances}× ${reservedPick.vm.shortName} (${round2(reservedPick.instances * reservedPick.vm.capacityRps * targetUtilization)} req/s effective)`,
      billingNote: `40% discount (₹${discountedHourlyRate}/hr each) × ${monthlyHours} hrs/month (peak-sized assumption)`,
      details: {
        vmType: reservedPick.vm.name,
        reservedInstances: reservedPick.instances,
        baseHourlyRate: reservedPick.vm.hourlyRateINR,
        discountedHourlyRate,
        discountPercent: CLOUD_CONFIG.systemParameters.reservedDiscountPercent,
        billedHours: monthlyHours,
      },
      warnings: [
        "Assumption: Reserved capacity is sized to cover peak hourly demand across all 720 hours/month.",
      ],
    },
    {
      id: "paas",
      name: "PaaS",
      serviceModel: "PaaS",
      computeCost: paasComputeCost,
      storageCost,
      dataTransferCost,
      totalMonthlyCost: paasTotal,
      capacitySummary: `150 req/s per instance (peak required: ${paasSim.summary.peakRequiredInstances}, active max: ${paasSim.summary.maxActiveInstances})`,
      billingNote: `Simulated active instances × ₹${CLOUD_CONFIG.rateCard.paas.hourlyRateINR}/hr × ${monthlyBillingDays} days (${scaleUpDelayHours}h scale-up delay)`,
      details: {
        hourlyRate: CLOUD_CONFIG.rateCard.paas.hourlyRateINR,
        capacityRps: CLOUD_CONFIG.rateCard.paas.capacityRps,
        dailyComputeCost: paasSim.summary.totalDynamicDailyCost,
        slaBreachCount: paasSim.summary.slaBreachCount,
        peakRequiredInstances: paasSim.summary.peakRequiredInstances,
      },
      warnings: paasWarnings,
    },
    {
      id: "saas",
      name: "SaaS",
      serviceModel: "SaaS",
      computeCost: saasComputeCost,
      storageCost,
      dataTransferCost,
      totalMonthlyCost: saasTotal,
      capacitySummary: "Unlimited capacity (per ABES Cloud rate card)",
      billingNote: `${input.users} users × ₹${CLOUD_CONFIG.rateCard.saas.perUserPerMonthINR}/user/month subscription`,
      details: {
        users: input.users,
        perUserMonthlyRate: CLOUD_CONFIG.rateCard.saas.perUserPerMonthINR,
        subscriptionCost: saasComputeCost,
      },
      warnings: [],
    },
    {
      id: "on-premise",
      name: "On-Premise",
      serviceModel: "On-Premise",
      computeCost: onPremComputeCost,
      storageCost,
      dataTransferCost,
      totalMonthlyCost: onPremTotal,
      capacitySummary: `${onPremRawCap} req/s raw / ${onPremEffectiveCap} req/s at 70% (single Large-equiv. server)`,
      billingNote: `(₹2,40,000 / 36 = ₹${amortizedServerCost.toFixed(2)}) + ₹3,000 upkeep/month`,
      details: {
        oneTimeServerPrice: onPremCfg.oneTimeServerPriceINR,
        amortizationMonths: onPremCfg.amortizationMonths,
        amortizedMonthlyServerCost: amortizedServerCost,
        monthlyPowerAndUpkeep: upkeepCost,
        equivalentRawCapacityRps: onPremRawCap,
        equivalentEffectiveCapacityRps: onPremEffectiveCap,
        estimatedServersNeededAtPeak,
      },
      warnings: onPremWarnings,
    },
  ];

  // Determine cheapest option (among all 5 options)
  let cheapest = rawOptions[0];
  for (const opt of rawOptions) {
    if (opt.totalMonthlyCost < cheapest.totalMonthlyCost) {
      cheapest = opt;
    }
  }

  const options: CostOptionBreakdown[] = rawOptions.map((opt) => ({
    ...opt,
    isCheapest: opt.id === cheapest.id,
    isRecommended: opt.id === recommendedOptionId,
  }));

  const explanations: string[] = [
    `Shared monthly add-ons apply identically across all options: Storage = ${input.storageGB} GB × ₹2 = ₹${storageCost.toFixed(2)}, Data Transfer Out = ${input.dataOutGB} GB × ₹5 = ₹${dataTransferCost.toFixed(2)}.`,
    `Cheapest option is ${cheapest.name} at ₹${cheapest.totalMonthlyCost.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/month.`,
    `Reserved IaaS discounts hourly compute by 40% but bills peak capacity (${reservedPick.instances}× ${reservedPick.vm.shortName}) continuously for all 720 hours — so spiky workloads often pay less with On-Demand IaaS or PaaS.`,
    `SaaS scales purely with user headcount (${input.users} × ₹150 = ₹${saasComputeCost.toLocaleString("en-IN")}/month), independent of traffic spikes.`,
    `On-Premise spreads a ₹2,40,000 server over 36 months (₹6,666.67/month) plus ₹3,000/month upkeep = ₹9,666.67/month baseline compute regardless of utilization.`,
  ];

  const assumptions: string[] = [
    "On-Demand IaaS selects the smallest single VM size (Small ≤70, Medium ≤140, Large ≤280 req/s effective at 70%) per hour; traffic above 280 req/s scales multiple Large VMs.",
    "Reserved IaaS sizes fixed reserved capacity for peak hourly demand across all 720 hours/month with the 40% discount.",
    "PaaS compute cost charges the actual simulated active instance count per hour after the 1-hour scale-up delay.",
    "SaaS subscription (users × ₹150) is separated from storage (GB × ₹2) and data transfer out (GB × ₹5) for apples-to-apples comparison.",
    "On-Premise follows the exact rate-card baseline formula ((240,000 / 36) + 3,000) for one Large-equivalent server and explicitly warns if peak traffic exceeds capacity.",
    CLOUD_CONFIG.app.pricingDisclaimer,
  ];

  return {
    options,
    cheapestOptionId: cheapest.id,
    cheapestOptionName: cheapest.name,
    recommendedOptionId,
    peakTrafficRps,
    averageTrafficRps,
    storageCost,
    dataTransferCost,
    hourlyIaasBreakdown,
    reservedSizing: {
      vmId: toVmSizeId(reservedPick.vm.id),
      vmName: reservedPick.vm.name,
      instanceCount: reservedPick.instances,
      hourlyRateINR: reservedPick.vm.hourlyRateINR,
      discountedHourlyRateINR: discountedHourlyRate,
      billedHours: monthlyHours,
      effectiveCapacityRps: round2(
        reservedPick.instances * reservedPick.vm.capacityRps * targetUtilization
      ),
      rawCapacityRps: round2(reservedPick.instances * reservedPick.vm.capacityRps),
    },
    onPremiseBreakdown: {
      oneTimeServerPrice: onPremCfg.oneTimeServerPriceINR,
      amortizationMonths: onPremCfg.amortizationMonths,
      amortizedMonthlyServerCost: amortizedServerCost,
      monthlyPowerAndUpkeep: upkeepCost,
      equivalentRawCapacityRps: onPremRawCap,
      equivalentEffectiveCapacityRps: onPremEffectiveCap,
      exceedsEffectiveCapacity,
      exceedsRawCapacity,
      estimatedServersNeededAtPeak,
    },
    warnings,
    explanations,
    assumptions,
  };
}

/**
 * BONUS A: Break-Even Analysis — Cloud vs On-Premise cumulative expenditure.
 * Returns the exact month where cumulative On-Premise spending becomes cheaper
 * than cumulative Cloud spending, or `null` if it never occurs in `horizonMonths`.
 */
export function calculateBreakEven(
  costComparison: CostComparisonResult,
  horizonMonths: number = CLOUD_CONFIG.breakEvenHorizonMonths
): BreakEvenResult {
  // Compare On-Premise against the cheapest cloud option (excluding On-Premise)
  const cloudOptions = costComparison.options.filter((o) => o.id !== "on-premise");
  const cheapestCloud = cloudOptions.reduce((best, cur) =>
    cur.totalMonthlyCost < best.totalMonthlyCost ? cur : best
  );

  const onPremCfg = CLOUD_CONFIG.rateCard.onPremise;
  const upfront = onPremCfg.oneTimeServerPriceINR;
  const onPremRecurringMonthly = round2(
    onPremCfg.monthlyPowerAndUpkeepINR +
      costComparison.storageCost +
      costComparison.dataTransferCost
  );
  const cloudMonthly = cheapestCloud.totalMonthlyCost;

  const points: BreakEvenPoint[] = [];
  let breakEvenMonth: number | null = null;

  for (let m = 0; m <= horizonMonths; m++) {
    const cloudCum = round2(cloudMonthly * m);
    const onPremCum = round2(upfront + onPremRecurringMonthly * m);

    points.push({
      month: m,
      cloudCumulativeINR: cloudCum,
      onPremiseCumulativeINR: onPremCum,
      cloudMonthlyINR: cloudMonthly,
      onPremiseMonthlyINR: onPremRecurringMonthly,
    });

    if (m > 0 && breakEvenMonth === null && onPremCum < cloudCum) {
      breakEvenMonth = m;
    }
  }

  let summary: string;
  if (cloudMonthly <= onPremRecurringMonthly) {
    summary = `On-Premise never breaks even against ${cheapestCloud.name} (₹${cloudMonthly.toLocaleString("en-IN")}/mo) because On-Premise recurring costs alone (₹${onPremRecurringMonthly.toLocaleString("en-IN")}/mo for upkeep + storage + transfer) are already equal to or higher than the cloud monthly bill.`;
  } else if (breakEvenMonth !== null) {
    summary = `On-Premise becomes cheaper than ${cheapestCloud.name} in Month ${breakEvenMonth} (${(breakEvenMonth / 12).toFixed(1)} years).`;
  } else {
    const theoreticalMonth = Math.ceil(upfront / (cloudMonthly - onPremRecurringMonthly));
    summary = `On-Premise does not break even within the displayed ${horizonMonths}-month horizon (at the current gap of ₹${round2(cloudMonthly - onPremRecurringMonthly).toLocaleString("en-IN")}/mo, break-even would require ~${theoreticalMonth} months).`;
  }

  return {
    horizonMonths,
    comparisonCloudOptionName: cheapestCloud.name,
    cloudMonthlyCostINR: cloudMonthly,
    onPremiseUpfrontINR: upfront,
    onPremiseMonthlyRecurringINR: onPremRecurringMonthly,
    onPremiseAmortizedMonthlyINR: round2(
      onPremCfg.oneTimeServerPriceINR / onPremCfg.amortizationMonths +
        onPremCfg.monthlyPowerAndUpkeepINR
    ),
    breakEvenMonth,
    summary,
    points,
    assumptions: [
      `Cloud baseline uses the cheapest cloud option (${cheapestCloud.name} at ₹${cloudMonthly.toLocaleString("en-IN")}/mo).`,
      `On-Premise cash-flow includes ₹${upfront.toLocaleString("en-IN")} upfront hardware purchase at Month 0 plus ₹${onPremRecurringMonthly.toLocaleString("en-IN")}/mo recurring upkeep, storage, and transfer.`,
      "Does not assume inflation, hardware failure replacement, or staff salaries beyond the supplied ABES Cloud rate card.",
    ],
  };
}

/**
 * BONUS B: Mixed Pricing Plan Optimizer.
 * Evaluates every possible reserved base instance count r in [0..peakInstances]
 * for a uniform IaaS VM size (Smallest VM selected for peak, or Small when peak > 70 req/s
 * to allow fine-grained base/burst splitting!).
 *
 * Total monthly compute for r reserved + on-demand burst:
 *   reservedCost = r * (rate * 0.60) * 720
 *   onDemandBurstCost = SUM(MAX(0, required[h] - r) * rate) * 30
 */
export function calculateMixedPricingPlan(
  input: WorkloadInput,
  costComparison?: CostComparisonResult
): MixedPricingResult {
  const { targetUtilization, minimumInstances, monthlyBillingDays, monthlyHours } =
    CLOUD_CONFIG.systemParameters;
  const storageCost =
    costComparison?.storageCost ??
    round2(input.storageGB * CLOUD_CONFIG.rateCard.storage.perGBMonthINR);
  const dataTransferCost =
    costComparison?.dataTransferCost ??
    round2(input.dataOutGB * CLOUD_CONFIG.rateCard.dataTransferOut.perGBINR);

  // Use VM Small as the fine-grained building block for mixed reserved + on-demand optimization,
  // because all 3 IaaS VMs share the exact same ₹0.04 per req/s rate card ratio and Small allows
  // optimal integer step sizing of the reserved base load!
  const vm = CLOUD_CONFIG.rateCard.iaas.small;
  const requiredPerHour = input.trafficCurve.map((traffic) =>
    calculateRequiredInstances(traffic, vm.capacityRps, targetUtilization, minimumInstances)
  );
  const peakRequiredInstances = Math.max(minimumInstances, ...requiredPerHour);
  const discountedRate = vm.hourlyRateINR * CLOUD_CONFIG.rateCard.reservedIaas.multiplier;

  const pureOnDemandCompute = round2(
    requiredPerHour.reduce((s, req) => s + req * vm.hourlyRateINR, 0) * monthlyBillingDays
  );
  const pureReservedCompute = round2(peakRequiredInstances * discountedRate * monthlyHours);

  const candidates: MixedPlanCandidate[] = [];
  let best = {
    reservedCount: 0,
    reservedMonthlyCostINR: 0,
    onDemandMonthlyCostINR: pureOnDemandCompute,
    computeTotalINR: pureOnDemandCompute,
  };

  for (let r = 0; r <= peakRequiredInstances; r++) {
    const reservedMonthlyCostINR = round2(r * discountedRate * monthlyHours);
    const dailyBurstCost = requiredPerHour.reduce(
      (sum, req) => sum + Math.max(0, req - r) * vm.hourlyRateINR,
      0
    );
    const onDemandMonthlyCostINR = round2(dailyBurstCost * monthlyBillingDays);
    const computeTotalINR = round2(reservedMonthlyCostINR + onDemandMonthlyCostINR);

    candidates.push({
      reservedCount: r,
      reservedMonthlyCostINR,
      onDemandMonthlyCostINR,
      computeTotalINR,
      savingsVsOnDemandINR: round2(pureOnDemandCompute - computeTotalINR),
      isOptimal: false,
    });

    if (computeTotalINR < best.computeTotalINR) {
      best = {
        reservedCount: r,
        reservedMonthlyCostINR,
        onDemandMonthlyCostINR,
        computeTotalINR,
      };
    }
  }

  for (const c of candidates) {
    if (c.reservedCount === best.reservedCount) {
      c.isOptimal = true;
    }
  }

  const onDemandPeakCapacityInstances = Math.max(0, peakRequiredInstances - best.reservedCount);
  const savingsVsPureOnDemandINR = round2(pureOnDemandCompute - best.computeTotalINR);
  const savingsVsPureOnDemandPct =
    pureOnDemandCompute > 0
      ? round2((savingsVsPureOnDemandINR / pureOnDemandCompute) * 100)
      : 0;
  const savingsVsPureReservedINR = round2(pureReservedCompute - best.computeTotalINR);

  const explanation =
    best.reservedCount === 0
      ? `Pure On-Demand (0 reserved + up to ${peakRequiredInstances} on-demand) is optimal because traffic stays below the 60% duty-cycle break-even threshold.`
      : best.reservedCount === peakRequiredInstances
        ? `Pure Reserved (${peakRequiredInstances} reserved + 0 on-demand) is optimal because demand remains consistently above 60% of peak capacity throughout the day.`
        : `Run ${best.reservedCount} Reserved ${vm.shortName} instance(s) for steady base load (40% off, 720 hrs) and burst up to ${onDemandPeakCapacityInstances} On-Demand ${vm.shortName} instance(s) only during peak hours. This saves ₹${savingsVsPureOnDemandINR.toLocaleString("en-IN")} (${savingsVsPureOnDemandPct}%) vs pure On-Demand and ₹${savingsVsPureReservedINR.toLocaleString("en-IN")} vs pure Reserved.`;

  return {
    vmId: vm.id,
    vmName: vm.name,
    peakRequiredInstances,
    recommendedReservedCount: best.reservedCount,
    onDemandPeakCapacityInstances,
    computeCostINR: best.computeTotalINR,
    storageCostINR: storageCost,
    dataTransferCostINR: dataTransferCost,
    totalMonthlyCostINR: round2(best.computeTotalINR + storageCost + dataTransferCost),
    pureOnDemandComputeINR: pureOnDemandCompute,
    pureReservedComputeINR: pureReservedCompute,
    savingsVsPureOnDemandINR,
    savingsVsPureOnDemandPct,
    savingsVsPureReservedINR,
    explanation,
    candidates,
    assumptions: [
      `Evaluates integer splits using ${vm.name} (100 req/s raw / 70 req/s effective at 70% utilization, ₹4/hr on-demand, ₹2.40/hr reserved).`,
      "A reserved instance becomes cheaper than on-demand when it is utilized for more than 60% of the month (> 14.4 hours/day).",
      "Does not apply a scale-up delay inside the pricing-mix optimizer; evaluate delay impact separately in the Elasticity Simulator.",
    ],
  };
}

/**
 * Convenience aggregator used by POST /api/estimate and server-side scenario persistence.
 */
export function runFullEstimate(input: WorkloadInput): FullEstimateResult {
  const normalized = {
    scenarioName: input.scenarioName,
    businessName: input.businessName && input.businessName.trim().length > 0 ? input.businessName.trim() : input.scenarioName,
    users: input.users,
    storageGB: input.storageGB,
    dataOutGB: input.dataOutGB,
    osControlRequired: input.osControlRequired,
    campusDataRequired: input.campusDataRequired,
    readyToUseSoftware: Boolean(input.readyToUseSoftware),
    needsPublicBurst: Boolean(input.needsPublicBurst),
    isSharedMultiOrg: Boolean(input.isSharedMultiOrg),
    trafficTemplate: input.trafficTemplate ?? "custom",
    trafficCurve: [...input.trafficCurve],
  };

  const recommendation = evaluateRecommendations(normalized);
  const costComparison = calculateCostComparison(normalized, recommendation);

  // Run default elasticity simulation matching the recommended model's natural instance type
  const defaultInstanceType =
    recommendation.serviceModel === "IaaS"
      ? costComparison.reservedSizing.vmId
      : "paas";

  const elasticitySimulation = runElasticitySimulation({
    trafficCurve: normalized.trafficCurve,
    instanceType: defaultInstanceType,
    targetUtilization: CLOUD_CONFIG.systemParameters.targetUtilization,
    minimumInstances: CLOUD_CONFIG.systemParameters.minimumInstances,
    scaleUpDelayHours: CLOUD_CONFIG.systemParameters.scaleUpDelayHours,
  });

  const mixedPricingPlan = calculateMixedPricingPlan(normalized, costComparison);
  const breakEvenAnalysis = calculateBreakEven(costComparison);

  const warnings = [...costComparison.warnings];
  if (
    elasticitySimulation.summary.slaBreachCount > 0 &&
    !warnings.some((w) => w.includes("SLA breach"))
  ) {
    warnings.push(
      `Elasticity simulation (${elasticitySimulation.instanceName}) detected ${elasticitySimulation.summary.slaBreachCount} SLA breach hour(s): ${elasticitySimulation.summary.slaBreachLabels.join(", ")}.`
    );
  }

  return {
    success: true,
    generatedAt: new Date().toISOString(),
    currency: "INR",
    disclaimer: CLOUD_CONFIG.app.pricingDisclaimer,
    workload: normalized,
    recommendation,
    costComparison,
    elasticitySimulation,
    mixedPricingPlan,
    breakEvenAnalysis,
    warnings,
  };
}
