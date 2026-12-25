"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Calculator,
  Database,
  Loader2,
  Sparkles,
  Wand2,
} from "lucide-react";
import { TrafficCurveChart } from "@/components/traffic-curve-chart";
import { useToast } from "@/components/toast-provider";
import { Badge, Card } from "@/components/ui";
import { useActiveWorkload } from "@/components/workload-context";
import {
  HOUR_LABELS,
  SAMPLE_SCENARIO,
  TRAFFIC_TEMPLATES,
  TRAFFIC_TEMPLATE_LIST,
} from "@/lib/traffic-templates";
import type { FullEstimateResult, TrafficTemplateId, WorkloadInput } from "@/lib/types";

interface WorkloadFormProps {
  initialValues?: WorkloadInput;
  editScenarioId?: string;
  onSaved?: (scenarioId: string, estimate: FullEstimateResult) => void;
}

export function WorkloadForm({ initialValues, editScenarioId, onSaved }: WorkloadFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { setActiveEstimate } = useActiveWorkload();

  const start = initialValues ?? SAMPLE_SCENARIO;
  const [scenarioName, setScenarioName] = useState(start.scenarioName);
  const [businessName, setBusinessName] = useState(start.businessName ?? "");
  const [users, setUsers] = useState(String(start.users));
  const [storageGB, setStorageGB] = useState(String(start.storageGB));
  const [dataOutGB, setDataOutGB] = useState(String(start.dataOutGB));
  const [osControlRequired, setOsControlRequired] = useState(start.osControlRequired);
  const [campusDataRequired, setCampusDataRequired] = useState(start.campusDataRequired);
  const [readyToUseSoftware, setReadyToUseSoftware] = useState(Boolean(start.readyToUseSoftware));
  const [needsPublicBurst, setNeedsPublicBurst] = useState(Boolean(start.needsPublicBurst));
  const [isSharedMultiOrg, setIsSharedMultiOrg] = useState(Boolean(start.isSharedMultiOrg));
  const [trafficTemplate, setTrafficTemplate] = useState<TrafficTemplateId>(
    start.trafficTemplate ?? "college-erp"
  );
  const [trafficStrings, setTrafficStrings] = useState<string[]>(
    start.trafficCurve.map((v) => String(v))
  );

  // Natural-language quick-fill bonus state
  const [nlPrompt, setNlPrompt] = useState("");
  const [nlLoading, setNlLoading] = useState(false);

  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [submittingMode, setSubmittingMode] = useState<"analyze" | "save" | null>(null);

  const numericCurve = trafficStrings.map((s) => {
    const n = Number(s);
    return s.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : 0;
  });

  function applyTemplate(templateId: TrafficTemplateId, alsoFillDefaults = false) {
    const tpl = TRAFFIC_TEMPLATES[templateId];
    setTrafficTemplate(templateId);
    setTrafficStrings(tpl.curve.map((v) => String(v)));
    if (alsoFillDefaults) {
      setScenarioName(tpl.name);
      setBusinessName(tpl.defaultBusinessName);
      setUsers(String(tpl.defaultUsers));
      setStorageGB(String(tpl.defaultStorageGB));
      setDataOutGB(String(tpl.defaultDataOutGB));
      setOsControlRequired(tpl.defaultOsControlRequired);
      setCampusDataRequired(tpl.defaultCampusDataRequired);
      setReadyToUseSoftware(false);
      setNeedsPublicBurst(false);
      setIsSharedMultiOrg(false);
    }
  }

  function loadSampleScenario() {
    setScenarioName(SAMPLE_SCENARIO.scenarioName);
    setBusinessName(SAMPLE_SCENARIO.businessName ?? "");
    setUsers(String(SAMPLE_SCENARIO.users));
    setStorageGB(String(SAMPLE_SCENARIO.storageGB));
    setDataOutGB(String(SAMPLE_SCENARIO.dataOutGB));
    setOsControlRequired(SAMPLE_SCENARIO.osControlRequired);
    setCampusDataRequired(SAMPLE_SCENARIO.campusDataRequired);
    setReadyToUseSoftware(false);
    setNeedsPublicBurst(false);
    setIsSharedMultiOrg(false);
    setTrafficTemplate("college-erp");
    setTrafficStrings(SAMPLE_SCENARIO.trafficCurve.map((v) => String(v)));
    setFormErrors([]);
    showToast("info", "Sample scenario loaded", "Loaded the official College ERP test data (800 users, 100 GB storage, 50 GB egress).");
  }

  async function handleNaturalLanguageParse() {
    if (!nlPrompt.trim()) {
      showToast("error", "Enter a description first", "Example: I am running a college ERP for 800 users with 100 GB storage.");
      return;
    }
    setNlLoading(true);
    try {
      const res = await fetch("/api/parse-workload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: nlPrompt }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", "Could not parse description", json.error ?? "Try including numbers like '800 users' and '100 GB storage'.");
        return;
      }
      const p = json.parsed;
      if (p.trafficTemplate) applyTemplate(p.trafficTemplate, false);
      if (p.scenarioName) setScenarioName(p.scenarioName);
      if (p.businessName) setBusinessName(p.businessName);
      if (typeof p.users === "number") setUsers(String(p.users));
      if (typeof p.storageGB === "number") setStorageGB(String(p.storageGB));
      if (typeof p.dataOutGB === "number") setDataOutGB(String(p.dataOutGB));
      if (typeof p.osControlRequired === "boolean") setOsControlRequired(p.osControlRequired);
      if (typeof p.campusDataRequired === "boolean") setCampusDataRequired(p.campusDataRequired);
      if (typeof p.readyToUseSoftware === "boolean") setReadyToUseSoftware(p.readyToUseSoftware);

      if (p.matchedFields.length > 0) {
        showToast("success", "Form updated from description", p.matchedFields.join(" • "));
      } else {
        showToast("info", "No specific fields detected", "Try phrases like 'college ERP for 800 users with 100 GB storage and 50 GB egress'.");
      }
    } catch {
      showToast("error", "Network error", "Could not reach the parser endpoint.");
    } finally {
      setNlLoading(false);
    }
  }

  function validateAndBuildPayload(): WorkloadInput | null {
    const errors: string[] = [];
    if (!scenarioName.trim()) {
      errors.push("Scenario name is required.");
    }
    const usersNum = Number(users);
    if (users.trim() === "" || !Number.isFinite(usersNum) || !Number.isInteger(usersNum) || usersNum <= 0) {
      errors.push("Total users must be a positive whole number.");
    }
    const storageNum = Number(storageGB);
    if (storageGB.trim() === "" || !Number.isFinite(storageNum) || storageNum < 0) {
      errors.push("Storage required (GB) cannot be negative.");
    }
    const dataOutNum = Number(dataOutGB);
    if (dataOutGB.trim() === "" || !Number.isFinite(dataOutNum) || dataOutNum < 0) {
      errors.push("Monthly data transfer out (GB) cannot be negative.");
    }

    if (trafficStrings.length !== 24) {
      errors.push("Exactly 24 hourly traffic values are required.");
    }
    const parsedCurve: number[] = [];
    const badHours: string[] = [];
    trafficStrings.forEach((raw, idx) => {
      const n = Number(raw);
      if (raw.trim() === "" || !Number.isFinite(n) || n < 0) {
        badHours.push(HOUR_LABELS[idx]);
      } else {
        parsedCurve.push(n);
      }
    });
    if (badHours.length > 0) {
      errors.push(`Traffic must be non-negative numbers for all 24 hours. Check: ${badHours.slice(0, 6).join(", ")}${badHours.length > 6 ? "..." : ""}.`);
    }

    setFormErrors(errors);
    if (errors.length > 0) return null;

    return {
      scenarioName: scenarioName.trim(),
      businessName: businessName.trim() || scenarioName.trim(),
      users: usersNum,
      storageGB: storageNum,
      dataOutGB: dataOutNum,
      osControlRequired,
      campusDataRequired,
      readyToUseSoftware,
      needsPublicBurst,
      isSharedMultiOrg,
      trafficTemplate,
      trafficCurve: parsedCurve,
    };
  }

  async function handleSubmit(mode: "analyze" | "save") {
    const payload = validateAndBuildPayload();
    if (!payload) {
      showToast("error", "Please fix validation errors", "Check the highlighted errors above the form.");
      return;
    }

    setSubmittingMode(mode);
    setFormErrors([]);

    try {
      if (mode === "analyze") {
        const res = await fetch("/api/estimate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setFormErrors([json.error ?? "Calculation failed."]);
          showToast("error", "Estimation failed", json.error ?? "Server rejected the payload.");
          return;
        }
        const estimate: FullEstimateResult = {
          success: true,
          generatedAt: json.generatedAt,
          currency: json.currency,
          disclaimer: json.disclaimer,
          workload: {
            ...payload,
            businessName: payload.businessName ?? payload.scenarioName,
            readyToUseSoftware: Boolean(payload.readyToUseSoftware),
            needsPublicBurst: Boolean(payload.needsPublicBurst),
            isSharedMultiOrg: Boolean(payload.isSharedMultiOrg),
            trafficTemplate: payload.trafficTemplate ?? "custom",
          },
          recommendation: json.recommendation,
          costComparison: json.costBreakdown,
          elasticitySimulation: json.elasticitySimulation,
          mixedPricingPlan: json.mixedPricingPlan,
          breakEvenAnalysis: json.breakEvenAnalysis,
          warnings: json.warnings ?? [],
        };
        setActiveEstimate(estimate, editScenarioId ?? null);
        showToast(
          "success",
          "Workload analyzed!",
          `Recommended: ${estimate.recommendation.serviceModel} on ${estimate.recommendation.deploymentModel}.`
        );
        router.push("/recommendations");
      } else {
        const url = editScenarioId ? `/api/scenarios/${editScenarioId}` : "/api/scenarios";
        const method = editScenarioId ? "PUT" : "POST";
        const res = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setFormErrors([json.error ?? "Could not save scenario to database."]);
          showToast("error", "Save failed", json.error ?? "Database error occurred.");
          return;
        }
        const savedId: string = json.scenario.id;
        setActiveEstimate(json.estimate, savedId);
        showToast(
          "success",
          editScenarioId ? "Scenario updated!" : "Scenario saved to Neon DB!",
          `Shareable link ready at /scenario/${savedId}`
        );
        if (onSaved) {
          onSaved(savedId, json.estimate);
        } else {
          router.push(`/scenario/${savedId}`);
        }
      }
    } catch {
      const msg = "Network error communicating with the API route.";
      setFormErrors([msg]);
      showToast("error", "Request failed", msg);
    } finally {
      setSubmittingMode(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Optional Natural Language Quick-Fill Bonus */}
      <Card className="border-blue-200 bg-blue-50/40">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 text-blue-600" />
          <h2 className="text-sm font-bold text-slate-900">Quick-Fill from Plain English (Optional Bonus)</h2>
          <Badge variant="blue">Offline Rule-Based • No API Key</Badge>
        </div>
        <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={nlPrompt}
            onChange={(e) => setNlPrompt(e.target.value)}
            placeholder='Try: "I am running a college ERP for 800 users with 100 GB storage and 50 GB transfer"'
            aria-label="Describe your workload in plain English"
            className="flex-1 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
          <button
            type="button"
            onClick={handleNaturalLanguageParse}
            disabled={nlLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
          >
            {nlLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
            Extract Fields
          </button>
        </div>
      </Card>

      {/* Validation Errors */}
      {formErrors.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-950"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <ul className="space-y-1 text-xs font-medium">
              {formErrors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Core Inputs */}
        <Card className="space-y-5 xl:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Workload Profile</h2>
            <button
              type="button"
              onClick={loadSampleScenario}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Load Sample Scenario
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="scenarioName" className="mb-1 block text-xs font-semibold text-slate-700">
                Scenario Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="scenarioName"
                type="text"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                placeholder="e.g. College ERP Peak Semester"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label htmlFor="businessName" className="mb-1 block text-xs font-semibold text-slate-700">
                Business / Workload Name
              </label>
              <input
                id="businessName"
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. ABES Academic ERP Portal"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="users" className="mb-1 block text-xs font-semibold text-slate-700">
                  Total Users <span className="text-rose-500">*</span>
                </label>
                <input
                  id="users"
                  type="number"
                  min={1}
                  step={1}
                  value={users}
                  onChange={(e) => setUsers(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <label htmlFor="storageGB" className="mb-1 block text-xs font-semibold text-slate-700">
                  Storage (GB) <span className="text-rose-500">*</span>
                </label>
                <input
                  id="storageGB"
                  type="number"
                  min={0}
                  step="any"
                  value={storageGB}
                  onChange={(e) => setStorageGB(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <label htmlFor="dataOutGB" className="mb-1 block text-xs font-semibold text-slate-700">
                  Egress (GB/mo) <span className="text-rose-500">*</span>
                </label>
                <input
                  id="dataOutGB"
                  type="number"
                  min={0}
                  step="any"
                  value={dataOutGB}
                  onChange={(e) => setDataOutGB(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            {/* Mandatory Yes/No toggles */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Architecture Requirements
              </p>

              <fieldset className="flex items-center justify-between gap-3">
                <legend className="text-xs font-medium text-slate-800">
                  OS-level control required?
                </legend>
                <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setOsControlRequired(true);
                      setReadyToUseSoftware(false);
                    }}
                    className={`rounded-md px-3 py-1 transition ${
                      osControlRequired ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setOsControlRequired(false)}
                    className={`rounded-md px-3 py-1 transition ${
                      !osControlRequired ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    No
                  </button>
                </div>
              </fieldset>

              <fieldset className="flex items-center justify-between gap-3">
                <legend className="text-xs font-medium text-slate-800">
                  Must data stay on campus?
                </legend>
                <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setCampusDataRequired(true)}
                    className={`rounded-md px-3 py-1 transition ${
                      campusDataRequired ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setCampusDataRequired(false)}
                    className={`rounded-md px-3 py-1 transition ${
                      !campusDataRequired ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    No
                  </button>
                </div>
              </fieldset>

              {/* Optional fine-grained rule inputs */}
              <div className="space-y-2 border-t border-slate-200 pt-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={readyToUseSoftware}
                    disabled={osControlRequired}
                    onChange={(e) => setReadyToUseSoftware(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  <span>Prefer ready-to-use software (triggers SaaS recommendation when OS control is No)</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={needsPublicBurst}
                    disabled={!campusDataRequired}
                    onChange={(e) => setNeedsPublicBurst(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  <span>Also requires public cloud bursting (triggers Hybrid Cloud when campus data is Yes)</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={isSharedMultiOrg}
                    disabled={campusDataRequired}
                    onChange={(e) => setIsSharedMultiOrg(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  <span>Shared infrastructure for multiple organizations (triggers Community Cloud)</span>
                </label>
              </div>
            </div>
          </div>
        </Card>

        {/* Right: Traffic Template, Preview Chart & 24h Editor */}
        <Card className="space-y-5 xl:col-span-7">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              24-Hour Traffic Pattern (00:00 – 23:00)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Select a preset template or edit any of the 24 hourly request/second values below.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {TRAFFIC_TEMPLATE_LIST.map((tpl) => {
              const selected = trafficTemplate === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl.id, tpl.id !== "custom")}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    selected
                      ? "border-blue-600 bg-blue-50 ring-1 ring-blue-200"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <p className={`text-xs font-bold ${selected ? "text-blue-800" : "text-slate-900"}`}>
                    {tpl.name}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-500">
                    Peak: {Math.max(...tpl.curve)} req/s
                  </p>
                </button>
              );
            })}
          </div>

          {/* Live Chart Preview Before Calculation */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">Live Traffic Preview</span>
              <span className="font-mono text-xs text-slate-600">
                Peak: <strong>{Math.max(...numericCurve)} req/s</strong> • Avg:{" "}
                <strong>{(numericCurve.reduce((a, b) => a + b, 0) / 24).toFixed(1)} req/s</strong>
              </span>
            </div>
            <TrafficCurveChart curve={numericCurve} height={210} />
          </div>

          {/* Editable 24-Hour Grid */}
          <div>
            <p className="mb-2 text-xs font-semibold text-slate-700">
              Edit Hourly Traffic Values (requests / second)
            </p>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
              {HOUR_LABELS.map((label, idx) => {
                const raw = trafficStrings[idx] ?? "";
                const invalid = raw.trim() === "" || !Number.isFinite(Number(raw)) || Number(raw) < 0;
                return (
                  <div key={label}>
                    <label
                      htmlFor={`traffic-${idx}`}
                      className="mb-0.5 block text-center font-mono text-[10px] font-medium text-slate-500"
                    >
                      {label}
                    </label>
                    <input
                      id={`traffic-${idx}`}
                      type="number"
                      min={0}
                      step="any"
                      value={raw}
                      onChange={(e) => {
                        const next = [...trafficStrings];
                        next[idx] = e.target.value;
                        setTrafficStrings(next);
                        setTrafficTemplate("custom");
                      }}
                      className={`w-full rounded-lg border px-1.5 py-1.5 text-center font-mono text-xs focus:outline-none focus:ring-2 ${
                        invalid
                          ? "border-rose-400 bg-rose-50 text-rose-900 focus:ring-rose-200"
                          : "border-slate-300 bg-white text-slate-900 focus:border-blue-500 focus:ring-blue-100"
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      </div>

      {/* Action Footer */}
      <div className="flex flex-col-reverse gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          All calculations run on the server using <code className="rounded bg-slate-100 px-1">src/config/cloud-config.ts</code>.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {!editScenarioId && (
            <button
              type="button"
              disabled={submittingMode !== null}
              onClick={() => handleSubmit("analyze")}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-60"
            >
              {submittingMode === "analyze" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Calculator className="h-4 w-4 text-blue-600" />
              )}
              Analyze (No Save)
            </button>
          )}
          <button
            type="button"
            disabled={submittingMode !== null}
            onClick={() => handleSubmit("save")}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-60"
          >
            {submittingMode === "save" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Database className="h-4 w-4" />
            )}
            {editScenarioId ? "Update Scenario in DB" : "Analyze & Save to DB"}
          </button>
        </div>
      </div>
    </div>
  );
}
