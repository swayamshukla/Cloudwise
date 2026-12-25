import Link from "next/link";
import { CheckCircle2, Cloud, Cpu, Database, ShieldCheck } from "lucide-react";
import { CLOUD_CONFIG } from "@/config/cloud-config";
import { Badge, Card, PageHeader } from "@/components/ui";

export default function AboutPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="About CloudWise"
        badge="Zero-Cost Serverless Architecture"
        description={CLOUD_CONFIG.app.fullName}
      />

      <Card className="border-blue-200 bg-gradient-to-br from-slate-900 to-blue-950 text-white">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-600">
            <Cloud className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold">{CLOUD_CONFIG.app.tagline}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-blue-100">
              Built for the {CLOUD_CONFIG.app.event} (Problem Statement 2). CloudWise helps engineering teams pick the right cloud service and deployment model, estimate monthly INR costs across five options, simulate elastic auto-scaling with real scale-up delays, and persist shareable scenarios in a serverless PostgreSQL database.
            </p>
          </div>
        </div>
      </Card>

      {/* Units 1, 2, 3 Concepts */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <Badge variant="blue">Unit 1</Badge>
          <h3 className="mt-2.5 text-sm font-bold text-slate-900">
            Cloud Models & Deployment
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Demonstrates NIST service models (IaaS, PaaS, SaaS) and deployment models (Public, Private, Hybrid, Community) through a transparent deterministic rule engine and On-Premise vs Cloud break-even analysis.
          </p>
        </Card>
        <Card>
          <Badge variant="emerald">Unit 2</Badge>
          <h3 className="mt-2.5 text-sm font-bold text-slate-900">
            Elasticity & Capacity Planning
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Implements chronological auto-scaling with 70% target utilization, minimum instance floors, 1-hour cold-start scale-up delay, SLA breach detection, and over-provisioning waste vs fixed-peak provisioning.
          </p>
        </Card>
        <Card>
          <Badge variant="navy">Unit 3</Badge>
          <h3 className="mt-2.5 text-sm font-bold text-slate-900">
            Cloud Economics & Serverless Stack
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Compares pay-as-you-go On-Demand, 40%-discounted Reserved commitments, Mixed base/burst pricing, PaaS metering, per-user SaaS, and CapEx amortization on a stateless Next.js + Neon PostgreSQL free-tier architecture.
          </p>
        </Card>
      </div>

      {/* Zero-Cost Stack Table */}
      <Card>
        <div className="mb-3 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <h2 className="text-base font-bold text-slate-900">
            Zero-Cost Deployment Stack (No Credit/Debit Card)
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">Vercel Hobby (Free Tier)</h3>
            </div>
            <ul className="mt-2 space-y-1 text-xs text-slate-600">
              <li>• Bandwidth: {CLOUD_CONFIG.freeTierLimits.vercelHobby.bandwidth}</li>
              <li>• Function execution: {CLOUD_CONFIG.freeTierLimits.vercelHobby.functionDuration}</li>
              <li>• Invocations: {CLOUD_CONFIG.freeTierLimits.vercelHobby.functionCalls}</li>
              <li>• Over-limit: {CLOUD_CONFIG.freeTierLimits.vercelHobby.behaviorAtLimit}</li>
            </ul>
          </div>
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-900">Neon PostgreSQL (Free Tier)</h3>
            </div>
            <ul className="mt-2 space-y-1 text-xs text-slate-600">
              <li>• Storage: {CLOUD_CONFIG.freeTierLimits.neonFree.storage}</li>
              <li>• Compute: {CLOUD_CONFIG.freeTierLimits.neonFree.computeHours}</li>
              <li>• Elasticity: {CLOUD_CONFIG.freeTierLimits.neonFree.idleScaleToZero}</li>
              <li>• Parameterized queries via Prisma ORM</li>
            </ul>
          </div>
        </div>
      </Card>

      {/* Architecture Diagram Preview */}
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">System Architecture Diagram</h2>
          <a
            href="/architecture-diagram.png"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-blue-700 hover:underline"
          >
            Open Full Resolution PNG →
          </a>
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/architecture-diagram.png"
            alt="CloudWise serverless architecture diagram showing User, Next.js Frontend on Vercel, Serverless API Routes, Validation/Recommendation/Cost/Elasticity Engines, and Neon PostgreSQL"
            className="mx-auto w-full max-w-4xl rounded-lg"
          />
        </div>
      </Card>

      {/* API Endpoints & Links */}
      <Card>
        <h2 className="mb-3 text-base font-bold text-slate-900">REST API Endpoints</h2>
        <div className="space-y-2 font-mono text-xs">
          {[
            { method: "GET", path: "/health", desc: "Returns roll_no, problem (2), and commit SHA from environment variables" },
            { method: "POST", path: "/api/estimate", desc: "Validates JSON and returns full recommendation, 5-option costs, elasticity, mixed plan & break-even" },
            { method: "GET", path: "/api/scenarios", desc: "Lists all saved scenarios from Neon PostgreSQL" },
            { method: "POST", path: "/api/scenarios", desc: "Validates, calculates server-side, and persists a new scenario" },
            { method: "GET / PUT / DELETE", path: "/api/scenarios/{id}", desc: "Retrieve, update, or delete an individual scenario" },
            { method: "POST", path: "/api/simulate", desc: "Runs chronological elasticity simulation with custom parameters" },
            { method: "POST", path: "/api/parse-workload", desc: "Offline rule-based natural-language workload extractor" },
          ].map((ep) => (
            <div key={ep.path + ep.method} className="flex flex-wrap items-baseline gap-2 rounded-lg bg-slate-50 px-3 py-2">
              <Badge variant="navy">{ep.method}</Badge>
              <span className="font-bold text-blue-800">{ep.path}</span>
              <span className="font-sans text-slate-600">— {ep.desc}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-3 text-xs">
          <Link href="/health" className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline">
            <CheckCircle2 className="h-3.5 w-3.5" /> Test GET /health
          </Link>
          <Link href="/how-we-decide" className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline">
            View Decision Rules
          </Link>
        </div>
      </Card>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
        <strong>Pricing Disclaimer:</strong> {CLOUD_CONFIG.app.pricingDisclaimer}
      </div>
    </div>
  );
}
