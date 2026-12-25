"use client";

import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Cloud,
  Download,
  Layers,
  PlusCircle,
} from "lucide-react";
import { Badge, Card, PageHeader } from "@/components/ui";
import { useActiveWorkload } from "@/components/workload-context";
import { formatINR } from "@/lib/format";
import { generateScenarioPdfReport } from "@/lib/pdf-export";

export default function RecommendationsPage() {
  const { activeEstimate, isUsingSample } = useActiveWorkload();
  const { recommendation, workload, costComparison } = activeEstimate;
  const cheapest = costComparison.options.find((o) => o.isCheapest);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recommendations"
        badge={isUsingSample ? "Sample Preview" : workload.scenarioName}
        description="Deterministic, transparent rule-based cloud service and deployment model recommendations."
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
              Edit / New Workload
            </Link>
          </>
        }
      />

      {/* Primary Hero Recommendation Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card className="border-blue-300 bg-gradient-to-br from-blue-50/70 to-white">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                Recommended Service Model
              </p>
              <h2 className="mt-2 text-4xl font-extrabold tracking-tight text-slate-900">
                {recommendation.serviceModel}
              </h2>
              <p className="mt-2 text-xs text-slate-600">
                Matched Rule: <Badge variant="blue">{recommendation.serviceRuleId}</Badge>
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
              <Layers className="h-6 w-6" />
            </div>
          </div>
        </Card>

        <Card className="border-slate-300 bg-gradient-to-br from-slate-100/80 to-white">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Recommended Deployment Model
              </p>
              <h2 className="mt-2 text-4xl font-extrabold tracking-tight text-slate-900">
                {recommendation.deploymentModel}
              </h2>
              <p className="mt-2 text-xs text-slate-600">
                Matched Rule: <Badge variant="navy">{recommendation.deploymentRuleId}</Badge>
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-sm">
              <Cloud className="h-6 w-6" />
            </div>
          </div>
        </Card>
      </div>

      {/* Workload Summary Strip */}
      <Card className="bg-slate-50">
        <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <p className="text-slate-500">Scenario</p>
            <p className="mt-0.5 font-bold text-slate-900">{workload.scenarioName}</p>
          </div>
          <div>
            <p className="text-slate-500">Users</p>
            <p className="mt-0.5 font-mono font-bold text-slate-900">{workload.users.toLocaleString("en-IN")}</p>
          </div>
          <div>
            <p className="text-slate-500">Storage / Egress</p>
            <p className="mt-0.5 font-mono font-bold text-slate-900">
              {workload.storageGB} / {workload.dataOutGB} GB
            </p>
          </div>
          <div>
            <p className="text-slate-500">Peak Traffic</p>
            <p className="mt-0.5 font-mono font-bold text-slate-900">{costComparison.peakTrafficRps} req/s</p>
          </div>
          <div>
            <p className="text-slate-500">OS / On-Campus</p>
            <p className="mt-0.5 font-bold text-slate-900">
              {workload.osControlRequired ? "Yes" : "No"} / {workload.campusDataRequired ? "Yes" : "No"}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Cheapest Option</p>
            <p className="mt-0.5 font-bold text-emerald-700">
              {cheapest ? `${cheapest.name} (${formatINR(cheapest.totalMonthlyCost, 0)})` : "—"}
            </p>
          </div>
        </div>
      </Card>

      {/* Why We Recommended This */}
      <Card>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900">Why CloudWise Recommended This</h3>
          <Link
            href="/how-we-decide"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Inspect all rules
          </Link>
        </div>
        <ul className="space-y-2.5 text-sm text-slate-700">
          {recommendation.reasons.map((reason, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span className="leading-relaxed">{reason}</span>
            </li>
          ))}
        </ul>
      </Card>

      {/* Rule Evaluation Trace */}
      <Card>
        <h3 className="mb-3 text-base font-bold text-slate-900">
          Deterministic Rule Trace (Not Machine Learning)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-3 py-2.5">Rule</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5">Input Condition</th>
                <th className="px-3 py-2.5">Result</th>
                <th className="px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recommendation.ruleTrace.map((rule) => (
                <tr key={rule.id} className={rule.matched ? "bg-blue-50/60" : ""}>
                  <td className="px-3 py-2.5 font-mono font-bold text-slate-900">{rule.id}</td>
                  <td className="px-3 py-2.5 capitalize text-slate-600">{rule.category}</td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700">{rule.condition}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">{rule.resultingModel}</td>
                  <td className="px-3 py-2.5">
                    {rule.matched ? (
                      <Badge variant="emerald">Matched</Badge>
                    ) : (
                      <Badge variant="neutral">Skipped</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Alternative Options Explained */}
      <Card>
        <h3 className="mb-3 text-base font-bold text-slate-900">Alternative Options & Trade-Offs</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {recommendation.alternatives.map((alt) => (
            <div key={`${alt.category}-${alt.model}`} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-slate-900">{alt.model}</p>
                <Badge variant="neutral">{alt.category}</Badge>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-700">{alt.summary}</p>
              <p className="mt-2 border-t border-slate-200 pt-2 text-[11px] text-slate-500">
                <strong className="text-slate-700">Trade-off:</strong> {alt.tradeoff}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* Next Steps */}
      <div className="flex flex-wrap gap-3">
        <Link
          href="/cost-comparison"
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          <BarChart3 className="h-4 w-4" />
          Compare 5 Monthly Costs
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          href="/elasticity-simulator"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
        >
          <Activity className="h-4 w-4 text-blue-600" />
          Open Elasticity Simulator
        </Link>
      </div>
    </div>
  );
}
