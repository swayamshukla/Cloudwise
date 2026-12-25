import {
  CLOUD_CONFIG,
  ELASTICITY_INSTANCES,
  calculateRequiredInstances,
} from "@/config/cloud-config";
import type {
  ElasticityHourPoint,
  ElasticitySimulationInput,
  ElasticitySimulationResult,
  ScalingEventType,
} from "@/lib/types";
import { HOUR_LABELS } from "@/lib/traffic-templates";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Chronological hour-by-hour elasticity simulation engine.
 *
 * Implements the mandatory scale-up delay rule:
 *   A newly required instance cannot serve traffic until `scaleUpDelayHours` later.
 *
 * At each hour h (0..23):
 *   1. Activate any previously scheduled instances whose readyHour === h.
 *   2. Compute requiredInstances[h] = MAX(minimumInstances, CEILING(traffic[h] / (capacity * targetUtilization))).
 *   3. Compare requiredInstances[h] against currently active + already pending instances:
 *      - If required < active: scale down immediately to required (and clear unneeded pending queue).
 *      - If required < active + pending: trim excess pending scale-ups.
 *      - If required > active + pending: schedule delta new instances to become ready at h + delay
 *        (if delay === 0, activate immediately in the same hour).
 *   4. Compute effectiveCapacity = activeInstances * capacity * targetUtilization.
 *   5. Mark SLA breach whenever traffic[h] > effectiveCapacity.
 */
