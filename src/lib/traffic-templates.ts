import type { TrafficTemplateId, WorkloadInput } from "@/lib/types";

export interface TrafficTemplate {
  id: TrafficTemplateId;
  name: string;
  description: string;
  curve: number[];
  defaultBusinessName: string;
  defaultUsers: number;
  defaultStorageGB: number;
  defaultDataOutGB: number;
  defaultOsControlRequired: boolean;
  defaultCampusDataRequired: boolean;
}

export const HOUR_LABELS: string[] = Array.from({ length: 24 }, (_, i) =>
  `${String(i).padStart(2, "0")}:00`
);

/**
 * Exact 24-hour traffic templates matching the PDF specification:
 * College ERP uses the exact sample array from PDF p.11.
 */
export const TRAFFIC_TEMPLATES: Record<TrafficTemplateId, TrafficTemplate> = {
  "college-erp": {
    id: "college-erp",
    name: "College ERP",
    description: "Daytime academic portal peaking between 10:00 and 14:00 (200 req/s peak).",
    curve: [20, 15, 10, 10, 15, 20, 30, 50, 80, 100, 150, 200, 180, 160, 150, 120, 100, 90, 80, 70, 60, 50, 40, 30],
    defaultBusinessName: "ABES Academic ERP Portal",
    defaultUsers: 800,
    defaultStorageGB: 100,
    defaultDataOutGB: 50,
    defaultOsControlRequired: false,
    defaultCampusDataRequired: false,
  },
  "food-delivery": {
    id: "food-delivery",
    name: "Food Delivery",
    description: "Sharp lunch (12:00–13:00) and dinner (19:00–21:00) order surges (320 req/s peak).",
    curve: [25, 15, 10, 5, 5, 10, 25, 45, 70, 85, 120, 240, 320, 260, 130, 90, 100, 150, 220, 300, 280, 200, 110, 50],
    defaultBusinessName: "QuickBite Campus Delivery",
    defaultUsers: 1200,
    defaultStorageGB: 250,
    defaultDataOutGB: 180,
    defaultOsControlRequired: false,
    defaultCampusDataRequired: false,
  },
  ecommerce: {
    id: "ecommerce",
    name: "E-commerce",
    description: "Steady retail traffic rising through evening flash sales (420 req/s peak).",
    curve: [40, 30, 20, 18, 20, 35, 60, 95, 140, 190, 240, 270, 260, 230, 250, 290, 330, 360, 400, 420, 380, 300, 180, 90],
    defaultBusinessName: "UniKart Online Storefront",
    defaultUsers: 2500,
    defaultStorageGB: 500,
    defaultDataOutGB: 400,
    defaultOsControlRequired: true,
    defaultCampusDataRequired: false,
  },
  custom: {
    id: "custom",
    name: "Custom Traffic",
    description: "Edit all 24 hourly request/sec values manually to match your own workload.",
    curve: [20, 20, 20, 20, 25, 30, 45, 60, 80, 100, 110, 120, 120, 110, 100, 90, 80, 70, 60, 50, 40, 35, 30, 25],
    defaultBusinessName: "Custom Cloud Workload",
    defaultUsers: 500,
    defaultStorageGB: 100,
    defaultDataOutGB: 60,
    defaultOsControlRequired: false,
    defaultCampusDataRequired: false,
  },
};

export const TRAFFIC_TEMPLATE_LIST: TrafficTemplate[] = [
  TRAFFIC_TEMPLATES["college-erp"],
  TRAFFIC_TEMPLATES["food-delivery"],
  TRAFFIC_TEMPLATES["ecommerce"],
  TRAFFIC_TEMPLATES["custom"],
];

/** Exact sample scenario from PDF p.11 for one-click testing */
export const SAMPLE_SCENARIO: WorkloadInput = {
  scenarioName: "College ERP",
  businessName: "ABES Academic ERP Portal",
  users: 800,
  storageGB: 100,
  dataOutGB: 50,
  osControlRequired: false,
  campusDataRequired: false,
  readyToUseSoftware: false,
  needsPublicBurst: false,
  isSharedMultiOrg: false,
  trafficTemplate: "college-erp",
  trafficCurve: [...TRAFFIC_TEMPLATES["college-erp"].curve],
};
