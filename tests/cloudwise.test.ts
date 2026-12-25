import { describe, expect, it, afterEach } from "vitest";
import {
  CLOUD_CONFIG,
  calculateRequiredInstances,
} from "@/config/cloud-config";
import {
  calculateBreakEven,
  calculateCostComparison,
  calculateMixedPricingPlan,
  runFullEstimate,
  selectSmallestVmForTraffic,
} from "@/lib/cost-engine";
import { runElasticitySimulation } from "@/lib/elasticity-engine";
import { evaluateRecommendations } from "@/lib/recommendation-engine";
import { classifyDatabaseError } from "@/lib/prisma";
import { SAMPLE_SCENARIO } from "@/lib/traffic-templates";
import {
  parseNaturalLanguageWorkload,
  scenarioIdSchema,
  workloadInputSchema,
} from "@/lib/validation";
import { GET as healthGet } from "@/app/health/route";
import { POST as estimatePost } from "@/app/api/estimate/route";

describe("Central Config & Instance Calculation Formula", () => {
  it("exposes exact ABES Cloud Hackathon 2026 system parameters and rate card", () => {
    expect(CLOUD_CONFIG.systemParameters.targetUtilization).toBe(0.7);
    expect(CLOUD_CONFIG.systemParameters.minimumInstances).toBe(1);
    expect(CLOUD_CONFIG.systemParameters.scaleUpDelayHours).toBe(1);
    expect(CLOUD_CONFIG.systemParameters.simulationDurationHours).toBe(24);
    expect(CLOUD_CONFIG.systemParameters.monthlyBillingDays).toBe(30);
    expect(CLOUD_CONFIG.systemParameters.monthlyHours).toBe(720);

    expect(CLOUD_CONFIG.rateCard.iaas.small.hourlyRateINR).toBe(4);
    expect(CLOUD_CONFIG.rateCard.iaas.small.capacityRps).toBe(100);
    expect(CLOUD_CONFIG.rateCard.iaas.medium.hourlyRateINR).toBe(8);
    expect(CLOUD_CONFIG.rateCard.iaas.medium.capacityRps).toBe(200);
    expect(CLOUD_CONFIG.rateCard.iaas.large.hourlyRateINR).toBe(16);
    expect(CLOUD_CONFIG.rateCard.iaas.large.capacityRps).toBe(400);
    expect(CLOUD_CONFIG.rateCard.reservedIaas.discountRate).toBe(0.4);
    expect(CLOUD_CONFIG.rateCard.paas.hourlyRateINR).toBe(6);
    expect(CLOUD_CONFIG.rateCard.paas.capacityRps).toBe(150);
    expect(CLOUD_CONFIG.rateCard.saas.perUserPerMonthINR).toBe(150);
    expect(CLOUD_CONFIG.rateCard.onPremise.oneTimeServerPriceINR).toBe(240000);
    expect(CLOUD_CONFIG.rateCard.onPremise.amortizationMonths).toBe(36);
    expect(CLOUD_CONFIG.rateCard.onPremise.monthlyPowerAndUpkeepINR).toBe(3000);
    expect(CLOUD_CONFIG.rateCard.storage.perGBMonthINR).toBe(2);
    expect(CLOUD_CONFIG.rateCard.dataTransferOut.perGBINR).toBe(5);
  });

  it("handles zero traffic with minimum instance floor = 1", () => {
    expect(calculateRequiredInstances(0, 100)).toBe(1);
    expect(calculateRequiredInstances(0, 400)).toBe(1);
  });

  it("handles very low traffic", () => {
    expect(calculateRequiredInstances(1, 100)).toBe(1);
    expect(calculateRequiredInstances(5, 150)).toBe(1);
  });

  it("handles traffic EXACTLY at 70% instance capacity without floating-point overshoot", () => {
    expect(calculateRequiredInstances(70, 100, 0.7, 1)).toBe(1);
    expect(calculateRequiredInstances(140, 200, 0.7, 1)).toBe(1);
    expect(calculateRequiredInstances(280, 400, 0.7, 1)).toBe(1);
    expect(calculateRequiredInstances(105, 150, 0.7, 1)).toBe(1);
  });

  it("handles traffic JUST ABOVE 70% instance capacity by scaling up", () => {
    expect(calculateRequiredInstances(71, 100, 0.7, 1)).toBe(2);
    expect(calculateRequiredInstances(141, 200, 0.7, 1)).toBe(2);
    expect(calculateRequiredInstances(281, 400, 0.7, 1)).toBe(2);
    expect(calculateRequiredInstances(106, 150, 0.7, 1)).toBe(2);
  });

  it("handles traffic at raw peak capacity and exceeding single instance capacity", () => {
    expect(calculateRequiredInstances(100, 100, 0.7, 1)).toBe(2);
    expect(calculateRequiredInstances(400, 400, 0.7, 1)).toBe(2);
    expect(calculateRequiredInstances(450, 400, 0.7, 1)).toBe(2);
    expect(calculateRequiredInstances(500, 100, 0.7, 1)).toBe(8);
  });

  it("selects smallest single VM for traffic and scales multiple Large VMs beyond 280 req/s", () => {
    expect(selectSmallestVmForTraffic(0)).toMatchObject({ vm: { id: "iaas-small" }, instances: 1 });
    expect(selectSmallestVmForTraffic(70)).toMatchObject({ vm: { id: "iaas-small" }, instances: 1 });
    expect(selectSmallestVmForTraffic(71)).toMatchObject({ vm: { id: "iaas-medium" }, instances: 1 });
    expect(selectSmallestVmForTraffic(140)).toMatchObject({ vm: { id: "iaas-medium" }, instances: 1 });
    expect(selectSmallestVmForTraffic(200)).toMatchObject({ vm: { id: "iaas-large" }, instances: 1 });
    expect(selectSmallestVmForTraffic(280)).toMatchObject({ vm: { id: "iaas-large" }, instances: 1 });
    expect(selectSmallestVmForTraffic(281)).toMatchObject({ vm: { id: "iaas-large" }, instances: 2 });
  });
});

