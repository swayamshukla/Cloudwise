import { z } from "zod";
import { CLOUD_CONFIG } from "@/config/cloud-config";
import type { TrafficTemplateId } from "@/lib/types";

export const trafficValueSchema = z
  .number({ message: "Each traffic value must be a valid number." })
  .finite("Traffic values must be finite numbers.")
  .min(0, "Traffic cannot be negative.");

export const trafficCurveSchema = z
  .array(trafficValueSchema, {
    message: "trafficCurve must be an array of 24 non-negative numbers.",
  })
  .length(
    CLOUD_CONFIG.systemParameters.simulationDurationHours,
    "Exactly 24 traffic values are required (one per hour from 00:00 to 23:00)."
  );

export const workloadInputSchema = z.object({
  scenarioName: z
    .string({ message: "Scenario name is required." })
    .trim()
    .min(1, "Scenario name cannot be empty.")
    .max(120, "Scenario name must be 120 characters or fewer."),
  businessName: z
    .string()
    .trim()
    .max(120, "Business/workload name must be 120 characters or fewer.")
    .optional()
    .default(""),
  users: z
    .number({ message: "Total users must be a valid number." })
    .finite("Total users must be a finite number.")
    .int("Total users must be a whole number.")
    .positive("Users must be positive (at least 1)."),
  storageGB: z
    .number({ message: "Storage (GB) must be a valid number." })
    .finite("Storage (GB) must be a finite number.")
    .min(0, "Storage cannot be negative."),
  dataOutGB: z
    .number({ message: "Monthly data transfer out (GB) must be a valid number." })
    .finite("Data transfer out (GB) must be a finite number.")
    .min(0, "Data transfer cannot be negative."),
  osControlRequired: z.boolean({
    message: "osControlRequired must be true or false.",
  }),
  campusDataRequired: z.boolean({
    message: "campusDataRequired must be true or false.",
  }),
  readyToUseSoftware: z.boolean().optional().default(false),
  needsPublicBurst: z.boolean().optional().default(false),
  isSharedMultiOrg: z.boolean().optional().default(false),
  trafficTemplate: z
    .enum(["college-erp", "food-delivery", "ecommerce", "custom"])
    .optional()
    .default("custom"),
  trafficCurve: trafficCurveSchema,
});

export const elasticityInputSchema = z.object({
  trafficCurve: trafficCurveSchema,
  instanceType: z.enum(["iaas-small", "iaas-medium", "iaas-large", "paas"]),
  targetUtilization: z
    .number()
    .finite()
    .min(0.1, "Target utilization must be at least 10% (0.10).")
    .max(1.0, "Target utilization cannot exceed 100% (1.00)."),
  minimumInstances: z
    .number()
    .int("Minimum instances must be an integer.")
    .min(1, "Minimum instances must be at least 1.")
    .max(100, "Minimum instances cannot exceed 100."),
  scaleUpDelayHours: z
    .number()
    .int("Scale-up delay must be a whole number of hours.")
    .min(0, "Scale-up delay cannot be negative.")
    .max(6, "Scale-up delay cannot exceed 6 hours."),
});

export const scenarioIdSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_-]{8,64}$/, "Invalid scenario ID format.");

export function normalizeWorkloadInput(parsed: z.infer<typeof workloadInputSchema>) {
  return {
    ...parsed,
    businessName: parsed.businessName && parsed.businessName.length > 0 ? parsed.businessName : parsed.scenarioName,
    readyToUseSoftware: parsed.readyToUseSoftware ?? false,
    needsPublicBurst: parsed.needsPublicBurst ?? false,
    isSharedMultiOrg: parsed.isSharedMultiOrg ?? false,
    trafficTemplate: (parsed.trafficTemplate ?? "custom") as TrafficTemplateId,
  };
}

/**
 * Deterministic natural-language workload extractor (Optional AI Bonus — zero paid APIs,
 * rule-based regex parser, works completely offline without any API key or credit card).
 */
export interface ParsedNaturalLanguageWorkload {
  scenarioName?: string;
  businessName?: string;
  users?: number;
  storageGB?: number;
  dataOutGB?: number;
  osControlRequired?: boolean;
  campusDataRequired?: boolean;
  readyToUseSoftware?: boolean;
  trafficTemplate?: TrafficTemplateId;
  matchedFields: string[];
}

