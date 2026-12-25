import { CLOUD_CONFIG } from "@/config/cloud-config";
import type {
  AlternativeOption,
  DeploymentModel,
  RecommendationResult,
  RuleEvaluation,
  ServiceModel,
  WorkloadInput,
} from "@/lib/types";

export interface RuleDefinition {
  id: string;
  category: "service" | "deployment";
  priority: number;
  title: string;
  condition: string;
  resultingModel: ServiceModel | DeploymentModel;
  explanation: string;
}

/**
 * Single source of truth for both the live recommendation engine AND the /how-we-decide page.
 * This is a transparent, deterministic rule-based engine — NOT machine learning.
 */
export const RECOMMENDATION_RULES: RuleDefinition[] = [
  {
    id: "S1",
    category: "service",
    priority: 1,
    title: "OS-Level Control Required",
    condition: "osControlRequired === true",
    resultingModel: "IaaS",
    explanation:
      "When a workload needs root/OS access, custom kernel settings, or specific VM images, Infrastructure as a Service (IaaS) is required because PaaS and SaaS hide the operating system layer.",
  },
  {
    id: "S2",
    category: "service",
    priority: 2,
    title: "Ready-to-Use Software",
    condition: "osControlRequired === false AND readyToUseSoftware === true",
    resultingModel: "SaaS",
    explanation:
      "When the team does not need OS control or custom application deployment—just turnkey software billed per user—Software as a Service (SaaS) minimizes engineering and maintenance overhead.",
  },
  {
    id: "S3",
    category: "service",
    priority: 3,
    title: "Custom Deployable Application (Default)",
    condition: "osControlRequired === false AND readyToUseSoftware === false",
    resultingModel: "PaaS",
    explanation:
      "When custom code must be deployed without managing virtual machines or operating systems, Platform as a Service (PaaS) provides managed runtimes and elastic scaling.",
  },
  {
    id: "D1",
    category: "deployment",
    priority: 1,
    title: "On-Campus Data + Public Cloud Bursting",
    condition:
      "campusDataRequired === true AND (needsPublicBurst === true OR peakTraffic > 280 req/s)",
    resultingModel: "Hybrid Cloud",
    explanation:
      "Sensitive data stays on campus infrastructure while peak traffic beyond a single Large server's 70% effective capacity (280 req/s)—or explicit public-tier access—bursts into the public cloud.",
  },
  {
    id: "D2",
    category: "deployment",
    priority: 2,
    title: "Strict On-Campus Data Residency",
    condition:
      "campusDataRequired === true AND needsPublicBurst === false AND peakTraffic <= 280 req/s",
    resultingModel: "Private Cloud",
    explanation:
      "All data and compute remain strictly within campus-controlled dedicated infrastructure, satisfying residency and governance rules while fitting within single-node effective capacity.",
  },
  {
    id: "D3",
    category: "deployment",
    priority: 3,
    title: "Shared Multi-Organization Governance",
    condition: "campusDataRequired === false AND isSharedMultiOrg === true",
    resultingModel: "Community Cloud",
    explanation:
      "Multiple organizations (for example, partner colleges or academic consortiums) share infrastructure governed by common compliance, security, or budget requirements.",
  },
  {
    id: "D4",
    category: "deployment",
    priority: 4,
    title: "Unrestricted Elastic Workload (Default)",
    condition: "campusDataRequired === false AND isSharedMultiOrg === false",
    resultingModel: "Public Cloud",
    explanation:
      "Without campus residency or shared-consortium restrictions, Public Cloud offers the lowest upfront cost, fastest provisioning, and elastic pay-as-you-go scaling.",
  },
];

export const RECOMMENDATION_ASSUMPTIONS: string[] = [
  "This is a 100% deterministic, transparent rule-based engine — not machine learning or black-box AI.",
  "If readyToUseSoftware is omitted (for example, in the minimal REST API payload), the engine assumes a custom deployable application (PaaS candidate) unless osControlRequired is true.",
  "Hybrid Cloud automatic trigger threshold is 280 req/s — equal to one IaaS Large / On-Premise server's effective capacity at 70% utilization (400 × 0.70).",
  "Service model recommendation prioritizes functional/control requirements first; compare monetary cost separately in Cost Comparison.",
];

