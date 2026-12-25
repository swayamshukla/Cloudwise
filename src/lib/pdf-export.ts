import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { CLOUD_CONFIG } from "@/config/cloud-config";
import type { FullEstimateResult } from "@/lib/types";

function inrAscii(amount: number): string {
  // jsPDF built-in Helvetica does not include the Unicode ₹ glyph; use INR prefix safely.
  return `INR ${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * BONUS C: Generates a professional multi-section PDF report containing:
 * scenario details, recommendations, 5-option cost comparison, elasticity chart,
 * SLA breach hours, savings, mixed pricing, break-even, assumptions, and timestamp.
 */
export function generateScenarioPdfReport(estimate: FullEstimateResult): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 16;

  // Header Banner
  doc.setFillColor(15, 23, 42); // deep navy #0f172a
  doc.rect(0, 0, pageWidth, 30, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("CloudWise", margin, 13);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(191, 219, 254);
  doc.text(CLOUD_CONFIG.app.tagline, margin, 19);
  doc.setTextColor(226, 232, 240);
  doc.setFontSize(8.5);
  doc.text(
    `Generated: ${new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`,
    pageWidth - margin,
    13,
    { align: "right" }
  );
  doc.text("ABES Cloud Hackathon 2026 — Problem 2", pageWidth - margin, 19, { align: "right" });
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text("Simulated/fictional ABES Cloud rate card values (INR).", margin, 26);

  y = 38;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(`Scenario Report: ${estimate.workload.scenarioName}`, margin, y);
  y += 6;

  // Section 1: Workload Inputs
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "grid",
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    head: [["Workload Parameter", "Value", "Workload Parameter", "Value"]],
    body: [
      [
        "Business / Workload",
        estimate.workload.businessName || estimate.workload.scenarioName,
        "Total Users",
        estimate.workload.users.toLocaleString("en-IN"),
      ],
      [
        "Storage Required",
        `${estimate.workload.storageGB} GB`,
        "Data Transfer Out",
        `${estimate.workload.dataOutGB} GB / month`,
      ],
      [
        "OS-Level Control",
        estimate.workload.osControlRequired ? "Yes" : "No",
        "On-Campus Data",
        estimate.workload.campusDataRequired ? "Yes" : "No",
      ],
      [
        "Peak Traffic",
        `${estimate.costComparison.peakTrafficRps} req/s`,
        "Avg Traffic",
        `${estimate.costComparison.averageTrafficRps} req/s`,
      ],
    ],
  });

  // @ts-expect-error jspdf-autotable attaches lastAutoTable to doc
  y = doc.lastAutoTable.finalY + 8;

  // Section 2: Recommendations
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("1. Architecture Recommendations (Rule-Based)", margin, y);
  y += 5;

  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(margin, y, contentWidth, 16, 2, 2, "FD");
  doc.setFontSize(9.5);
  doc.setTextColor(30, 58, 138);
  doc.setFont("helvetica", "bold");
  doc.text(`Service Model: ${estimate.recommendation.serviceModel}`, margin + 4, y + 6.5);
  doc.text(
    `Deployment Model: ${estimate.recommendation.deploymentModel}`,
    margin + contentWidth / 2,
    y + 6.5
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Matched Rules: ${estimate.recommendation.serviceRuleId} (Service), ${estimate.recommendation.deploymentRuleId} (Deployment) | Cheapest Option: ${estimate.costComparison.cheapestOptionName}`,
    margin + 4,
    y + 12.5
  );
  y += 21;

  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  for (const reason of estimate.recommendation.reasons) {
    const lines = doc.splitTextToSize(`• ${reason}`, contentWidth - 2);
    doc.text(lines, margin + 1, y);
    y += lines.length * 4 + 1;
  }
  y += 3;

  // Section 3: Cost Comparison Table
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("2. Monthly Cost Comparison (30-Day Estimate)", margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "striped",
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    columnStyles: {
      1: { halign: "right" },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right", fontStyle: "bold" },
    },
    head: [["Option", "Compute", "Storage", "Transfer", "Total / Month", "Tags"]],
    body: estimate.costComparison.options.map((opt) => {
      const tags: string[] = [];
      if (opt.isCheapest) tags.push("Cheapest");
      if (opt.isRecommended) tags.push("Recommended");
      return [
        opt.name,
        inrAscii(opt.computeCost),
        inrAscii(opt.storageCost),
        inrAscii(opt.dataTransferCost),
        inrAscii(opt.totalMonthlyCost),
        tags.join(", ") || "-",
      ];
    }),
  });

  // @ts-expect-error jspdf-autotable attaches lastAutoTable to doc
  y = doc.lastAutoTable.finalY + 8;

  // Section 4: Elasticity Simulation & Vector Chart
  const sim = estimate.elasticitySimulation;
  if (y > 205) {
    doc.addPage();
    y = 18;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`3. Elasticity Simulation (${sim.instanceName})`, margin, y);
  y += 5;

  // Draw crisp vector chart of Required vs Active Instances across 24 hours
  const chartX = margin + 8;
  const chartY = y + 3;
  const chartW = contentWidth - 12;
  const chartH = 42;
  const maxInst = Math.max(
    1,
    ...sim.hourly.map((h) => Math.max(h.requiredInstances, h.activeInstances))
  );

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.rect(chartX, chartY, chartW, chartH, "FD");

  // Gridlines & Y labels
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  for (let t = 0; t <= 4; t++) {
    const val = (maxInst * t) / 4;
    const py = chartY + chartH - (val / maxInst) * (chartH - 4) - 2;
    doc.setDrawColor(226, 232, 240);
    doc.line(chartX, py, chartX + chartW, py);
    doc.text(val.toFixed(val % 1 === 0 ? 0 : 1), chartX - 2, py + 1.5, { align: "right" });
  }

  // Highlight SLA breach hours lightly in red
  sim.hourly.forEach((pt, idx) => {
    if (pt.slaBreach) {
      const bx = chartX + (idx / 23) * chartW - chartW / 48;
      doc.setFillColor(254, 226, 226);
      doc.rect(Math.max(chartX, bx), chartY, chartW / 24, chartH, "F");
    }
  });

  // Plot Required (blue dashed-ish solid line)
  doc.setDrawColor(37, 99, 235);
  doc.setLineWidth(0.7);
  for (let i = 0; i < 23; i++) {
    const x1 = chartX + (i / 23) * chartW;
    const y1 = chartY + chartH - (sim.hourly[i].requiredInstances / maxInst) * (chartH - 4) - 2;
    const x2 = chartX + ((i + 1) / 23) * chartW;
    const y2 = chartY + chartH - (sim.hourly[i + 1].requiredInstances / maxInst) * (chartH - 4) - 2;
    doc.line(x1, y1, x2, y2);
  }

  // Plot Active (emerald line)
  doc.setDrawColor(5, 150, 105);
  doc.setLineWidth(0.7);
  for (let i = 0; i < 23; i++) {
    const x1 = chartX + (i / 23) * chartW;
    const y1 = chartY + chartH - (sim.hourly[i].activeInstances / maxInst) * (chartH - 4) - 2;
    const x2 = chartX + ((i + 1) / 23) * chartW;
    const y2 = chartY + chartH - (sim.hourly[i + 1].activeInstances / maxInst) * (chartH - 4) - 2;
    doc.line(x1, y1, x2, y2);
  }
  doc.setLineWidth(0.2);

  // X-axis hour ticks
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  [0, 4, 8, 12, 16, 20, 23].forEach((h) => {
    const tx = chartX + (h / 23) * chartW;
    doc.text(`${String(h).padStart(2, "0")}:00`, tx, chartY + chartH + 4, { align: "center" });
  });

  // Legend
  doc.setFontSize(7.5);
  doc.setFillColor(37, 99, 235);
  doc.rect(chartX, chartY + chartH + 6.5, 4, 2, "F");
  doc.setTextColor(30, 41, 59);
  doc.text("Required Instances", chartX + 5.5, chartY + chartH + 8.3);
  doc.setFillColor(5, 150, 105);
  doc.rect(chartX + 40, chartY + chartH + 6.5, 4, 2, "F");
  doc.text("Active Instances (after delay)", chartX + 45.5, chartY + chartH + 8.3);
  doc.setFillColor(254, 202, 202);
  doc.rect(chartX + 95, chartY + chartH + 6.5, 4, 2, "F");
  doc.text("SLA Breach Hour", chartX + 100.5, chartY + chartH + 8.3);

  y = chartY + chartH + 14;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "grid",
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    head: [["Metric", "Value", "Metric", "Value"]],
    body: [
      [
        "Fixed Peak Provisioning",
        `${sim.summary.peakRequiredInstances} instances`,
        "Over-Provisioning Waste",
        `${sim.summary.overProvisioningWastePct}%`,
      ],
      [
        "Dynamic Monthly Compute",
        inrAscii(sim.summary.totalDynamicMonthlyCost),
        "Fixed Peak Monthly Compute",
        inrAscii(sim.summary.fixedPeakMonthlyCost),
      ],
      [
        "Monthly Money Saved",
        `${inrAscii(sim.summary.moneySavedMonthly)} (${sim.summary.savingsPercentage}%)`,
        "SLA Breach Hours",
        sim.summary.slaBreachCount > 0
          ? `${sim.summary.slaBreachCount} (${sim.summary.slaBreachLabels.join(", ")})`
          : "None (0)",
      ],
    ],
  });

  // @ts-expect-error jspdf-autotable attaches lastAutoTable to doc
  y = doc.lastAutoTable.finalY + 8;

  // Section 5: Bonus Analysis (Mixed Pricing & Break-Even)
  if (y > 225) {
    doc.addPage();
    y = 18;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("4. Bonus Optimization & Break-Even Summary", margin, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  const mixedLines = doc.splitTextToSize(
    `Mixed Pricing Plan (${estimate.mixedPricingPlan.vmName}): ${estimate.mixedPricingPlan.explanation}`,
    contentWidth
  );
  doc.text(mixedLines, margin, y);
  y += mixedLines.length * 4 + 2;

  const beLines = doc.splitTextToSize(
    `Break-Even Analysis: ${estimate.breakEvenAnalysis.summary}`,
    contentWidth
  );
  doc.text(beLines, margin, y);
  y += beLines.length * 4 + 4;

  // Section 6: Key Assumptions
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("5. Key Assumptions & Disclaimer", margin, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  const allAssumptions = [
    ...estimate.costComparison.assumptions.slice(0, 4),
    ...estimate.elasticitySimulation.assumptions.slice(0, 3),
    CLOUD_CONFIG.app.pricingDisclaimer,
  ];
  for (const a of allAssumptions) {
    if (y > 278) {
      doc.addPage();
      y = 16;
    }
    const lines = doc.splitTextToSize(`• ${a}`, contentWidth);
    doc.text(lines, margin, y);
    y += lines.length * 3.5 + 1;
  }

  const safeSlug = estimate.workload.scenarioName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  doc.save(`cloudwise-report-${safeSlug || "scenario"}.pdf`);
}