describe("Elasticity Simulation Engine (Chronological 1h Scale-Up Delay)", () => {
  it("handles increasing traffic with 1-hour scale-up delay and marks exact SLA breach hour", () => {
    const curve = Array(24).fill(20);
    curve[5] = 100; // needs 2 Small VMs (effective 70 each), but only 1 active until hour 6
    curve[6] = 100; // hour 6: 2nd VM activates -> NO breach!

    const sim = runElasticitySimulation({
      trafficCurve: curve,
      instanceType: "iaas-small",
      targetUtilization: 0.7,
      minimumInstances: 1,
      scaleUpDelayHours: 1,
    });

    expect(sim.hourly[4].requiredInstances).toBe(1);
    expect(sim.hourly[4].activeInstances).toBe(1);
    expect(sim.hourly[4].slaBreach).toBe(false);

    expect(sim.hourly[5].requiredInstances).toBe(2);
    expect(sim.hourly[5].activeInstances).toBe(1);
    expect(sim.hourly[5].slaBreach).toBe(true);

    expect(sim.hourly[6].requiredInstances).toBe(2);
    expect(sim.hourly[6].activeInstances).toBe(2);
    expect(sim.hourly[6].slaBreach).toBe(false);

    expect(sim.summary.slaBreachHours).toEqual([5]);
    expect(sim.summary.slaBreachCount).toBe(1);
  });

  it("handles decreasing traffic by scaling down cleanly to minimum floor", () => {
    const curve = Array(24).fill(20);
    curve[10] = 200; // req 3
    curve[11] = 200; // active becomes 3
    curve[12] = 10; // scales back down to 1

    const sim = runElasticitySimulation({
      trafficCurve: curve,
      instanceType: "iaas-small",
      targetUtilization: 0.7,
      minimumInstances: 1,
      scaleUpDelayHours: 1,
    });

    expect(sim.hourly[11].activeInstances).toBe(3);
    expect(sim.hourly[12].requiredInstances).toBe(1);
    expect(sim.hourly[12].activeInstances).toBe(1);
    expect(sim.hourly[12].scalingEvent).toBe("scale_down");
  });

  it("produces zero breaches with 0-hour scale-up delay", () => {
    const sim = runElasticitySimulation({
      trafficCurve: SAMPLE_SCENARIO.trafficCurve,
      instanceType: "paas",
      targetUtilization: 0.7,
      minimumInstances: 1,
      scaleUpDelayHours: 0,
    });
    expect(sim.summary.slaBreachCount).toBe(0);
    expect(sim.summary.moneySavedMonthly).toBeGreaterThan(0);
    expect(sim.summary.overProvisioningWastePct).toBeGreaterThan(0);
  });

  it("rejects non-24-hour curves", () => {
    expect(() =>
      runElasticitySimulation({
        trafficCurve: [10, 20, 30],
        instanceType: "iaas-small",
        targetUtilization: 0.7,
        minimumInstances: 1,
        scaleUpDelayHours: 1,
      })
    ).toThrow(/24/);
  });
});