export function runElasticitySimulation(
  input: ElasticitySimulationInput
): ElasticitySimulationResult {
  const {
    trafficCurve,
    instanceType,
    targetUtilization,
    minimumInstances,
    scaleUpDelayHours,
  } = input;

  if (trafficCurve.length !== CLOUD_CONFIG.systemParameters.simulationDurationHours) {
    throw new Error(
      `Elasticity simulation requires exactly ${CLOUD_CONFIG.systemParameters.simulationDurationHours} hourly traffic values.`
    );
  }
  for (let i = 0; i < trafficCurve.length; i++) {
    if (!Number.isFinite(trafficCurve[i]) || trafficCurve[i] < 0) {
      throw new Error(`Traffic value at hour ${HOUR_LABELS[i]} must be a non-negative finite number.`);
    }
  }

  const spec = ELASTICITY_INSTANCES[instanceType];
  if (!spec) {
    throw new Error(`Unsupported instance type: ${instanceType}`);
  }

  const effectivePerInstance = spec.capacityRps * targetUtilization;
  const requiredByHour = trafficCurve.map((traffic) =>
    calculateRequiredInstances(traffic, spec.capacityRps, targetUtilization, minimumInstances)
  );

  const peakTrafficRps = Math.max(...trafficCurve);
  const averageTrafficRps = round2(
    trafficCurve.reduce((sum, v) => sum + v, 0) / trafficCurve.length
  );
  const peakRequiredInstances = Math.max(minimumInstances, ...requiredByHour);

  // Track scheduled scale-ups as { readyHour, count }
  let pendingQueue: Array<{ readyHour: number; count: number }> = [];
  let activeInstances = minimumInstances;
  let maxActiveInstances = activeInstances;
  let scalingEventsCount = 0;

  const hourly: ElasticityHourPoint[] = [];

  for (let h = 0; h < trafficCurve.length; h++) {
    const traffic = trafficCurve[h];
    const required = requiredByHour[h];

    let activatedNow = 0;
    const stillPending: Array<{ readyHour: number; count: number }> = [];
    for (const item of pendingQueue) {
      if (item.readyHour <= h) {
        activatedNow += item.count;
      } else {
        stillPending.push(item);
      }
    }
    pendingQueue = stillPending;
    activeInstances += activatedNow;

    let scalingEvent: ScalingEventType = h === 0 ? "initial" : "steady";
    const notes: string[] = [];

    if (activatedNow > 0) {
      scalingEvent = "scale_up_active";
      scalingEventsCount++;
      notes.push(`+${activatedNow} instance(s) became active after delay`);
    }

    const totalPendingCount = () => pendingQueue.reduce((s, p) => s + p.count, 0);

    if (required < activeInstances) {
      const removed = activeInstances - required;
      activeInstances = required;
      pendingQueue = [];
      scalingEvent = "scale_down";
      scalingEventsCount++;
      notes.push(`Scaled down -${removed} instance(s)`);
    } else if (required < activeInstances + totalPendingCount()) {
      // Trim excess pending instances no longer needed
      let toKeep = required - activeInstances;
      const trimmed: Array<{ readyHour: number; count: number }> = [];
      for (const item of pendingQueue) {
        if (toKeep <= 0) break;
        const kept = Math.min(item.count, toKeep);
        trimmed.push({ readyHour: item.readyHour, count: kept });
        toKeep -= kept;
      }
      pendingQueue = trimmed;
    } else if (required > activeInstances + totalPendingCount()) {
      const neededNew = required - (activeInstances + totalPendingCount());
      if (scaleUpDelayHours === 0) {
        activeInstances += neededNew;
        scalingEvent = "scale_up_active";
        scalingEventsCount++;
        notes.push(`+${neededNew} instance(s) activated immediately (0h delay)`);
      } else {
        const readyHour = h + scaleUpDelayHours;
        pendingQueue.push({ readyHour, count: neededNew });
        scalingEvent = activatedNow > 0 ? "scale_up_delayed" : "scale_up_delayed";
        scalingEventsCount++;
        const readyLabel =
          readyHour < 24 ? HOUR_LABELS[readyHour] : `next day ${HOUR_LABELS[readyHour % 24]}`;
        notes.push(`Requested +${neededNew} instance(s); ready at ${readyLabel}`);
      }
    }

    if (activeInstances > maxActiveInstances) {
      maxActiveInstances = activeInstances;
    }

    const effectiveCapacityRps = round2(activeInstances * effectivePerInstance);
    const rawCapacityRps = round2(activeInstances * spec.capacityRps);
    const servedCapacityRps = round2(Math.min(traffic, effectiveCapacityRps));
    const slaBreach = traffic > effectiveCapacityRps + 1e-9;
    const slaDeficitRps = slaBreach ? round2(traffic - effectiveCapacityRps) : 0;
    const utilizationPct =
      rawCapacityRps > 0 ? round2((traffic / rawCapacityRps) * 100) : 0;

    if (slaBreach) {
      notes.push(`SLA breach: demand exceeds effective capacity by ${slaDeficitRps} req/s`);
    }

    const hourlyDynamicCost = round2(activeInstances * spec.hourlyRateINR);
    const hourlyFixedPeakCost = round2(peakRequiredInstances * spec.hourlyRateINR);

    hourly.push({
      hour: h,
      label: HOUR_LABELS[h],
      traffic,
      requiredInstances: required,
      activeInstances,
      pendingInstances: totalPendingCount(),
      effectiveCapacityRps,
      rawCapacityRps,
      servedCapacityRps,
      utilizationPct,
      slaBreach,
      slaDeficitRps,
      scalingEvent,
      scalingNote: notes.length > 0 ? notes.join("; ") : "Stable capacity",
      hourlyDynamicCost,
      hourlyFixedPeakCost,
    });
  }

  const totalDemandRpsHours = round2(hourly.reduce((s, p) => s + p.traffic, 0));
  const totalFixedEffectiveCapRpsHours = round2(
    peakRequiredInstances * effectivePerInstance * hourly.length
  );
  const totalDynamicEffectiveCapRpsHours = round2(
    hourly.reduce((s, p) => s + p.effectiveCapacityRps, 0)
  );

  const overProvisioningWastePct =
    totalFixedEffectiveCapRpsHours > 0
      ? round2(
          Math.max(
            0,
            ((totalFixedEffectiveCapRpsHours - totalDemandRpsHours) /
              totalFixedEffectiveCapRpsHours) *
              100
          )
        )
      : 0;

  const dynamicUnusedCapacityPct =
    totalDynamicEffectiveCapRpsHours > 0
      ? round2(
          Math.max(
            0,
            ((totalDynamicEffectiveCapRpsHours - totalDemandRpsHours) /
              totalDynamicEffectiveCapRpsHours) *
              100
          )
        )
      : 0;

  const totalDynamicDailyCost = round2(hourly.reduce((s, p) => s + p.hourlyDynamicCost, 0));
  const fixedPeakDailyCost = round2(hourly.reduce((s, p) => s + p.hourlyFixedPeakCost, 0));
  const monthlyDays = CLOUD_CONFIG.systemParameters.monthlyBillingDays;

  const totalDynamicMonthlyCost = round2(totalDynamicDailyCost * monthlyDays);
  const fixedPeakMonthlyCost = round2(fixedPeakDailyCost * monthlyDays);
  const moneySavedDaily = round2(fixedPeakDailyCost - totalDynamicDailyCost);
  const moneySavedMonthly = round2(fixedPeakMonthlyCost - totalDynamicMonthlyCost);
  const savingsPercentage =
    fixedPeakDailyCost > 0 ? round2((moneySavedDaily / fixedPeakDailyCost) * 100) : 0;

  const slaBreachHours = hourly.filter((p) => p.slaBreach).map((p) => p.hour);
  const slaBreachLabels = slaBreachHours.map((h) => HOUR_LABELS[h]);

  return {
    instanceType,
    instanceName: spec.name,
    hourlyRateINR: spec.hourlyRateINR,
    instanceCapacityRps: spec.capacityRps,
    targetUtilization,
    minimumInstances,
    scaleUpDelayHours,
    hourly,
    summary: {
      peakTrafficRps,
      averageTrafficRps,
      peakRequiredInstances,
      maxActiveInstances,
      totalDemandRpsHours,
      totalFixedEffectiveCapRpsHours,
      totalDynamicEffectiveCapRpsHours,
      overProvisioningWastePct,
      dynamicUnusedCapacityPct,
      totalDynamicDailyCost,
      totalDynamicMonthlyCost,
      fixedPeakDailyCost,
      fixedPeakMonthlyCost,
      moneySavedDaily,
      moneySavedMonthly,
      savingsPercentage,
      slaBreachCount: slaBreachHours.length,
      slaBreachHours,
      slaBreachLabels,
      scalingEventsCount,
    },
    assumptions: [
      `Simulation starts at hour 00:00 with ${minimumInstances} active instance(s) (minimum floor).`,
      `Required instances per hour = MAX(${minimumInstances}, CEILING(traffic / (${spec.capacityRps} * ${targetUtilization.toFixed(2)}))).`,
      `Newly required instances wait ${scaleUpDelayHours} hour(s) before becoming active and serving traffic.`,
      "Scale-down happens immediately once demand drops below active capacity, freeing unneeded instances.",
      "SLA breach is flagged whenever hourly traffic exceeds active effective capacity (activeInstances × capacity × targetUtilization).",
      "Over-provisioning waste % = ((Fixed Peak Effective Capacity − Total Demand) / Fixed Peak Effective Capacity) × 100.",
      `Monthly cost projections repeat the 24-hour pattern across ${monthlyDays} days (${monthlyDays * 24} hours).`,
    ],
  };
}
