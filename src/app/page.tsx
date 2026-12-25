import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Cloud,
  Database,
  IndianRupee,
  Layers,
  PlusCircle,
  Server,
  TrendingUp,
} from "lucide-react";
import { CLOUD_CONFIG } from "@/config/cloud-config";
import { formatDateShort, formatINR } from "@/lib/format";
import { getDashboardSummary } from "@/lib/scenarios-service";
import { Badge, Card, DbStatusBanner, EmptyState, KpiCard, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function DashboardOverviewPage() {
  const summary = await getDashboardSummary();

  return (
    <div className="space-y-6">
      <PageHeader
        title="CloudWise Dashboard"
        badge="Problem Statement 2"
        description={`${CLOUD_CONFIG.app.tagline} — Live overview of your cloud decisions, cost estimates, and saved scenarios.`}
        actions={
          <>
            <Link
              href="/new-workload"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700"
            >
              <PlusCircle className="h-4 w-4" />
              New Workload
            </Link>
            <Link
              href="/elasticity-simulator"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
            >
              <Activity className="h-4 w-4 text-blue-600" />
              Elasticity Simulator
            </Link>
          </>
        }
      />

      {!summary.dbConnected && summary.dbError && (
        <DbStatusBanner message={summary.dbError} />
      )}

      {/* Primary KPI Grid — all 6 required metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          label="Total Saved Scenarios"
          value={String(summary.totalScenarios)}
          sublabel={summary.dbConnected ? "Persisted in Neon PostgreSQL" : "Connect Neon DB to save scenarios"}
          icon={<Database className="h-5 w-5" />}
          tone="blue"
        />
        <KpiCard
          label="Last Calculated Monthly Cost"
          value={
            summary.lastCalculatedMonthlyCost !== null
              ? formatINR(summary.lastCalculatedMonthlyCost, 0)
              : "—"
          }
          sublabel={
            summary.lastCalculatedCheapestOption
              ? `Cheapest: ${summary.lastCalculatedCheapestOption} (30-day est.)`
              : "Run a workload analysis to calculate"
          }
          icon={<IndianRupee className="h-5 w-5" />}
          tone="emerald"
        />
        <KpiCard
          label="Recommended Service Model"
          value={summary.recommendedServiceModel ?? "—"}
          sublabel={
            summary.recommendedServiceModel
              ? "From latest saved scenario"
              : "IaaS, PaaS, or SaaS (rule-based)"
          }
          icon={<Layers className="h-5 w-5" />}
          tone="blue"
        />
        <KpiCard
          label="Recommended Deployment Model"
          value={summary.recommendedDeploymentModel ?? "—"}
          sublabel={
            summary.recommendedDeploymentModel
              ? "From latest saved scenario"
              : "Public, Private, Hybrid, or Community"
          }
          icon={<Cloud className="h-5 w-5" />}
          tone="default"
        />
        <KpiCard
          label="Peak Traffic"
          value={summary.peakTrafficRps !== null ? `${summary.peakTrafficRps} req/s` : "—"}
          sublabel={
            summary.peakTrafficRps !== null
              ? "Maximum hourly demand (00:00–23:00)"
              : "No saved traffic curve yet"
          }
          icon={<TrendingUp className="h-5 w-5" />}
          tone="amber"
        />
        <KpiCard
          label="Estimated Resource Requirement"
          value={summary.estimatedResourceRequirement ? "Sized" : "—"}
          sublabel={
            summary.estimatedResourceRequirement ??
            "Calculated at 70% target utilization"
          }
          icon={<Server className="h-5 w-5" />}
          tone="default"
        />
      </div>

      {/* Recent Scenarios Table */}
      <Card>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent Scenarios</h2>
            <p className="text-xs text-slate-500">
              Latest workload evaluations stored in Neon PostgreSQL.
            </p>
          </div>
          <Link
            href="/saved-scenarios"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
          >
            View all
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {summary.recentScenarios.length === 0 ? (
          <EmptyState
            icon={<Database className="h-6 w-6" />}
            title={summary.dbConnected ? "No saved scenarios yet" : "Database not connected yet"}
            description={
              summary.dbConnected
                ? "Create your first cloud workload to compare costs across IaaS, Reserved IaaS, PaaS, SaaS, and On-Premise."
                : "You can still run full calculations, recommendations, cost comparisons, and elasticity simulations immediately. Configure DATABASE_URL to persist scenarios in Neon PostgreSQL."
            }
            action={
              <Link
                href="/new-workload"
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
              >
                <PlusCircle className="h-4 w-4" />
                Create First Workload
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <th className="px-4 py-2.5">Scenario</th>
                  <th className="px-4 py-2.5">Service / Deployment</th>
                  <th className="px-4 py-2.5 text-right">Users</th>
                  <th className="px-4 py-2.5 text-right">Peak Traffic</th>
                  <th className="px-4 py-2.5 text-right">Cheapest / Mo</th>
                  <th className="px-4 py-2.5 text-right">Saved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.recentScenarios.map((sc) => {
                  const cheapest = sc.costBreakdown?.options?.find((o) => o.isCheapest);
                  return (
                    <tr key={sc.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <Link
                          href={`/scenario/${sc.id}`}
                          className="font-semibold text-blue-700 hover:underline"
                        >
                          {sc.scenarioName}
                        </Link>
                        <p className="text-xs text-slate-500">{sc.businessName}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="blue">{sc.recommendedServiceModel}</Badge>
                          <Badge variant="neutral">{sc.recommendedDeploymentModel}</Badge>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">
                        {sc.users.toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">
                        {sc.costBreakdown?.peakTrafficRps ?? 0} req/s
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-bold text-emerald-700">
                        {cheapest ? formatINR(cheapest.totalMonthlyCost, 0) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-slate-500">
                        {formatDateShort(sc.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Quick Feature Navigation Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Link href="/cost-comparison" className="group">
          <Card className="h-full transition group-hover:border-blue-300 group-hover:shadow-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <BarChart3 className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-slate-900 group-hover:text-blue-700">
              5-Option Cost Comparison
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Compare On-Demand IaaS, Reserved IaaS, PaaS, SaaS, and On-Premise with Break-Even and Mixed Pricing optimizers.
            </p>
          </Card>
        </Link>

        <Link href="/elasticity-simulator" className="group">
          <Card className="h-full transition group-hover:border-blue-300 group-hover:shadow-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Activity className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-slate-900 group-hover:text-blue-700">
              Interactive Elasticity Simulator
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Chronological 24-hour simulation with 1-hour scale-up delay, SLA breach detection, and over-provisioning waste tracking.
            </p>
          </Card>
        </Link>

        <Link href="/how-we-decide" className="group">
          <Card className="h-full transition group-hover:border-blue-300 group-hover:shadow-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-800">
              <BookOpen className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-sm font-bold text-slate-900 group-hover:text-blue-700">
              Transparent Rule Engine
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Inspect every deterministic recommendation rule, exact ABES Cloud rate card value, and modeling assumption.
            </p>
          </Card>
        </Link>
      </div>
    </div>
  );
}