describe("Cost Calculation Engine — All Five Models + Bonuses", () => {
  it("calculates exact monthly costs for the PDF College ERP sample scenario", () => {
    const result = calculateCostComparison(SAMPLE_SCENARIO);
    const byId = Object.fromEntries(result.options.map((o) => [o.id, o]));

    // Shared add-ons: 100 GB * ₹2 = ₹200; 50 GB * ₹5 = ₹250
    expect(result.storageCost).toBe(200);
    expect(result.dataTransferCost).toBe(250);

    // On-Demand IaaS daily sum:
    // 13 Small hrs (00..07, 19..23) * ₹4 = ₹52
    // 6 Medium hrs (08, 09, 15, 16, 17, 18) * ₹8 = ₹48
    // 5 Large hrs (10, 11, 12, 13, 14) * ₹16 = ₹80
    // Daily = ₹180 -> 30-day compute = ₹5,400 -> Total = ₹5,850
    expect(byId["on-demand-iaas"].computeCost).toBe(5400);
    expect(byId["on-demand-iaas"].totalMonthlyCost).toBe(5850);

    // Reserved IaaS: peak 200 req/s -> 1× Large (₹16/hr * 0.60 = ₹9.60/hr) * 720 = ₹6,912
    expect(byId["reserved-iaas"].computeCost).toBe(6912);
    expect(byId["reserved-iaas"].totalMonthlyCost).toBe(7362);

    // SaaS: 800 users * ₹150 = ₹1,20,000 + ₹200 + ₹250 = ₹1,20,450
    expect(byId["saas"].computeCost).toBe(120000);
    expect(byId["saas"].totalMonthlyCost).toBe(120450);

    // On-Premise: (240000 / 36) + 3000 = 6666.67 + 3000 = 9666.67 -> Total = 10116.67
    expect(byId["on-premise"].computeCost).toBeCloseTo(9666.67, 2);
    expect(byId["on-premise"].totalMonthlyCost).toBeCloseTo(10116.67, 2);

    // PaaS: verify exact active simulated count × ₹6 × 30 matches elasticity engine
    const paasSim = runElasticitySimulation({
      trafficCurve: SAMPLE_SCENARIO.trafficCurve,
      instanceType: "paas",
      targetUtilization: 0.7,
      minimumInstances: 1,
      scaleUpDelayHours: 1,
    });
    expect(byId["paas"].computeCost).toBe(paasSim.summary.totalDynamicMonthlyCost);
    expect(byId["paas"].totalMonthlyCost).toBe(paasSim.summary.totalDynamicMonthlyCost + 450);
  });

  it("flags On-Premise capacity warning when peak traffic exceeds 400 req/s", () => {
    const highLoad = {
      ...SAMPLE_SCENARIO,
      trafficCurve: Array(24).fill(450),
    };
    const result = calculateCostComparison(highLoad);
    expect(result.onPremiseBreakdown.exceedsRawCapacity).toBe(true);
    expect(result.onPremiseBreakdown.exceedsEffectiveCapacity).toBe(true);
    expect(result.warnings.some((w) => w.includes("On-premise"))).toBe(true);
  });

  it("Bonus A Break-Even returns null when cloud monthly cost <= on-premise recurring", () => {
    const cost = calculateCostComparison({
      ...SAMPLE_SCENARIO,
      trafficCurve: Array(24).fill(10), // tiny workload: cloud << ₹3,450 recurring
    });
    const be = calculateBreakEven(cost, 60);
    expect(be.breakEvenMonth).toBeNull();
    expect(be.summary.toLowerCase()).toContain("never");
  });

  it("Bonus A Break-Even calculates exact month when on-premise becomes cheaper", () => {
    const cost = calculateCostComparison({
      ...SAMPLE_SCENARIO,
      users: 100,
      trafficCurve: Array(24).fill(500), // high steady traffic -> expensive cloud
    });
    const be = calculateBreakEven(cost, 60);
    expect(be.breakEvenMonth).not.toBeNull();
    expect(be.breakEvenMonth!).toBeGreaterThan(0);
    expect(be.breakEvenMonth!).toBeLessThanOrEqual(60);
  });

  it("Bonus B Mixed Pricing Plan beats or ties both pure On-Demand and pure Reserved", () => {
    const mixed = calculateMixedPricingPlan(SAMPLE_SCENARIO);
    expect(mixed.computeCostINR).toBeLessThanOrEqual(mixed.pureOnDemandComputeINR);
    expect(mixed.computeCostINR).toBeLessThanOrEqual(mixed.pureReservedComputeINR);
    expect(mixed.candidates.length).toBe(mixed.peakRequiredInstances + 1);
    expect(mixed.candidates.filter((c) => c.isOptimal).length).toBe(1);
    expect(mixed.savingsVsPureOnDemandINR).toBeGreaterThanOrEqual(0);
  });
});