export function parseNaturalLanguageWorkload(text: string): ParsedNaturalLanguageWorkload {
  const lower = text.toLowerCase();
  const matchedFields: string[] = [];
  const result: ParsedNaturalLanguageWorkload = { matchedFields };

  // Detect workload template & suggested name
  if (lower.includes("erp") || lower.includes("college") || lower.includes("campus") || lower.includes("university") || lower.includes("student")) {
    result.trafficTemplate = "college-erp";
    result.scenarioName = "College ERP";
    result.businessName = "Academic Campus ERP";
    matchedFields.push("Template: College ERP");
  } else if (lower.includes("food") || lower.includes("delivery") || lower.includes("restaurant") || lower.includes("meal")) {
    result.trafficTemplate = "food-delivery";
    result.scenarioName = "Food Delivery Platform";
    result.businessName = "Campus Food Delivery";
    matchedFields.push("Template: Food Delivery");
  } else if (lower.includes("e-commerce") || lower.includes("ecommerce") || lower.includes("shop") || lower.includes("store") || lower.includes("retail")) {
    result.trafficTemplate = "ecommerce";
    result.scenarioName = "E-commerce Storefront";
    result.businessName = "Online Retail Store";
    matchedFields.push("Template: E-commerce");
  }

  // Extract user count
  const userMatch = lower.match(/(\d[\d,]*)\s*(?:users?|students?|customers?|people|employees?|members?)/);
  if (userMatch) {
    const val = parseInt(userMatch[1].replace(/,/g, ""), 10);
    if (val > 0) {
      result.users = val;
      matchedFields.push(`Users: ${val}`);
    }
  }

  // Extract storage in GB / TB
  const storageMatch = lower.match(/(\d[\d,]*(?:\.\d+)?)\s*(gb|tb)\s*(?:of\s*)?(?:storage|disk|space|database|db)/) ||
    lower.match(/storage\s*(?:of\s*)?(\d[\d,]*(?:\.\d+)?)\s*(gb|tb)/);
  if (storageMatch) {
    const num = parseFloat(storageMatch[1].replace(/,/g, ""));
    const unit = storageMatch[2];
    const gb = unit === "tb" ? Math.round(num * 1024) : num;
    if (gb >= 0) {
      result.storageGB = gb;
      matchedFields.push(`Storage: ${gb} GB`);
    }
  }

  // Extract data transfer / egress / bandwidth
  const egressMatch = lower.match(/(\d[\d,]*(?:\.\d+)?)\s*(gb|tb)\s*(?:of\s*)?(?:data\s*transfer|transfer|egress|bandwidth|outbound|out)/) ||
    lower.match(/(?:data\s*transfer|egress|bandwidth)\s*(?:of\s*)?(\d[\d,]*(?:\.\d+)?)\s*(gb|tb)/);
  if (egressMatch) {
    const num = parseFloat(egressMatch[1].replace(/,/g, ""));
    const unit = egressMatch[2];
    const gb = unit === "tb" ? Math.round(num * 1024) : num;
    if (gb >= 0) {
      result.dataOutGB = gb;
      matchedFields.push(`Data Transfer Out: ${gb} GB`);
    }
  }

  // Extract OS-level control requirement
  if (lower.includes("no os") || lower.includes("without os") || lower.includes("managed") || lower.includes("no server management")) {
    result.osControlRequired = false;
    matchedFields.push("OS Control: No");
  } else if (lower.includes("os control") || lower.includes("os-level") || lower.includes("root access") || lower.includes("custom os") || lower.includes("linux vm")) {
    result.osControlRequired = true;
    matchedFields.push("OS Control: Yes");
  }

  // Extract on-campus requirement
  if (lower.includes("not on campus") || lower.includes("public cloud") || lower.includes("no campus")) {
    result.campusDataRequired = false;
    matchedFields.push("On-Campus Data: No");
  } else if (lower.includes("on campus") || lower.includes("on-campus") || lower.includes("stay on campus") || lower.includes("private data") || lower.includes("sensitive") || lower.includes("local server")) {
    result.campusDataRequired = true;
    matchedFields.push("On-Campus Data: Yes");
  }

  // Detect ready-to-use SaaS
  if (lower.includes("ready-to-use") || lower.includes("ready to use") || lower.includes("off-the-shelf") || lower.includes("saas")) {
    result.readyToUseSoftware = true;
    matchedFields.push("Ready-to-use software: Yes (SaaS)");
  }

  return result;
}
