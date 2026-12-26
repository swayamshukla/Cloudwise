"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Database,
  ExternalLink,
  GitCompare,
  PlusCircle,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { useToast } from "@/components/toast-provider";
import {
  Badge,
  Card,
  DbStatusBanner,
  EmptyState,
  LoadingSpinner,
  PageHeader,
} from "@/components/ui";
import { formatDateTime, formatINR } from "@/lib/format";
import type { SavedScenarioDTO } from "@/lib/types";

export default function SavedScenariosPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [scenarios, setScenarios] = useState<SavedScenarioDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadScenarios = useCallback(async () => {
    setLoading(true);
    setDbError(null);
    try {
      const res = await fetch("/api/scenarios", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setDbError(json.error ?? "Failed to fetch scenarios from Neon PostgreSQL.");
        setScenarios([]);
        return;
      }
      setScenarios(json.scenarios ?? []);
    } catch {
      setDbError("Network error while fetching saved scenarios.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function fetchInitialScenarios() {
      try {
        const res = await fetch("/api/scenarios", {
          cache: "no-store",
          signal: controller.signal,
        });
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok || !json.success) {
          setDbError(json.error ?? "Failed to fetch scenarios from Neon PostgreSQL.");
          setScenarios([]);
          return;
        }
        setDbError(null);
        setScenarios(json.scenarios ?? []);
      } catch (err) {
        if (cancelled || (err instanceof Error && err.name === "AbortError")) {
          return;
        }
        setDbError("Network error while fetching saved scenarios.");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetchInitialScenarios();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) {
        showToast("info", "Two scenarios max", "Deselect one before picking another to compare.");
        return prev;
      }
      return [...prev, id];
    });
  }

  async function handleDelete(sc: SavedScenarioDTO) {
    const confirmed = window.confirm(
      `Delete "${sc.scenarioName}" permanently from Neon PostgreSQL?`
    );
    if (!confirmed) return;

    setDeletingId(sc.id);
    try {
      const res = await fetch(`/api/scenarios/${sc.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast("error", "Delete failed", json.error ?? "Could not delete scenario.");
        return;
      }
      setScenarios((prev) => prev.filter((item) => item.id !== sc.id));
      setSelectedIds((prev) => prev.filter((x) => x !== sc.id));
      showToast("success", "Scenario deleted", `"${sc.scenarioName}" was removed.`);
    } catch {
      showToast("error", "Network error", "Could not delete scenario.");
    } finally {
      setDeletingId(null);
    }
  }

  const filtered = scenarios.filter((sc) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      sc.scenarioName.toLowerCase().includes(q) ||
      sc.businessName.toLowerCase().includes(q) ||
      sc.recommendedServiceModel.toLowerCase().includes(q) ||
      sc.recommendedDeploymentModel.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Saved Scenarios"
        badge={`${scenarios.length} stored`}
        description="Persistent cloud workload scenarios stored in Neon PostgreSQL with shareable /scenario/{id} URLs."
        actions={
          <>
            <button
              type="button"
              onClick={loadScenarios}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <Link
              href="/new-workload"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              <PlusCircle className="h-4 w-4" />
              New Scenario
            </Link>
          </>
        }
      />

      {dbError && <DbStatusBanner message={dbError} />}

      {/* Search & Compare Bar */}
      <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search scenarios by name or model..."
            aria-label="Search saved scenarios"
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <button
          type="button"
          disabled={selectedIds.length !== 2}
          onClick={() =>
            router.push(`/scenario-comparison?a=${selectedIds[0]}&b=${selectedIds[1]}`)
          }
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <GitCompare className="h-4 w-4" />
          Compare Selected ({selectedIds.length}/2)
        </button>
      </Card>

      {loading ? (
        <Card>
          <LoadingSpinner label="Retrieving scenarios from Neon PostgreSQL..." />
        </Card>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title={
            dbError
              ? "Database connection unavailable"
              : search.trim()
                ? "No matching scenarios"
                : "No saved scenarios yet"
          }
          description={
            dbError
              ? "Configure DATABASE_URL in your environment (see .env.example) and push the Prisma schema to start persisting scenarios."
              : search.trim()
                ? "Try clearing your search filter."
                : "Save your first workload scenario to unlock shareable links and side-by-side comparisons."
          }
          action={
            <Link
              href="/new-workload"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              <PlusCircle className="h-4 w-4" />
              Create Workload
            </Link>
          }
        />
      ) : (
        <Card className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <th className="px-4 py-3 w-10">Pick</th>
                  <th className="px-4 py-3">Scenario</th>
                  <th className="px-4 py-3">Recommended</th>
                  <th className="px-4 py-3 text-right">Users</th>
                  <th className="px-4 py-3 text-right">Peak Traffic</th>
                  <th className="px-4 py-3 text-right">Cheapest / Mo</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((sc) => {
                  const cheapest = sc.costBreakdown?.options?.find((o) => o.isCheapest);
                  const checked = selectedIds.includes(sc.id);
                  return (
                    <tr
                      key={sc.id}
                      className={checked ? "bg-blue-50/50" : "hover:bg-slate-50/70"}
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(sc.id)}
                          aria-label={`Select ${sc.scenarioName} for comparison`}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600"
                        />
                      </td>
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
                        <div className="flex flex-wrap gap-1">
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
                        {cheapest ? (
                          <span>
                            {formatINR(cheapest.totalMonthlyCost, 0)}
                            <span className="block text-[10px] font-normal text-slate-500">
                              {cheapest.name}
                            </span>
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatDateTime(sc.updatedAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/scenario/${sc.id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Open
                          </Link>
                          <button
                            type="button"
                            disabled={deletingId === sc.id}
                            onClick={() => handleDelete(sc)}
                            aria-label={`Delete ${sc.scenarioName}`}
                            className="inline-flex items-center rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
