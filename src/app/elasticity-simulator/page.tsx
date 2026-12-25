"use client";

import { useMemo, useState } from "react";
import { RotateCcw, Sliders } from "lucide-react";
import { ElasticityResultsView } from "@/components/elasticity-charts";
import { Card, PageHeader } from "@/components/ui";
import { useActiveWorkload } from "@/components/workload-context";
import {
  CLOUD_CONFIG,
  ELASTICITY_INSTANCE_LIST,
  type ElasticityInstanceTypeId,
} from "@/config/cloud-config";
import { runElasticitySimulation } from "@/lib/elasticity-engine";
import { HOUR_LABELS, TRAFFIC_TEMPLATE_LIST } from "@/lib/traffic-templates";

export default function ElasticitySimulatorPage() {
  const { activeEstimate } = useActiveWorkload();

  const [instanceType, setInstanceType] = useState<ElasticityInstanceTypeId>(
    activeEstimate.elasticitySimulation.instanceType
  );
  const [targetUtilizationPct, setTargetUtilizationPct] = useState<number>(
    CLOUD_CONFIG.systemParameters.targetUtilizationPercent
  );
  const [minimumInstances, setMinimumInstances] = useState<number>(
    CLOUD_CONFIG.systemParameters.minimumInstances
  );
  const [scaleUpDelayHours, setScaleUpDelayHours] = useState<number>(
    CLOUD_CONFIG.systemParameters.scaleUpDelayHours
  );
  const [trafficCurve, setTrafficCurve] = useState<number[]>([
    ...activeEstimate.workload.trafficCurve,
  ]);
  const [showCurveEditor, setShowCurveEditor] = useState(false);

  const simulation = useMemo(() => {
    return runElasticitySimulation({
      trafficCurve,
      instanceType,
      targetUtilization: Math.min(1, Math.max(0.1, targetUtilizationPct / 100)),
      minimumInstances: Math.max(1, Math.floor(minimumInstances)),
      scaleUpDelayHours: Math.max(0, Math.floor(scaleUpDelayHours)),
    });
  }, [trafficCurve, instanceType, targetUtilizationPct, minimumInstances, scaleUpDelayHours]);

  function resetDefaults() {
    setInstanceType("iaas-small");
    setTargetUtilizationPct(CLOUD_CONFIG.systemParameters.targetUtilizationPercent);
    setMinimumInstances(CLOUD_CONFIG.systemParameters.minimumInstances);
    setScaleUpDelayHours(CLOUD_CONFIG.systemParameters.scaleUpDelayHours);
    setTrafficCurve([...activeEstimate.workload.trafficCurve]);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Elasticity Simulator"
        badge="Chronological 24h Engine"
        description="Simulate dynamic auto-scaling hour-by-hour with a realistic scale-up delay, SLA breach detection, and waste calculation."
        actions={
          <button
            type="button"
            onClick={resetDefaults}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
        }
      />

      {/* Interactive Simulator Controls */}
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900">Simulation Controls</h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TRAFFIC_TEMPLATE_LIST.filter((t) => t.id !== "custom").map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setTrafficCurve([...tpl.curve])}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800"
              >
                Load {tpl.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowCurveEditor((v) => !v)}
              className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-800 transition hover:bg-blue-100"
            >
              {showCurveEditor ? "Hide 24h Editor" : "Edit 24h Curve"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="sim-instance-type" className="mb-1 block text-xs font-semibold text-slate-700">
              Instance Type
            </label>
            <select
              id="sim-instance-type"
              value={instanceType}
              onChange={(e) => setInstanceType(e.target.value as ElasticityInstanceTypeId)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              {ELASTICITY_INSTANCE_LIST.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.name} ({inst.capacityRps} r/s • ₹{inst.hourlyRateINR}/hr)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sim-util" className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
              <span>Target Utilization</span>
              <span className="font-mono text-blue-700">{targetUtilizationPct}%</span>
            </label>
            <input
              id="sim-util"
              type="range"
              min={30}
              max={100}
              step={5}
              value={targetUtilizationPct}
              onChange={(e) => setTargetUtilizationPct(Number(e.target.value))}
              className="mt-2 w-full accent-blue-600"
            />
            <div className="mt-1 flex justify-between text-[10px] text-slate-400">
              <span>30%</span>
              <span>Default: 70%</span>
              <span>100%</span>
            </div>
          </div>

          <div>
            <label htmlFor="sim-min" className="mb-1 block text-xs font-semibold text-slate-700">
              Minimum Instances
            </label>
            <input
              id="sim-min"
              type="number"
              min={1}
              max={50}
              value={minimumInstances}
              onChange={(e) => setMinimumInstances(Math.max(1, Number(e.target.value) || 1))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label htmlFor="sim-delay" className="mb-1 block text-xs font-semibold text-slate-700">
              Scale-Up Delay (hours)
            </label>
            <input
              id="sim-delay"
              type="number"
              min={0}
              max={6}
              value={scaleUpDelayHours}
              onChange={(e) => {
                const v = Number(e.target.value);
                setScaleUpDelayHours(Number.isFinite(v) ? Math.min(6, Math.max(0, Math.floor(v))) : 1);
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {showCurveEditor && (
          <div className="mt-5 border-t border-slate-200 pt-4">
            <p className="mb-2 text-xs font-semibold text-slate-700">
              Custom 24-Hour Traffic Values (req/s)
            </p>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
              {HOUR_LABELS.map((label, idx) => (
                <div key={label}>
                  <label
                    htmlFor={`sim-hour-${idx}`}
                    className="mb-0.5 block text-center font-mono text-[10px] text-slate-500"
                  >
                    {label}
                  </label>
                  <input
                    id={`sim-hour-${idx}`}
                    type="number"
                    min={0}
                    value={trafficCurve[idx]}
                    onChange={(e) => {
                      const v = Math.max(0, Number(e.target.value) || 0);
                      const next = [...trafficCurve];
                      next[idx] = v;
                      setTrafficCurve(next);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-1.5 py-1 text-center font-mono text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      <ElasticityResultsView simulation={simulation} />
    </div>
  );
}
