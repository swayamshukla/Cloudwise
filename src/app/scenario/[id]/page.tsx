import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { ScenarioDetailClient } from "@/components/scenario-detail-client";
import { Card, DbStatusBanner } from "@/components/ui";
import { runFullEstimate } from "@/lib/cost-engine";
import { getScenarioByIdFromDb } from "@/lib/scenarios-service";
import type { TrafficTemplateId } from "@/lib/types";
import { scenarioIdSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function ScenarioDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const idCheck = scenarioIdSchema.safeParse(id);
  if (!idCheck.success) {
    return (
      <div className="mx-auto max-w-xl py-12">
        <Card className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">Invalid Scenario ID</h1>
          <p className="mt-2 text-sm text-slate-600">
            The identifier <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">{id}</code> is not a valid CloudWise scenario ID.
          </p>
          <Link
            href="/saved-scenarios"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Return to Saved Scenarios
          </Link>
        </Card>
      </div>
    );
  }

  const res = await getScenarioByIdFromDb(idCheck.data);
  if (!res.ok) {
    if (res.status === 503) {
      return (
        <div className="mx-auto max-w-2xl space-y-4 py-10">
          <DbStatusBanner message={res.message} />
          <Link
            href="/saved-scenarios"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Saved Scenarios
          </Link>
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-xl py-12">
        <Card className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">Scenario Not Found</h1>
          <p className="mt-2 text-sm text-slate-600">
            This scenario may have been deleted or the URL may be incorrect.
          </p>
          <Link
            href="/saved-scenarios"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Browse Saved Scenarios
          </Link>
        </Card>
      </div>
    );
  }

  const sc = res.scenario;
  // Re-run deterministic engine on the persisted DB inputs to guarantee full chart & bonus data
  const estimate = runFullEstimate({
    scenarioName: sc.scenarioName,
    businessName: sc.businessName,
    users: sc.users,
    storageGB: sc.storageGB,
    dataOutGB: sc.dataOutGB,
    osControlRequired: sc.osControlRequired,
    campusDataRequired: sc.campusDataRequired,
    readyToUseSoftware: sc.readyToUseSoftware,
    needsPublicBurst: sc.needsPublicBurst,
    isSharedMultiOrg: sc.isSharedMultiOrg,
    trafficTemplate: (sc.trafficTemplate as TrafficTemplateId) || "custom",
    trafficCurve: sc.trafficCurve,
  });

  return <ScenarioDetailClient scenario={sc} estimate={estimate} />;
}
