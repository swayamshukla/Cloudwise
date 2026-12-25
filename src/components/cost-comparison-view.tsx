"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, Award, CheckCircle2, Info, Sparkles, TrendingDown } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { formatINR } from "@/lib/format";
import type {
  BreakEvenResult,
  CostComparisonResult,
  MixedPricingResult,
} from "@/lib/types";

export function CostComparisonView({
  costComparison,
  breakEven,
  mixedPricing,
  showBonusSections = true,
}: {
  costComparison: CostComparisonResult;
  breakEven?: BreakEvenResult;
  mixedPricing?: MixedPricingResult;
  showBonusSections?: boolean;
}) {
  const barData = costComparison.options.map((opt) => ({
    name: opt.name.replace(" IaaS", "\nIaaS"),
    shortName: opt.name,
    compute: opt.computeCost,
    storage: opt.storageCost,
    transfer: opt.dataTransferCost,
    total: opt.totalMonthlyCost,
    isCheapest: opt.isCheapest,
    isRecommended: opt.isRecommended,
  }));

  return (
    <div className="space-y-6">
      {costComparison.warnings.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="space-y-1">
              <p className="font-semibold">Capacity & SLA Notes</p>
              {costComparison.warnings.map((w, i) => (
                <p key={i} className="text-xs leading-relaxed text-amber-900">
                  {w}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Side-by-side Comparison Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
        {costComparison.options.map((opt) => (
          <Card
            key={opt.id}
            className={`relative flex flex-col justify-between transition ${
              opt.isCheapest
                ? "border-emerald-400 ring-1 ring-emerald-200"
                : opt.isRecommended
                  ? "border-blue-400 ring-1 ring-blue-200"
                  : ""
            }`}
          >
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                {opt.isCheapest && (
                  <Badge variant="emerald">
                    <Award className="mr-1 h-3 w-3" />
                    Cheapest
                  </Badge>
                )}
                {opt.isRecommended && (
                  <Badge variant="blue">
                    <CheckCircle2 className="mr-1 h-3 w-3" />
                    Recommended
                  </Badge>
                )}
              </div>

              <h3 className="mt-2.5 text-base font-bold text-slate-900">{opt.name}</h3>
              <p className="mt-0.5 text-xs text-slate-500">{opt.serviceModel}</p>

              <p className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900">
                {formatINR(opt.totalMonthlyCost, 0)}
                <span className="text-xs font-medium text-slate-500"> / mo</span>
              </p>

              <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>{opt.id === "saas" ? "Subscription" : "Compute"}</span>
                  <span className="font-semibold text-slate-900">
                    {formatINR(opt.computeCost)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Storage</span>
                  <span className="font-medium text-slate-800">
                    {formatINR(opt.storageCost)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Data Transfer</span>
                  <span className="font-medium text-slate-800">
                    {formatINR(opt.dataTransferCost)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-lg bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-600">
              {opt.capacitySummary}
            </div>
          </Card>
        ))}
      </div>

      {/* Bar Chart Comparing Five Options */}
      <Card>
        <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Monthly Cost Breakdown Across All Five Options
            </h2>
            <p className="text-xs text-slate-500">
              Stacked compute, storage (₹2/GB), and outbound transfer (₹5/GB) for a 30-day billing period.
            </p>
          </div>
          <Badge variant="navy">Cheapest: {costComparison.cheapestOptionName}</Badge>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barData} margin={{ top: 10, right: 20, left: 10, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="shortName"
                tick={{ fontSize: 11, fill: "#334155" }}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `₹${Number(v).toLocaleString("en-IN")}`}
                width={82}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "10px",
                  border: "1px solid #cbd5e1",
                  fontSize: "12px",
                }}
                formatter={(value, name) => [formatINR(Number(value)), String(name)]}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="compute" stackId="a" name="Compute / Subscription" fill="#1e3a8a" />
              <Bar dataKey="storage" stackId="a" name="Storage" fill="#3b82f6" />
              <Bar dataKey="transfer" stackId="a" name="Data Transfer Out" fill="#93c5fd" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Detailed Cost Breakdown Table */}
      <Card>
        <h2 className="mb-3 text-base font-bold text-slate-900">Detailed Cost Breakdown Table</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <th className="rounded-tl-lg px-4 py-3">Option</th>
                <th className="px-4 py-3 text-right">Compute / Sub.</th>
                <th className="px-4 py-3 text-right">Storage</th>
                <th className="px-4 py-3 text-right">Data Transfer</th>
                <th className="px-4 py-3 text-right">Total Monthly</th>
                <th className="rounded-tr-lg px-4 py-3">Billing Formula & Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {costComparison.options.map((opt) => (
                <tr
                  key={opt.id}
                  className={opt.isCheapest ? "bg-emerald-50/40" : "hover:bg-slate-50/70"}
                >
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{opt.name}</span>
                      {opt.isCheapest && <Badge variant="emerald">Cheapest</Badge>}
                      {opt.isRecommended && <Badge variant="blue">Rec</Badge>}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-800">
                    {formatINR(opt.computeCost)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-600">
                    {formatINR(opt.storageCost)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-600">
                    {formatINR(opt.dataTransferCost)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-sm font-bold text-slate-900">
                    {formatINR(opt.totalMonthlyCost)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{opt.billingNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
          <p className="font-semibold text-slate-800">On-Premise Amortization Breakdown</p>
          <p className="mt-1">
            One-time server price: {formatINR(costComparison.onPremiseBreakdown.oneTimeServerPrice, 0)} ÷{" "}
            {costComparison.onPremiseBreakdown.amortizationMonths} months ={" "}
            <span className="font-semibold text-slate-900">
              {formatINR(costComparison.onPremiseBreakdown.amortizedMonthlyServerCost)}/mo
            </span>{" "}
            + Power & upkeep:{" "}
            <span className="font-semibold text-slate-900">
              {formatINR(costComparison.onPremiseBreakdown.monthlyPowerAndUpkeep, 0)}/mo
            </span>{" "}
            (Capacity: {costComparison.onPremiseBreakdown.equivalentRawCapacityRps} req/s raw /{" "}
            {costComparison.onPremiseBreakdown.equivalentEffectiveCapacityRps} req/s at 70%).
          </p>
        </div>
      </Card>

      {/* Why Costs Differ */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <Info className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">Why These Costs Differ</h3>
          </div>
          <ul className="space-y-2 text-xs leading-relaxed text-slate-600">
            {costComparison.explanations.map((exp, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                <span>{exp}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <div className="mb-3 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-slate-600" />
            <h3 className="text-sm font-bold text-slate-900">Documented Assumptions</h3>
          </div>
          <ul className="space-y-2 text-xs leading-relaxed text-slate-600">
            {costComparison.assumptions.map((a, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                <span>{a}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* BONUS B: Mixed Pricing Plan */}
      {showBonusSections && mixedPricing && (
        <Card className="border-blue-200 bg-gradient-to-br from-white to-blue-50/30">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Mixed Pricing Plan Optimizer (Bonus B)
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Finds the lowest-cost combination of Reserved base instances (40% off) + On-Demand peak burst using {mixedPricing.vmName}.
              </p>
            </div>
            <Badge variant="blue">
              {mixedPricing.recommendedReservedCount} Reserved + {mixedPricing.onDemandPeakCapacityInstances} On-Demand Peak
            </Badge>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Optimal Reserved Base</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {mixedPricing.recommendedReservedCount} <span className="text-xs font-medium text-slate-500">VMs</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-[11px] font-semibold uppercase text-slate-500">On-Demand Peak Burst</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {mixedPricing.onDemandPeakCapacityInstances} <span className="text-xs font-medium text-slate-500">VMs</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Total Monthly Cost</p>
              <p className="mt-1 text-xl font-bold text-blue-700">
                {formatINR(mixedPricing.totalMonthlyCostINR, 0)}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <p className="text-[11px] font-semibold uppercase text-emerald-800">Saved vs Pure On-Demand</p>
              <p className="mt-1 text-xl font-bold text-emerald-700">
                {formatINR(mixedPricing.savingsVsPureOnDemandINR, 0)}
                <span className="ml-1 text-xs font-medium">({mixedPricing.savingsVsPureOnDemandPct}%)</span>
              </p>
            </div>
          </div>

          <p className="mt-4 rounded-xl bg-white p-3 text-xs leading-relaxed text-slate-700 ring-1 ring-slate-200">
            {mixedPricing.explanation}
          </p>

          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mixedPricing.candidates} margin={{ top: 8, right: 16, left: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="reservedCount"
                  tick={{ fontSize: 11, fill: "#475569" }}
                  label={{ value: "Reserved Instance Count (Base Load)", position: "insideBottom", offset: -2, fontSize: 11, fill: "#64748b" }}
                  height={40}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  tickFormatter={(v) => `₹${Number(v).toLocaleString("en-IN")}`}
                  width={76}
                />
                <Tooltip
                  formatter={(v, name) => [formatINR(Number(v)), String(name)]}
                  labelFormatter={(l) => `${l} Reserved Base Instance(s)`}
                />
                <Bar dataKey="computeTotalINR" name="Monthly Compute Total" radius={[6, 6, 0, 0]}>
                  {mixedPricing.candidates.map((c) => (
                    <Cell
                      key={c.reservedCount}
                      fill={c.isOptimal ? "#059669" : "#94a3b8"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* BONUS A: Break-Even Analysis */}
      {showBonusSections && breakEven && (
        <Card>
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-blue-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Cloud vs On-Premise Break-Even Analysis (Bonus A)
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Cumulative expenditure over {breakEven.horizonMonths} months comparing {breakEven.comparisonCloudOptionName} against On-Premise (₹2,40,000 upfront + monthly upkeep, storage & transfer).
              </p>
            </div>
            <Badge variant={breakEven.breakEvenMonth ? "emerald" : "amber"}>
              {breakEven.breakEvenMonth
                ? `Break-Even: Month ${breakEven.breakEvenMonth}`
                : `No Break-Even in ${breakEven.horizonMonths} Mo`}
            </Badge>
          </div>

          <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
            {breakEven.summary}
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={breakEven.points} margin={{ top: 8, right: 20, left: 10, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  tickFormatter={(m) => `M${m}`}
                  interval={5}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  width={88}
                  tickFormatter={(v) => `₹${(Number(v) / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  formatter={(v, name) => [formatINR(Number(v)), String(name)]}
                  labelFormatter={(m) => `Month ${m}`}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                {breakEven.breakEvenMonth !== null && (
                  <ReferenceLine
                    x={breakEven.breakEvenMonth}
                    stroke="#059669"
                    strokeDasharray="4 4"
                    label={{
                      value: `Break-even M${breakEven.breakEvenMonth}`,
                      fill: "#047857",
                      fontSize: 11,
                      position: "top",
                    }}
                  />
                )}
                <Line
                  type="monotone"
                  dataKey="cloudCumulativeINR"
                  name={`${breakEven.comparisonCloudOptionName} (Cumulative)`}
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="onPremiseCumulativeINR"
                  name="On-Premise (Cumulative)"
                  stroke="#0f172a"
                  strokeWidth={2.5}
                  strokeDasharray="5 3"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
    </div>
  );
}