export function evaluateRecommendations(input: WorkloadInput): RecommendationResult {
  const peakTraffic = Math.max(0, ...input.trafficCurve);
  const effectiveLargeCap =
    CLOUD_CONFIG.rateCard.iaas.large.capacityRps *
    CLOUD_CONFIG.systemParameters.targetUtilization; // 280 req/s

  const readyToUseSoftware = Boolean(input.readyToUseSoftware);
  const needsPublicBurst = Boolean(input.needsPublicBurst);
  const isSharedMultiOrg = Boolean(input.isSharedMultiOrg);

  // Service model deterministic evaluation
  let serviceModel: ServiceModel;
  let serviceRuleId: string;
  if (input.osControlRequired) {
    serviceModel = "IaaS";
    serviceRuleId = "S1";
  } else if (readyToUseSoftware) {
    serviceModel = "SaaS";
    serviceRuleId = "S2";
  } else {
    serviceModel = "PaaS";
    serviceRuleId = "S3";
  }

  // Deployment model deterministic evaluation
  let deploymentModel: DeploymentModel;
  let deploymentRuleId: string;
  if (input.campusDataRequired && (needsPublicBurst || peakTraffic > effectiveLargeCap)) {
    deploymentModel = "Hybrid Cloud";
    deploymentRuleId = "D1";
  } else if (input.campusDataRequired) {
    deploymentModel = "Private Cloud";
    deploymentRuleId = "D2";
  } else if (isSharedMultiOrg) {
    deploymentModel = "Community Cloud";
    deploymentRuleId = "D3";
  } else {
    deploymentModel = "Public Cloud";
    deploymentRuleId = "D4";
  }

  const ruleTrace: RuleEvaluation[] = RECOMMENDATION_RULES.map((rule) => ({
    id: rule.id,
    category: rule.category,
    condition: rule.condition,
    resultingModel: rule.resultingModel,
    explanation: rule.explanation,
    matched: rule.id === serviceRuleId || rule.id === deploymentRuleId,
  }));

  const reasons: string[] = [];
  if (serviceRuleId === "S1") {
    reasons.push(
      "OS-level control is required, so IaaS is recommended to give full control over the operating system, runtime, and VM sizing."
    );
  } else if (serviceRuleId === "S2") {
    reasons.push(
      `OS-level control is not required and the workload uses ready-to-use software, so SaaS is recommended (billed per user at ₹${CLOUD_CONFIG.rateCard.saas.perUserPerMonthINR}/user/month).`
    );
  } else {
    reasons.push(
      "OS-level control is not required and the workload needs a deployable custom application, so PaaS is recommended to eliminate OS patching and simplify elastic scaling."
    );
  }

  if (deploymentRuleId === "D1") {
    const triggerDetail = needsPublicBurst
      ? "public cloud burst resources were explicitly requested"
      : `peak traffic (${peakTraffic} req/s) exceeds one on-premise server's 70% effective capacity (${effectiveLargeCap} req/s)`;
    reasons.push(
      `Data must stay on campus, and ${triggerDetail}, so Hybrid Cloud is recommended to keep sensitive data local while bursting compute externally.`
    );
  } else if (deploymentRuleId === "D2") {
    reasons.push(
      `Data must stay on campus and peak traffic (${peakTraffic} req/s) fits within single-server effective capacity (${effectiveLargeCap} req/s), so Private Cloud is recommended.`
    );
  } else if (deploymentRuleId === "D3") {
    reasons.push(
      "Campus-only residency is not required, and the workload is flagged as shared multi-organization infrastructure with common requirements, so Community Cloud is recommended."
    );
  } else {
    reasons.push(
      "Data does not need to stay on campus and no consortium restriction applies, so Public Cloud is recommended for elasticity and zero upfront hardware investment."
    );
  }

  // Helpful context on workload scale
  const avgTraffic =
    input.trafficCurve.reduce((s, v) => s + v, 0) / input.trafficCurve.length;
  const peakToAvgRatio = avgTraffic > 0 ? peakTraffic / avgTraffic : 1;
  if (peakToAvgRatio >= 2.0) {
    reasons.push(
      `Traffic is highly variable (peak ${peakTraffic} req/s vs average ${avgTraffic.toFixed(1)} req/s, ${peakToAvgRatio.toFixed(1)}× ratio), making elastic cloud provisioning well-suited to cut idle waste.`
    );
  }

  const alternatives: AlternativeOption[] = [];

  if (serviceModel !== "IaaS") {
    alternatives.push({
      model: "IaaS",
      category: "service",
      summary: "Choose if you later need custom OS kernels, legacy agents, or Reserved VM discounts.",
      tradeoff: "Higher operational responsibility (patching, OS hardening, manual VM sizing).",
    });
  }
  if (serviceModel !== "PaaS") {
    alternatives.push({
      model: "PaaS",
      category: "service",
      summary: "Choose if you want managed runtimes for custom code without managing servers.",
      tradeoff: "No root/OS-level access and slightly higher per-capacity hourly rate than Small IaaS.",
    });
  }
  if (serviceModel !== "SaaS") {
    alternatives.push({
      model: "SaaS",
      category: "service",
      summary: `Choose if an off-the-shelf tool fits all ${input.users} users with zero custom code.`,
      tradeoff: `Per-user subscription (₹${(input.users * CLOUD_CONFIG.rateCard.saas.perUserPerMonthINR).toLocaleString("en-IN")}/month) grows linearly with headcount.`,
    });
  }

  if (deploymentModel !== "Public Cloud") {
    alternatives.push({
      model: "Public Cloud",
      category: "deployment",
      summary: "Fastest elasticity and zero capital expenditure if data residency rules ease.",
      tradeoff: "Data resides on third-party multi-tenant infrastructure.",
    });
  }
  if (deploymentModel !== "Private Cloud") {
    alternatives.push({
      model: "Private Cloud",
      category: "deployment",
      summary: "Full physical control and predictable campus governance for sensitive data.",
      tradeoff: "High upfront hardware CapEx (₹2,40,000 per Large-equivalent server) and limited elasticity.",
    });
  }
  if (deploymentModel !== "Hybrid Cloud") {
    alternatives.push({
      model: "Hybrid Cloud",
      category: "deployment",
      summary: "Keep core databases on campus while bursting peak web/API traffic to public cloud.",
      tradeoff: "More complex networking, security boundary, and egress cost management.",
    });
  }
  if (deploymentModel !== "Community Cloud") {
    alternatives.push({
      model: "Community Cloud",
      category: "deployment",
      summary: "Cost-shared infrastructure for partner institutions with common compliance needs.",
      tradeoff: "Requires inter-organization governance agreements and shared SLA policies.",
    });
  }

  return {
    serviceModel,
    deploymentModel,
    serviceRuleId,
    deploymentRuleId,
    reasons,
    alternatives,
    ruleTrace,
    assumptions: RECOMMENDATION_ASSUMPTIONS,
  };
}
