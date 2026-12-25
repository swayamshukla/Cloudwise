"use client";

import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, CheckCircle2, Clock, PiggyBank, Server, TrendingDown } from "lucide-react";
import { Badge, Card, KpiCard } from "@/components/ui";
import { formatINR } from "@/lib/format";
import type { ElasticitySimulationResult } from "@/lib/types";

export function ElasticityResultsView({
  simulation,
}: {
  simulation: ElasticitySimulationResult;
}) {
  const { summary, hourly } = simulation;
  const breachPoints = hourly.filter((h) => h.slaBreach);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Fixed Peak Provisioning"
          value={`${summary.peakRequiredInstances} inst.`}
          sublabel={`Max active: ${summary.maxActiveInstances} • Peak: ${summary.peakTrafficRps} req/s`}
          icon={<Server className="h-5 w-5" />}
          tone="blue"
        />
        <KpiCard
          label="Over-Provisioning Waste"
          value={`${summary.overProvisioningWastePct}%`}
          sublabel={`Dynamic unused cap: ${summary.dynamicUnusedCapacityPct}%`}
          icon={<TrendingDown className="h-5 w-5" />}
          tone="amber"
        />
        <KpiCard
          label="Money Saved by Scaling"
          value={`${formatINR(summary.moneySavedMonthly, 0)}/mo`}
          sublabel={`${formatINR(summary.moneySavedDaily)}/day (${summary.savingsPercentage}% saved)`}
          icon={<PiggyBank className="h-5 w-5" />}
          tone="emerald"
        />
        <KpiCard
          label="SLA Breach Hours"
          value={`${summary.slaBreachCount} hr${summary.slaBreachCount === 1 ? "" : "s"}`}
          sublabel={
            summary.slaBreachCount > 0
              ? `At ${summary.slaBreachLabels.join(", ")}`
              : "Zero breaches detected"
          }
          icon={
            summary.slaBreachCount > 0 ? (
              <AlertTriangle className="h-5 w-5" />
            ) : (
              <CheckCircle2 className="h-5 w-5" />
            )
          }
          tone={summary.slaBreachCount > 0 ? "rose" : "emerald"}
        />
      </div>

      {summary.slaBreachCount > 0 ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-950"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold">
                {summary.slaBreachCount} SLA Breach Hour(s) Caused by {simulation.scaleUpDelayHours}-Hour Scale-Up Delay
              </p>
              <p className="mt-1 text-xs leading-relaxed text-rose-900">
                Demand exceeded active effective capacity ({Math.round(simulation.targetUtilization * 100)}% utilization target) at:{" "}
                <span className="font-mono font-bold">{summary.slaBreachLabels.join(", ")}</span>.
                Pre-warming instances ahead of predictable spikes or keeping a higher minimum floor eliminates these breaches.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <p className="text-xs font-medium">
              No SLA breaches occurred across the 24-hour simulation with {simulation.instanceName} (target utilization {Math.round(simulation.targetUtilization * 100)}%, min {simulation.minimumInstances} instance(s), {simulation.scaleUpDelayHours}h scale-up delay).
            </p>
          </div>
        </div>
      )}

      {/* Chart 1: Required vs Active Instances */}
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Required vs Active Instances (Chronological Simulation)
            </h3>
            <p className="text-xs text-slate-500">
              Active instances lag behind required demand by {simulation.scaleUpDelayHours} hour(s) during scale-up spikes.
            </p>
          </div>
          <Badge variant="navy">{simulation.instanceName}</Badge>
        </div>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={hourly} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} interval={2} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} width={40} />
              <Tooltip
                contentStyle={{ borderRadius: "10px", border: "1px solid #cbd5e1", fontSize: "12px" }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Line
                type="stepAfter"
                dataKey="requiredInstances"
                name="Required Instances"
                stroke="#2563eb"
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
              <Line
                type="stepAfter"
                dataKey="activeInstances"
                name="Active Instances (After Delay)"
                stroke="#059669"
                strokeWidth={2.5}
                strokeDasharray="6 3"
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="text-base font-bold text-slate-900">
            Traffic Demand vs Available Effective Capacity
          </h3>
          <p className="mb-3 text-xs text-slate-500">
            Red dots mark SLA breach hours where demand exceeds active effective capacity ({Math.round(simulation.targetUtilization * 100)}% target).
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={hourly} margin={{ top: 10, right: 14, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748b" }} interval={3} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} width={44} />
                <Tooltip
                  contentStyle={{ borderRadius: "10px", border: "1px solid #cbd5e1", fontSize: "12px" }}
                  formatter={(v, name) => [`${Number(v)} req/s`, String(name)]}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Area
                  type="stepAfter"
                  dataKey="effectiveCapacityRps"
                  name="Active Effective Capacity"
                  stroke="#059669"
                  fill="#d1fae5"
                  fillOpacity={0.65}
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="traffic"
                  name="Traffic Demand"
                  stroke="#1e3a8a"
                  strokeWidth={2.3}
                  dot={false}
                />
                {breachPoints.map((bp) => (
                  <ReferenceDot
                    key={bp.hour}
                    x={bp.label}
                    y={bp.traffic}
                    r={5}
                    fill="#e11d48"
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />
                ))}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h3 className="text-base font-bold text-slate-900">
            Hourly Cost: Dynamic Scaling vs Fixed Peak
          </h3>
          <p className="mb-3 text-xs text-slate-500">
            Monthly Dynamic: <span className="font-semibold text-emerald-700">{formatINR(summary.totalDynamicMonthlyCost, 0)}</span> vs Fixed Peak:{" "}
            <span className="font-semibold text-slate-800">{formatINR(summary.fixedPeakMonthlyCost, 0)}</span>
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourly} margin={{ top: 10, right: 14, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748b" }} interval={3} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} width={46} tickFormatter={(v) => `₹${v}`} />
                <Tooltip
                  contentStyle={{ borderRadius: "10px", border: "1px solid #cbd5e1", fontSize: "12px" }}
                  formatter={(v, name) => [formatINR(Number(v)), String(name)]}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="hourlyFixedPeakCost" name="Fixed Peak Cost/hr" fill="#cbd5e1" radius={[3, 3, 0, 0]} />
                <Bar dataKey="hourlyDynamicCost" name="Dynamic Active Cost/hr" fill="#2563eb" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Hour-by-Hour Chronological Table */}
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-blue-600" />
            <h3 className="text-base font-bold text-slate-900">
              Chronological 24-Hour Simulation Log
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            {summary.scalingEventsCount} scaling event(s)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-3 py-2.5">Hour</th>
                <th className="px-3 py-2.5 text-right">Demand (req/s)</th>
                <th className="px-3 py-2.5 text-right">Required</th>
                <th className="px-3 py-2.5 text-right">Active</th>
                <th className="px-3 py-2.5 text-right">Eff. Cap.</th>
                <th className="px-3 py-2.5 text-right">Served</th>
                <th className="px-3 py-2.5 text-right">Dynamic ₹</th>
                <th className="px-3 py-2.5">SLA Status</th>
                <th className="px-3 py-2.5">Scaling Event</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hourly.map((row) => (
                <tr
                  key={row.hour}
                  className={row.slaBreach ? "bg-rose-50/70" : "hover:bg-slate-50"}
                >
                  <td className="px-3 py-2 font-mono font-semibold text-slate-900">{row.label}</td>
                  <td className="px-3 py-2 text-right font-mono text-slate-800">{row.traffic}</td>
                  <td className="px-3 py-2 text-right font-mono font-semibold text-blue-700">
                    {row.requiredInstances}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-semibold text-emerald-700">
                    {row.activeInstances}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-slate-600">
                    {row.effectiveCapacityRps}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-slate-600">
                    {row.servedCapacityRps}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-slate-800">
                    {formatINR(row.hourlyDynamicCost, 0)}
                  </td>
                  <td className="px-3 py-2">
                    {row.slaBreach ? (
                      <Badge variant="rose">Breach (-{row.slaDeficitRps})</Badge>
                    ) : (
                      <Badge variant="emerald">OK</Badge>
                    )}
                  </td>
                  <td className="px-3 py-2 text-slate-600">{row.scalingNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="bg-slate-50">
        <h3 className="text-sm font-bold text-slate-900">Simulation Assumptions</h3>
        <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
          {simulation.assumptions.map((a, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
              <span>{a}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