describe("Transparent Recommendation Engine", () => {
  it("recommends IaaS when OS control is required", () => {
    const rec = evaluateRecommendations({
      ...SAMPLE_SCENARIO,
      osControlRequired: true,
    });
    expect(rec.serviceModel).toBe("IaaS");
    expect(rec.serviceRuleId).toBe("S1");
  });

  it("recommends PaaS by default when OS control is not required", () => {
    const rec = evaluateRecommendations(SAMPLE_SCENARIO);
    expect(rec.serviceModel).toBe("PaaS");
    expect(rec.serviceRuleId).toBe("S3");
    expect(rec.deploymentModel).toBe("Public Cloud");
    expect(rec.deploymentRuleId).toBe("D4");
  });

  it("recommends SaaS when readyToUseSoftware is true and OS control is false", () => {
    const rec = evaluateRecommendations({
      ...SAMPLE_SCENARIO,
      osControlRequired: false,
      readyToUseSoftware: true,
    });
    expect(rec.serviceModel).toBe("SaaS");
    expect(rec.serviceRuleId).toBe("S2");
  });

  it("recommends Private Cloud when campus data required and peak <= 280 req/s", () => {
    const rec = evaluateRecommendations({
      ...SAMPLE_SCENARIO,
      campusDataRequired: true,
    });
    expect(rec.deploymentModel).toBe("Private Cloud");
    expect(rec.deploymentRuleId).toBe("D2");
  });

  it("recommends Hybrid Cloud when campus data required and peak > 280 req/s", () => {
    const rec = evaluateRecommendations({
      ...SAMPLE_SCENARIO,
      campusDataRequired: true,
      trafficCurve: Array(24).fill(320),
    });
    expect(rec.deploymentModel).toBe("Hybrid Cloud");
    expect(rec.deploymentRuleId).toBe("D1");
  });

  it("recommends Community Cloud for shared multi-org workloads without campus restriction", () => {
    const rec = evaluateRecommendations({
      ...SAMPLE_SCENARIO,
      campusDataRequired: false,
      isSharedMultiOrg: true,
    });
    expect(rec.deploymentModel).toBe("Community Cloud");
    expect(rec.deploymentRuleId).toBe("D3");
  });
});

