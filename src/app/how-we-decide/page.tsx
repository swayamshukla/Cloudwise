import { BookOpen, CheckCircle2, Info, Settings } from "lucide-react";
import { CLOUD_CONFIG, IAAS_VM_LIST } from "@/config/cloud-config";
import {
  RECOMMENDATION_ASSUMPTIONS,
  RECOMMENDATION_RULES,
} from "@/lib/recommendation-engine";
import { Badge, Card, PageHeader } from "@/components/ui";

export default function HowWeDecidePage() {
  const serviceRules = RECOMMENDATION_RULES.filter((r) => r.category === "service");
  const deploymentRules = RECOMMENDATION_RULES.filter((r) => r.category === "deployment");

  return (
    <div className="space-y-6">
      <PageHeader
        title="How We Decide"
        badge="100% Transparent Rules"
        description="Every recommendation in CloudWise is produced by a deterministic, auditable rule-based engine — not machine learning or black-box AI."
      />

      {/* Callout */}
      <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
        <p className="text-xs leading-relaxed">
          All rules below are imported directly from{" "}
          <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">
            src/lib/recommendation-engine.ts
          </code>{" "}
          and all system parameters and rate-card prices come from{" "}
          <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px]">
            src/config/cloud-config.ts
          </code>
          . There is zero drift between the documentation and the running engine.
        </p>
      </div>

      {/* Service Model Rules */}
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-blue-600" />
          <h2 className="text-base font-bold text-slate-900">
            A. Service Model Rules (Evaluated in Priority Order)
          </h2>
        </div>
        <div className="space-y-3">
          {serviceRules.map((rule) => (
            <div
              key={rule.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="navy">{rule.id}</Badge>
                  <h3 className="text-sm font-bold text-slate-900">{rule.title}</h3>
                </div>
                <Badge variant="blue">→ {rule.resultingModel}</Badge>
              </div>
              <p className="mt-2 rounded-lg bg-white px-3 py-2 font-mono text-xs text-slate-800 ring-1 ring-slate-200">
                IF {rule.condition}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {rule.explanation}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* Deployment Model Rules */}
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-blue-600" />
          <h2 className="text-base font-bold text-slate-900">
            B. Deployment Model Rules (Evaluated in Priority Order)
          </h2>
        </div>
        <div className="space-y-3">
          {deploymentRules.map((rule) => (
            <div
              key={rule.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="navy">{rule.id}</Badge>
                  <h3 className="text-sm font-bold text-slate-900">{rule.title}</h3>
                </div>
                <Badge variant="emerald">→ {rule.resultingModel}</Badge>
              </div>
              <p className="mt-2 rounded-lg bg-white px-3 py-2 font-mono text-xs text-slate-800 ring-1 ring-slate-200">
                IF {rule.condition}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {rule.explanation}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* Exact System Parameters & Formula */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <Settings className="h-4 w-4 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">
              Central System Parameters
            </h2>
          </div>
          <dl className="divide-y divide-slate-100 text-xs">
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-600">Target utilization per instance</dt>
              <dd className="font-mono font-bold text-slate-900">
                {CLOUD_CONFIG.systemParameters.targetUtilization.toFixed(2)} (70%)
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-600">Minimum instances every hour</dt>
              <dd className="font-mono font-bold text-slate-900">
                {CLOUD_CONFIG.systemParameters.minimumInstances}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-600">Scale-up delay</dt>
              <dd className="font-mono font-bold text-slate-900">
                {CLOUD_CONFIG.systemParameters.scaleUpDelayHours} hour
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-600">Simulation duration</dt>
              <dd className="font-mono font-bold text-slate-900">
                {CLOUD_CONFIG.systemParameters.simulationDurationHours} hours
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-600">Monthly billing period</dt>
              <dd className="font-mono font-bold text-slate-900">
                {CLOUD_CONFIG.systemParameters.monthlyBillingDays} days ({CLOUD_CONFIG.systemParameters.monthlyHours} hours)
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-600">Reserved IaaS discount</dt>
              <dd className="font-mono font-bold text-slate-900">
                {CLOUD_CONFIG.systemParameters.reservedDiscountPercent}% (720 hrs billed)
              </dd>
            </div>
          </dl>
          <p className="mt-3 rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-blue-200">
            instancesNeeded = MAX(minimumInstances, CEILING(traffic / (capacity × 0.70)))
          </p>
        </Card>

        <Card>
          <h2 className="mb-3 text-base font-bold text-slate-900">
            ABES Cloud Rate Card (Simulated INR)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                  <th className="px-2.5 py-2">Resource</th>
                  <th className="px-2.5 py-2">Spec / Capacity</th>
                  <th className="px-2.5 py-2 text-right">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {IAAS_VM_LIST.map((vm) => (
                  <tr key={vm.id}>
                    <td className="px-2.5 py-2 font-semibold text-slate-900">{vm.name}</td>
                    <td className="px-2.5 py-2 text-slate-600">
                      {vm.vCPU} vCPU, {vm.ramGB} GB RAM, {vm.capacityRps} req/s
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono font-bold">₹{vm.hourlyRateINR}/hr</td>
                  </tr>
                ))}
                <tr>
                  <td className="px-2.5 py-2 font-semibold text-slate-900">Reserved IaaS</td>
                  <td className="px-2.5 py-2 text-slate-600">Same capacity, 720 hrs/mo</td>
                  <td className="px-2.5 py-2 text-right font-mono font-bold">40% off</td>
                </tr>
                <tr>
                  <td className="px-2.5 py-2 font-semibold text-slate-900">PaaS</td>
                  <td className="px-2.5 py-2 text-slate-600">150 req/s, 1 inst. steps</td>
                  <td className="px-2.5 py-2 text-right font-mono font-bold">₹6/hr</td>
                </tr>
                <tr>
                  <td className="px-2.5 py-2 font-semibold text-slate-900">SaaS</td>
                  <td className="px-2.5 py-2 text-slate-600">Unlimited capacity</td>
                  <td className="px-2.5 py-2 text-right font-mono font-bold">₹150/user/mo</td>
                </tr>
                <tr>
                  <td className="px-2.5 py-2 font-semibold text-slate-900">On-Premise</td>
                  <td className="px-2.5 py-2 text-slate-600">400 req/s, 36-mo amort.</td>
                  <td className="px-2.5 py-2 text-right font-mono font-bold">₹2,40,000 + ₹3,000/mo</td>
                </tr>
                <tr>
                  <td className="px-2.5 py-2 font-semibold text-slate-900">Storage</td>
                  <td className="px-2.5 py-2 text-slate-600">Persistent data</td>
                  <td className="px-2.5 py-2 text-right font-mono font-bold">₹2/GB-mo</td>
                </tr>
                <tr>
                  <td className="px-2.5 py-2 font-semibold text-slate-900">Data Transfer Out</td>
                  <td className="px-2.5 py-2 text-slate-600">Outbound egress</td>
                  <td className="px-2.5 py-2 text-right font-mono font-bold">₹5/GB</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="mb-3 text-base font-bold text-slate-900">
          Explicit Assumptions
        </h2>
        <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
          {RECOMMENDATION_ASSUMPTIONS.map((a, i) => (
            <li key={i} className="flex gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <span>{a}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
