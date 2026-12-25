"use client";

import Link from "next/link";
import { Download, PlusCircle } from "lucide-react";
import { CostComparisonView } from "@/components/cost-comparison-view";
import { PageHeader } from "@/components/ui";
import { useActiveWorkload } from "@/components/workload-context";
import { generateScenarioPdfReport } from "@/lib/pdf-export";

export default function CostComparisonPage() {
  const { activeEstimate, isUsingSample } = useActiveWorkload();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cost Comparison"
        badge={isUsingSample ? "Sample: College ERP" : activeEstimate.workload.scenarioName}
        description="30-day monthly estimates across On-Demand IaaS, Reserved IaaS, PaaS, SaaS, and On-Premise — plus Bonus Break-Even and Mixed Pricing optimizers."
        actions={
          <>
            <button
              type="button"
              onClick={() => generateScenarioPdfReport(activeEstimate)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
            >
              <Download className="h-4 w-4 text-blue-600" />
              Export PDF
            </button>
            <Link
              href="/new-workload"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              <PlusCircle className="h-4 w-4" />
              Change Workload
            </Link>
          </>
        }
      />

      <CostComparisonView
        costComparison={activeEstimate.costComparison}
        breakEven={activeEstimate.breakEvenAnalysis}
        mixedPricing={activeEstimate.mixedPricingPlan}
        showBonusSections={true}
      />
    </div>
  );
}