describe("Input Validation & Error Classification", () => {
  it("accepts valid 24-hour workload payload", () => {
    expect(workloadInputSchema.safeParse(SAMPLE_SCENARIO).success).toBe(true);
  });

  it("rejects missing traffic values (23 values)", () => {
    const bad = { ...SAMPLE_SCENARIO, trafficCurve: SAMPLE_SCENARIO.trafficCurve.slice(0, 23) };
    const res = workloadInputSchema.safeParse(bad);
    expect(res.success).toBe(false);
  });

  it("rejects negative traffic values", () => {
    const curve = [...SAMPLE_SCENARIO.trafficCurve];
    curve[12] = -5;
    expect(workloadInputSchema.safeParse({ ...SAMPLE_SCENARIO, trafficCurve: curve }).success).toBe(false);
  });

  it("rejects zero users", () => {
    expect(workloadInputSchema.safeParse({ ...SAMPLE_SCENARIO, users: 0 }).success).toBe(false);
  });

  it("rejects negative storage", () => {
    expect(workloadInputSchema.safeParse({ ...SAMPLE_SCENARIO, storageGB: -1 }).success).toBe(false);
  });

  it("rejects invalid scenario IDs", () => {
    expect(scenarioIdSchema.safeParse("../../etc/passwd").success).toBe(false);
    expect(scenarioIdSchema.safeParse("abc").success).toBe(false);
    expect(scenarioIdSchema.safeParse("cm1234567890abcdef").success).toBe(true);
  });

  it("classifies database connection errors cleanly without leaking secrets", () => {
    const orig = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    const missing = classifyDatabaseError(new Error("secret postgres://user:pass@host"));
    expect(missing.status).toBe(503);
    expect(missing.code).toBe("DB_NOT_CONFIGURED");
    expect(missing.message).not.toContain("pass");

    process.env.DATABASE_URL = "postgresql://example";
    const down = classifyDatabaseError({ code: "P1001", message: "Can't reach database server" });
    expect(down.status).toBe(503);
    expect(down.code).toBe("DB_UNAVAILABLE");

    if (orig !== undefined) process.env.DATABASE_URL = orig;
    else delete process.env.DATABASE_URL;
  });

  it("parses plain-English workload description deterministically", () => {
    const parsed = parseNaturalLanguageWorkload(
      "I am running a college ERP for 800 users with 100 GB storage and 50 GB data transfer"
    );
    expect(parsed.users).toBe(800);
    expect(parsed.storageGB).toBe(100);
    expect(parsed.dataOutGB).toBe(50);
    expect(parsed.trafficTemplate).toBe("college-erp");
  });
});

describe("REST API Route Handlers", () => {
  const originalRoll = process.env.ROLL_NO;
  const originalCommit = process.env.COMMIT_SHA;

  afterEach(() => {
    if (originalRoll !== undefined) process.env.ROLL_NO = originalRoll;
    else delete process.env.ROLL_NO;
    if (originalCommit !== undefined) process.env.COMMIT_SHA = originalCommit;
    else delete process.env.COMMIT_SHA;
  });

  it("GET /health returns roll_no, problem: 2, and commit from environment", async () => {
    process.env.ROLL_NO = "TEST-ROLL-01";
    process.env.COMMIT_SHA = "abc1234";
    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      roll_no: "TEST-ROLL-01",
      problem: 2,
      commit: "abc1234",
    });
  });

  it("POST /api/estimate returns 200 and full structured breakdown for valid input", async () => {
    const req = new Request("http://localhost:3000/api/estimate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scenarioName: "College ERP",
        users: 800,
        storageGB: 100,
        dataOutGB: 50,
        osControlRequired: false,
        campusDataRequired: false,
        trafficCurve: SAMPLE_SCENARIO.trafficCurve,
      }),
    });
    const res = await estimatePost(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.recommendedServiceModel).toBe("PaaS");
    expect(body.recommendedDeploymentModel).toBe("Public Cloud");
    expect(body.costBreakdown.options).toHaveLength(5);
    expect(body.hourlyInstanceCalculation).toHaveLength(24);
    expect(body.elasticitySimulation.hourly).toHaveLength(24);
    expect(Array.isArray(body.slaBreachHours)).toBe(true);
    expect(body.mixedPricingPlan).toBeDefined();
    expect(body.breakEvenAnalysis).toBeDefined();
  });

  it("POST /api/estimate returns 400 for invalid JSON or invalid fields", async () => {
    const badJsonReq = new Request("http://localhost:3000/api/estimate", {
      method: "POST",
      body: "{bad json",
    });
    expect((await estimatePost(badJsonReq)).status).toBe(400);

    const badFieldsReq = new Request("http://localhost:3000/api/estimate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scenarioName: "Invalid",
        users: 0,
        storageGB: -10,
        dataOutGB: 5,
        osControlRequired: false,
        campusDataRequired: false,
        trafficCurve: [1, 2, 3],
      }),
    });
    const badRes = await estimatePost(badFieldsReq);
    expect(badRes.status).toBe(400);
    const body = await badRes.json();
    expect(body.success).toBe(false);
    expect(body.details.length).toBeGreaterThanOrEqual(1);
  });

  it("runFullEstimate is completely deterministic for identical inputs", () => {
    const a = runFullEstimate(SAMPLE_SCENARIO);
    const b = runFullEstimate(SAMPLE_SCENARIO);
    expect(a.recommendation.serviceModel).toBe(b.recommendation.serviceModel);
    expect(a.costComparison.options).toEqual(b.costComparison.options);
    expect(a.elasticitySimulation.summary).toEqual(b.elasticitySimulation.summary);
  });
});
