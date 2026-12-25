"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Database, GitCompare, PlusCircle } from "lucide-react";
import {
  Badge,
  Card,
  DbStatusBanner,
  EmptyState,
  LoadingSpinner,
  PageHeader,
} from "@/components/ui";
import { formatINR } from "@/lib/format";
import type { CostOptionId, SavedScenarioDTO } from "@/lib/types";

function getOptionCost(sc: SavedScenarioDTO, id: CostOptionId): number {
  return sc.costBreakdown?.options?.find((o) => o.id === id)?.totalMonthlyCost ?? 0;
}

function ScenarioComparisonInner() {
  const searchParams = useSearchParams();
  const [scenarios, setScenarios] = useState<SavedScenarioDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [idA, setIdA] = useState<string>("");
  const [idB, setIdB] = useState<string>("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      setDbError(null);
      try {
        const res = await fetch("/api/scenarios", { cache: "no-store" });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setDbError(json.error ?? "Unable to load saved scenarios.");
          return;
        }
        const list: SavedScenarioDTO[] = json.scenarios ?? [];
        setScenarios(list);
        const paramA = searchParams.get("a");
        const paramB = searchParams.get("b");
        if (paramA && list.some((s) => s.id === paramA)) {
          setIdA(paramA);
        } else if (list[0]) {
          setIdA(list[0].id);
        }
        if (paramB && list.some((s) => s.id === paramB)) {
          setIdB(paramB);
        } else if (list[1]) {
          setIdB(list[1].id);
        }
      } catch {
        setDbError("Network error while fetching saved scenarios.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [searchParams]);

  const scA = scenarios.find((s) => s.id === idA) ?? null;
  const scB = scenarios.find((s) => s.id === idB) ?? null;

  const chartData = useMemo(() => {
    if (!scA || !scB) return [];
    const options: Array<{ id: CostOptionId; label: string }> = [
      { id: "on-demand-iaas", label: "On-Demand IaaS" },
      { id: "reserved-iaas", label: "Reserved IaaS" },
      { id: "paas", label: "PaaS" },
      { id: "saas", label: "SaaS" },
      { id: "on-premise", label: "On-Premise" },
    ];
    return options.map((opt) => ({
      name: opt.label,
      [scA.scenarioName]: getOptionCost(scA, opt.id),
      [scB.scenarioName]: getOptionCost(scB, opt.id),
    }));
  }, [scA, scB]);

  if (loading) {
    return (
      <Card>
        <LoadingSpinner label="Loading saved scenarios for comparison..." />
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {dbError && <DbStatusBanner message={dbError} />}

      {scenarios.length < 2 ? (
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="Save at least 2 scenarios to compare"
          description="Side-by-side comparison requires two persisted scenarios from Neon PostgreSQL. Create or save another workload scenario to unlock full delta analysis."
          action={
            <Link
              href="/new-workload"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <PlusCircle className="h-4 w-4" />
              Create New Scenario
            </Link>
          }
        />
      ) : (
        <>
          <Card>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="select-a" className="mb-1 block text-xs font-semibold text-blue-700">
                  Scenario A
                </label>
                <select
                  id="select-a"
                  value={idA}
                  onChange={(e) => setIdA(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.scenarioName} ({s.users} users)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="select-b" className="mb-1 block text-xs font-semibold text-slate-700">
                  Scenario B
                </label>
                <select
                  id="select-b"
                  value={idB}
                  onChange={(e) => setIdB(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.scenarioName} ({s.users} users)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </Card>

          {scA && scB && (
            <>
              <Card>
                <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
                  <GitCompare className="h-4 w-4 text-blue-600" />
                  Side-by-Side Comparison Matrix
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                        <th className="px-4 py-3">Metric</th>
                        <th className="px-4 py-3 text-right text-blue-800">{scA.scenarioName}</th>
                        <th className="px-4 py-3 text-right text-slate-800">{scB.scenarioName}</th>
                        <th className="px-4 py-3 text-right">Difference (B − A)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      <CompareRow label="Total Users" a={scA.users} b={scB.users} fmt={(v) => v.toLocaleString("en-IN")} />
                      <CompareRow label="Storage (GB)" a={scA.storageGB} b={scB.storageGB} fmt={(v) => `${v} GB`} />
                      <CompareRow label="Data Transfer Out (GB)" a={scA.dataOutGB} b={scB.dataOutGB} fmt={(v) => `${v} GB`} />
                      <CompareRow
                        label="Peak Traffic (req/s)"
                        a={scA.costBreakdown.peakTrafficRps}
                        b={scB.costBreakdown.peakTrafficRps}
                        fmt={(v) => `${v} req/s`}
                      />
                      <tr>
                        <td className="px-4 py-3 font-medium text-slate-700">Recommended Service Model</td>
                        <td className="px-4 py-3 text-right"><Badge variant="blue">{scA.recommendedServiceModel}</Badge></td>
                        <td className="px-4 py-3 text-right"><Badge variant="neutral">{scB.recommendedServiceModel}</Badge></td>
                        <td className="px-4 py-3 text-right text-slate-500">
                          {scA.recommendedServiceModel === scB.recommendedServiceModel ? "Same" : "Different"}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 font-medium text-slate-700">Recommended Deployment</td>
                        <td className="px-4 py-3 text-right"><Badge variant="blue">{scA.recommendedDeploymentModel}</Badge></td>
                        <td className="px-4 py-3 text-right"><Badge variant="neutral">{scB.recommendedDeploymentModel}</Badge></td>
                        <td className="px-4 py-3 text-right text-slate-500">
                          {scA.recommendedDeploymentModel === scB.recommendedDeploymentModel ? "Same" : "Different"}
                        </td>
                      </tr>
                      {(
                        [
                          { id: "on-demand-iaas", label: "On-Demand IaaS Cost" },
                          { id: "reserved-iaas", label: "Reserved IaaS Cost" },
                          { id: "paas", label: "PaaS Cost" },
                          { id: "saas", label: "SaaS Cost" },
                          { id: "on-premise", label: "On-Premise Cost" },
                        ] as const
                      ).map((opt) => (
                        <CompareRow
                          key={opt.id}
                          label={opt.label}
                          a={getOptionCost(scA, opt.id)}
                          b={getOptionCost(scB, opt.id)}
                          fmt={(v) => formatINR(v)}
                          highlightLower
                        />
                      ))}
                      <tr>
                        <td className="px-4 py-3 font-medium text-slate-700">Cheapest Option</td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                          {scA.costBreakdown.cheapestOptionName}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                          {scB.costBreakdown.cheapestOptionName}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-500">—</td>
                      </tr>
                      <CompareRow
                        label="Peak Elastic Instances"
                        a={scA.elasticitySummary?.peakRequiredInstances ?? scA.costBreakdown.reservedSizing.instanceCount}
                        b={scB.elasticitySummary?.peakRequiredInstances ?? scB.costBreakdown.reservedSizing.instanceCount}
                        fmt={(v) => `${v} inst.`}
                        highlightLower
                      />
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card>
                <h2 className="mb-4 text-base font-bold text-slate-900">
                  Cost Comparison Chart
                </h2>
                <div className="h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 10, right: 16, left: 10, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#334155" }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        width={82}
                        tickFormatter={(v) => `₹${Number(v).toLocaleString("en-IN")}`}
                      />
                      <Tooltip formatter={(v) => formatINR(Number(v))} />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar dataKey={scA.scenarioName} fill="#2563eb" radius={[6, 6, 0, 0]} />
                      <Bar dataKey={scB.scenarioName} fill="#0f172a" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}

function CompareRow({
  label,
  a,
  b,
  fmt,
  highlightLower = false,
}: {
  label: string;
  a: number;
  b: number;
  fmt: (v: number) => string;
  highlightLower?: boolean;
}) {
  const diff = b - a;
  const aLower = highlightLower && a < b;
  const bLower = highlightLower && b < a;
  return (
    <tr className="hover:bg-slate-50/70">
      <td className="px-4 py-3 font-medium text-slate-700">{label}</td>
      <td className={`px-4 py-3 text-right font-mono ${aLower ? "bg-emerald-50/70 font-bold text-emerald-700" : "text-slate-900"}`}>
        {fmt(a)}
        {aLower && <span className="ml-1 text-[10px] font-sans font-semibold">(lower)</span>}
      </td>
      <td className={`px-4 py-3 text-right font-mono ${bLower ? "bg-emerald-50/70 font-bold text-emerald-700" : "text-slate-900"}`}>
        {fmt(b)}
        {bLower && <span className="ml-1 text-[10px] font-sans font-semibold">(lower)</span>}
      </td>
      <td className="px-4 py-3 text-right font-mono text-slate-600">
        {diff === 0 ? "0" : `${diff > 0 ? "+" : "-"}${fmt(Math.abs(diff))}`}
      </td>
    </tr>
  );
}

export default function ScenarioComparisonPage() {
  return (
    <div>
      <PageHeader
        title="Scenario Comparison"
        description="Select any two saved scenarios from Neon PostgreSQL to compare architecture recommendations, costs, and scaling requirements."
      />
      <Suspense fallback={<Card><LoadingSpinner /></Card>}>
        <ScenarioComparisonInner />
      </Suspense>
    </div>
  );
}
