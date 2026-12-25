"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  Pencil,
  Trash2,
} from "lucide-react";
import { CostComparisonView } from "@/components/cost-comparison-view";
import { ElasticityResultsView } from "@/components/elasticity-charts";
import { useToast } from "@/components/toast-provider";
import { TrafficCurveChart } from "@/components/traffic-curve-chart";
import { Badge, Card, PageHeader } from "@/components/ui";
import { WorkloadForm } from "@/components/workload-form";
import { formatDateTime, formatINR } from "@/lib/format";
import { generateScenarioPdfReport } from "@/lib/pdf-export";
import type { FullEstimateResult, SavedScenarioDTO, TrafficTemplateId } from "@/lib/types";

export function ScenarioDetailClient({
  scenario,
  estimate,
}: {
  scenario: SavedScenarioDTO;
  estimate: FullEstimateResult;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [tab, setTab] = useState<"overview" | "costs" | "elasticity" | "edit">("overview");
  const [deleting, setDeleting] = useState(false);

  const cheapest = estimate.costComparison.options.find((o) => o.isCheapest);

  async function copyShareUrl() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("success", "Share link copied", "Anyone can view this saved scenario URL.");
    } catch {
      showToast("info", "Copy URL", window.location.href);
    }
  }

  async function handleDelete() {
    const ok = window.confirm(
      `Permanently delete "${scenario.scenarioName}" from Neon PostgreSQL?`
    );
    if (!ok) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/scenarios/${scenario.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", "Delete failed", json.error ?? "Could not delete scenario.");
        return;
      }
      showToast("success", "Scenario deleted", "Redirecting to Saved Scenarios.");
      router.push("/saved-scenarios");
      router.refresh();
    } catch {
      showToast("error", "Network error", "Could not delete scenario.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="mb-1">
        <Link
          href="/saved-scenarios"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Saved Scenarios
        </Link>
      </div>

      <PageHeader
        title={scenario.scenarioName}
        badge={`${scenario.recommendedServiceModel} • ${scenario.recommendedDeploymentModel}`}
        description={`${scenario.businessName} • Saved ${formatDateTime(scenario.createdAt)} • Updated ${formatDateTime(scenario.updatedAt)}`}
        actions={
          <>
            <button
              type="button"
              onClick={copyShareUrl}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy Link
            </button>
            <button
              type="button"
              onClick={() => generateScenarioPdfReport(estimate)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Download className="h-3.5 w-3.5" />
              Export PDF
            </button>
            <button
              type="button"
              onClick={() => setTab("edit")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          </>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1">
        {(
          [
            { id: "overview", label: "Overview & Recommendations" },
            { id: "costs", label: "Costs, Mixed Plan & Break-Even" },
            { id: "elasticity", label: "Elasticity Simulation" },
            { id: "edit", label: "Edit Scenario" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === item.id
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
            <Card>
              <p className="text-[11px] font-semibold uppercase text-slate-500">Total Users</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {scenario.users.toLocaleString("en-IN")}
              </p>
            </Card>
            <Card>
              <p className="text-[11px] font-semibold uppercase text-slate-500">Storage</p>
              <p className="mt-1 text-xl font-bold text-slate-900">{scenario.storageGB} GB</p>
            </Card>
            <Card>
              <p className="text-[11px] font-semibold uppercase text-slate-500">Data Transfer</p>
              <p className="mt-1 text-xl font-bold text-slate-900">{scenario.dataOutGB} GB</p>
            </Card>
            <Card>
              <p className="text-[11px] font-semibold uppercase text-slate-500">Peak Traffic</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {estimate.costComparison.peakTrafficRps} req/s
              </p>
            </Card>
            <Card className="border-emerald-300 bg-emerald-50/40">
              <p className="text-[11px] font-semibold uppercase text-emerald-800">Cheapest Monthly</p>
              <p className="mt-1 text-xl font-bold text-emerald-700">
                {cheapest ? formatINR(cheapest.totalMonthlyCost, 0) : "—"}
              </p>
              <p className="text-[11px] text-emerald-800">{cheapest?.name}</p>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <h3 className="mb-3 text-base font-bold text-slate-900">Recommendations</h3>
              <div className="mb-3 flex flex-wrap gap-2">
                <Badge variant="blue">Service: {estimate.recommendation.serviceModel}</Badge>
                <Badge variant="navy">Deployment: {estimate.recommendation.deploymentModel}</Badge>
              </div>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
                {estimate.recommendation.reasons.map((r, i) => (
                  <li key={i} className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <TrafficCurveChart
                curve={scenario.trafficCurve}
                height={220}
                title="24-Hour Traffic Pattern"
              />
            </Card>
          </div>
        </div>
      )}

      {tab === "costs" && (
        <CostComparisonView
          costComparison={estimate.costComparison}
          breakEven={estimate.breakEvenAnalysis}
          mixedPricing={estimate.mixedPricingPlan}
          showBonusSections={true}
        />
      )}

      {tab === "elasticity" && (
        <ElasticityResultsView simulation={estimate.elasticitySimulation} />
      )}

      {tab === "edit" && (
        <WorkloadForm
          editScenarioId={scenario.id}
          initialValues={{
            scenarioName: scenario.scenarioName,
            businessName: scenario.businessName,
            users: scenario.users,
            storageGB: scenario.storageGB,
            dataOutGB: scenario.dataOutGB,
            osControlRequired: scenario.osControlRequired,
            campusDataRequired: scenario.campusDataRequired,
            readyToUseSoftware: scenario.readyToUseSoftware,
            needsPublicBurst: scenario.needsPublicBurst,
            isSharedMultiOrg: scenario.isSharedMultiOrg,
            trafficTemplate: (scenario.trafficTemplate as TrafficTemplateId) || "custom",
            trafficCurve: scenario.trafficCurve,
          }}
          onSaved={() => {
            setTab("overview");
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
