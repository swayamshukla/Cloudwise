# CloudWise — Intelligent Cloud Decision & Cost Optimization Platform

## 1. Project Overview

- **Project name:** CloudWise – Intelligent Cloud Decision Platform
- **Student name:** Swayam Shukla
- **Roll number:** 2500320101215
- **Section:** CSE-34
- **Problem chosen:** Problem 2 – CloudWise
- **Summary (≤ 15 words):** Rule-based cloud recommender, five-model INR cost comparator, and elasticity simulator with persistent PostgreSQL scenarios.
- **Live application:** https://cloudwise-chi.vercel.app
- **Health endpoint:** https://cloudwise-chi.vercel.app/health
- **GitHub repository:** https://github.com/swayamshukla/Cloudwise

### Key Features

- **Dashboard Overview (`/`):** Shows total saved scenarios, last calculated monthly cost, recommended service and deployment models, peak traffic, estimated resource requirement, and recent saved scenarios from Neon PostgreSQL.
- **Workload Input Module (`/new-workload`):** Form with validation for scenario name, business/workload name, users, storage (GB), monthly data transfer out (GB), OS-level control (Yes/No), campus data residency (Yes/No), optional fine-grained flags (ready-to-use software, public cloud burst, shared multi-org), preset 24-hour traffic templates (`College ERP`, `Food Delivery`, `E-commerce`, `Custom Traffic`), editable 24-hour curve, live chart preview, one-click sample scenario, and an optional offline deterministic natural-language field extractor (`/api/parse-workload`).
- **Deterministic Recommendation Engine (`/recommendations` & `/how-we-decide`):** Transparent rule-based engine recommending service model (`IaaS`, `PaaS`, `SaaS`) via rules `S1–S3` and deployment model (`Public Cloud`, `Private Cloud`, `Hybrid Cloud`, `Community Cloud`) via rules `D1–D4`, with full rule trace, explanations, alternatives, trade-offs, and assumptions (no black-box ML).
- **Monthly Cost Comparison Engine (`/cost-comparison`):** Compares `On-Demand IaaS`, `Reserved IaaS`, `PaaS`, `SaaS`, and `On-Premise` across a 30-day period with separate compute/subscription, storage, and egress breakdowns, side-by-side cards, table, stacked bar chart, cheapest/recommended indicators, and explanations.
- **Interactive Elasticity Simulator (`/elasticity-simulator`):** Chronological 24-hour simulation with configurable instance type, target utilization, minimum instances, and scale-up delay; tracks required vs active instances, effective capacity vs traffic demand, SLA breach hours, over-provisioning waste %, dynamic vs fixed-peak savings, and an hour-by-hour event log.
- **Saved Scenarios & Shareable URLs (`/saved-scenarios` & `/scenario/{id}`):** Full CRUD persistence in Neon PostgreSQL with direct-refresh server rendering, invalid/missing ID handling (`400`/`404`), search, edit with server-side recalculation, and deletion confirmation.
- **Side-by-Side Scenario Comparison (`/scenario-comparison`):** Select any two saved scenarios to compare users, storage, egress, peak traffic, recommended models, all five monthly costs, cheapest option, and peak elastic instances with highlighted lower costs.
- **Bonus Features:**
  - **Break-Even Analysis:** Cumulative Cloud vs On-Premise expenditure chart over a 60-month horizon (returns `null` when break-even never occurs).
  - **Mixed Pricing Plan Optimizer:** Evaluates integer combinations of Reserved base instances (40% off) and On-Demand peak burst instances.
  - **PDF Report Export:** Client-side multi-section PDF export (`jsPDF` + `jspdf-autotable`) including a vector Required-vs-Active chart, costs, SLA breaches, savings, bonuses, assumptions, and timestamp.
- **About & Error Views (`/about`, `not-found.tsx`, `error.tsx`):** Documents Units 1–3 concepts, free-tier limits, architecture diagram, REST APIs, and graceful 404/error handling.

### Technology Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS 4, Recharts 3, Lucide React
- **Backend:** Next.js Route Handlers (Serverless Functions), Zod 4 validation, deterministic TypeScript calculation engines
- **Database & ORM:** Neon PostgreSQL (Postgres 18, Free Tier) + Prisma ORM 6 (`Scenario` table with JSONB columns)
- **PDF & Testing:** `jsPDF` + `jspdf-autotable`, Vitest 3, ESLint
- **Hosting & VCS:** Vercel Hobby (Free Tier), GitHub public repository

---

## 2. System Parameters

All system parameters and ABES Cloud rate-card values live in **one single configuration file**:

- **Configuration file path:** `src/config/cloud-config.ts`

### Exact Specification Values

| Parameter | Value |
|---|---|
| Target utilization per instance | `0.70` (70%) |
| Minimum instances every hour | `1` |
| Scale-up delay | `1` hour |
| Simulation duration | `24` hours (`00:00` to `23:00`) |
| Monthly billing period | `30` days |
| Monthly hours | `720` hours |
| Instance sizing formula | `MAX(minimumInstances, CEILING(requestsPerSecond / (instanceCapacity * 0.70)))` |

### Exact Fictional ABES Cloud Rate Card (Simulated INR `₹`)

| Resource | Specification / Capacity | Rate (Simulated INR) |
|---|---|---|
| **IaaS VM Small** | 2 vCPU, 4 GB RAM, 100 req/s | `₹4 / hour` |
| **IaaS VM Medium** | 4 vCPU, 8 GB RAM, 200 req/s | `₹8 / hour` |
| **IaaS VM Large** | 8 vCPU, 16 GB RAM, 400 req/s | `₹16 / hour` |
| **Reserved IaaS** | Any VM size, same capacity, billed 720 hrs/month | `40% discount` |
| **PaaS** | 150 req/s, scales 1 instance at a time | `₹6 / instance / hour` |
| **SaaS** | Unlimited capacity per rate card | `₹150 / user / month` |
| **On-Premise** | Same capacity as IaaS Large (400 req/s), 36-mo amort. | `₹2,40,000` one-time + `₹3,000 / month` upkeep |
| **Storage** | Persistent storage | `₹2 / GB-month` |
| **Data Transfer Out** | Monthly outbound egress | `₹5 / GB` |

---

## 3. Technical Architecture & Workflow

![CloudWise Architecture Diagram](./public/architecture-diagram.png)

*(Source vector: [docs/architecture-diagram.svg](./docs/architecture-diagram.svg))*

**Request Workflow:**
`User Browser` → `Next.js Frontend on Vercel` (HTTPS) → `Next.js Serverless API Routes` → `Zod Validation & Recommendation Engine` → `Cost Calculation Engine` → `Elasticity Simulation Engine` → `Neon PostgreSQL` (SSL pooled connection via Prisma ORM)

| Layer | Technology | Where It Runs | Service Model & Why |
|---|---|---|---|
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS, Recharts, Lucide React | Vercel Hobby Edge/CDN | **PaaS** — Zero server management, automatic HTTPS, Git push deployments, global caching. |
| **Backend** | Next.js Route Handlers (`/api/*`, `/health`), Zod validation, calculation engines | Vercel Serverless Functions | **FaaS / PaaS (Serverless)** — Stateless execution, automatic scale-to-zero and concurrent burst handling. |
| **Database** | Neon PostgreSQL + Prisma ORM (`Scenario` table with JSONB columns) | Neon Free Tier (`aws-ap-southeast-1`) | **DBaaS (PaaS)** — Serverless PostgreSQL with SSL, parameterized queries, scale-to-zero after 5 min idle. |
| **Storage** | Client-generated PDF exports (`jsPDF`) + PostgreSQL row storage (no file bucket required) | Browser + Neon PostgreSQL | **DBaaS / Client-side** — Keeps architecture stateless with zero paid object storage needed. |

**Statelessness Guarantee:** CloudWise never stores scenario data in server memory or on local server disk. Every `/scenario/{id}` refresh queries Neon PostgreSQL directly.

---

## 4. Proof of Zero Cost

| Service | Tier | Free-Tier Limits (PDF Reference, checked 28 Nov 2026) | Cost |
|---|---|---|---|
| **Vercel** | Hobby | ~100 GB bandwidth, 100 GB-hours functions, 100,000 function calls/month; pauses at limit (no billing) | `₹0` |
| **Neon** | Free | 1 GB storage per project, 100 compute-hours/month, scales to zero after 5 min idle | `₹0` |
| **GitHub** | Free (Public Repo) | Unlimited public repository hosting and version history | `₹0` |

> **Zero-Cost Declaration:** No credit card or debit card was entered, and no paid or pay-as-you-go cloud plan was activated for this project. All displayed rupee amounts are simulated ABES Cloud rate-card calculations.

---

## 5. Scaling to 800 Users

- **What happens if 800 students access the app simultaneously?**
  Static pages and JS bundles are served directly from Vercel's CDN edge cache without invoking backend compute. Concurrent API requests (`POST /api/estimate`, `GET /api/scenarios`) spin up multiple parallel stateless serverless function instances.
- **What fails first?**
  1. **Database cold start / connection bursts:** Neon Free scales to zero after 5 minutes idle, so the very first query experiences added wake-up latency, and 800 simultaneous unpooled DB writes/reads can saturate direct PostgreSQL connections.
  2. **Free-tier quotas:** Heavy automated traffic or refreshes can eventually approach Vercel Hobby's 100,000 monthly invocations or Neon's 100 monthly compute-hours.
- **How serverless functions and elasticity help:**
  Stateless calculation endpoints (`POST /api/estimate`, `POST /api/simulate`) do not touch the database at all, so Vercel scales them horizontally without contention. When traffic drops back down, compute scales to zero automatically.
- **Database connection & capacity considerations:**
  - Production uses Neon's pooled connection string (`-pooler` endpoint with `?sslmode=require&channel_binding=require`) for serverless deployments.
  - CloudWise caches the Prisma client instance per warm serverless container (`src/lib/prisma.ts`) and bounds list queries (`take: 100`) and request body sizes (`100 KB`).
- **Honest limitations of free-tier services:**
  Free tiers do not offer guaranteed uptime SLAs, unlimited concurrency, or zero cold-start latency. Both Vercel Hobby and Neon Free pause or throttle if monthly free quotas are exhausted.

---

## 6. Setup, Deployment, Testing & API

### Installation & Local Setup

```bash
# 1. Clone the repository
git clone https://github.com/swayamshukla/Cloudwise.git
cd Cloudwise

# 2. Install dependencies (--legacy-peer-deps avoids the eslint@10 peer warning from eslint-config-next)
npm ci --legacy-peer-deps

# 3. Configure local environment variables
cp .env.example .env.local
# Add your Neon DATABASE_URL (pooled SSL URL), ROLL_NO, and optional COMMIT_SHA

# 4. Generate Prisma client (and push schema to your dev DB branch)
npx prisma generate
npx prisma db push

# 5. Start the development server
npm run dev
```

### Environment Variable Names (see `.env.example`)

Never commit `.env` or `.env.local`, and never place real credentials in source code.

- `DATABASE_URL` — Neon PostgreSQL pooled SSL connection string (required for saving/retrieving scenarios)
- `ROLL_NO` — Student roll number returned by `GET /health`
- `COMMIT_SHA` — Optional Git commit SHA override returned by `GET /health` (automatically falls back to `VERCEL_GIT_COMMIT_SHA` on Vercel)

### Deployment Instructions (Vercel Hobby + Neon Free)

1. **Neon PostgreSQL:** Create a project on the Neon Free plan, apply the additive `Scenario` table schema (`prisma/schema.prisma`) to your `production` branch, and copy the **pooled** SSL connection string. Keep development testing on a separate branch (e.g., `dev`).
2. **Vercel Hobby:** Import `https://github.com/swayamshukla/Cloudwise` with Framework **Next.js**, Root Directory `./`, Node `24.x`, Install Command `npm ci --legacy-peer-deps`, and Build Command `npm run build` (`prisma generate && next build`).
3. **Environment Variables:** Set `DATABASE_URL` (marked sensitive, Production target) and `ROLL_NO` in Vercel Project Settings. Leave `COMMIT_SHA` unset so Vercel injects `VERCEL_GIT_COMMIT_SHA`.
4. **Verify Live:** Confirm `GET /health` returns HTTP `200` with `roll_no`, `problem: 2`, and `commit`, and verify `/api/dashboard` reports `dbConnected: true`.

### Testing & Verification

```bash
npm test             # Run Vitest suite (tests/cloudwise.test.ts)
npx tsc --noEmit     # TypeScript strict type-check
npm run lint         # ESLint check
npm run build        # Prisma generate + Next.js production build
```

**Verified Results:**
- **Automated unit & API tests (`npx vitest run`):** `1` test file passed, **`34/34` tests passed** (covers zero/low/exact-70%/above-70%/peak traffic, 1h scale-up delay, decreasing traffic, invalid inputs, DB error classification, all 5 cost models, Break-Even, Mixed Pricing, deterministic output, `/health`, and `/api/estimate`).
- **Static & production build checks:** `npm run lint` (`0` errors, `0` warnings), `npx tsc --noEmit` (`0` errors), and `npm run build` (Next.js 16.5.3 Turbopack, 18 routes built) all exited with code `0`.
- **Live Production Deployment & 8-Step Smoke Test (`https://cloudwise-chi.vercel.app`):** Vercel production build succeeded (`READY`), `GET /health` returned `200` with the configured roll number, `problem: 2`, and deployed commit SHA, and the end-to-end production smoke test passed all 8 steps (**pre-check empty → create 1 temporary scenario → direct `/scenario/{id}` open → refresh persistence → appears in `/api/scenarios` list → delete temporary scenario → confirm `404` & list removal → confirm `0` rows remaining** via both `/api/dashboard` and read-only SQL `SELECT COUNT(*)`).

### All API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Public health check returning `{ roll_no, problem: 2, commit }` from environment variables |
| `POST` | `/api/estimate` | Validates workload JSON and runs recommendation, 5-option cost, elasticity, mixed pricing & break-even engines |
| `GET` | `/api/scenarios` | Lists all saved scenarios from Neon PostgreSQL |
| `POST` | `/api/scenarios` | Validates, recalculates server-side, and persists a new scenario (`201 Created`) |
| `GET` | `/api/scenarios/{id}` | Retrieves an individual scenario by ID (`400` invalid ID, `404` not found) |
| `PUT` / `PATCH` | `/api/scenarios/{id}` | Updates and recalculates an existing scenario server-side |
| `DELETE` | `/api/scenarios/{id}` | Deletes a scenario from Neon PostgreSQL |
| `GET` | `/api/dashboard` | Returns live aggregate KPI stats from Neon PostgreSQL |
| `POST` | `/api/simulate` | Runs standalone chronological elasticity simulation |
| `POST` | `/api/parse-workload` | Deterministic rule-based plain-English workload field extractor (optional bonus, zero paid APIs) |

### Sample Request — `POST /api/estimate`

```json
{
  "scenarioName": "College ERP",
  "users": 800,
  "storageGB": 100,
  "dataOutGB": 50,
  "osControlRequired": false,
  "campusDataRequired": false,
  "trafficCurve": [20, 15, 10, 10, 15, 20, 30, 50, 80, 100, 150, 200, 180, 160, 150, 120, 100, 90, 80, 70, 60, 50, 40, 30]
}
```

### Sample Response — `POST /api/estimate` (abbreviated)

```json
{
  "success": true,
  "scenarioName": "College ERP",
  "recommendedServiceModel": "PaaS",
  "recommendedDeploymentModel": "Public Cloud",
  "recommendationReasons": [
    "OS-level control is not required and the workload needs a deployable custom application, so PaaS is recommended to eliminate OS patching and simplify elastic scaling.",
    "Data does not need to stay on campus and no consortium restriction applies, so Public Cloud is recommended for elasticity and zero upfront hardware investment."
  ],
  "costBreakdown": {
    "cheapestOptionId": "paas",
    "cheapestOptionName": "PaaS",
    "storageCost": 200,
    "dataTransferCost": 250,
    "options": [
      { "id": "on-demand-iaas", "name": "On-Demand IaaS", "computeCost": 5400, "storageCost": 200, "dataTransferCost": 250, "totalMonthlyCost": 5850 },
      { "id": "reserved-iaas", "name": "Reserved IaaS", "computeCost": 6912, "storageCost": 200, "dataTransferCost": 250, "totalMonthlyCost": 7362 },
      { "id": "paas", "name": "PaaS", "computeCost": 5220, "storageCost": 200, "dataTransferCost": 250, "totalMonthlyCost": 5670 },
      { "id": "saas", "name": "SaaS", "computeCost": 120000, "storageCost": 200, "dataTransferCost": 250, "totalMonthlyCost": 120450 },
      { "id": "on-premise", "name": "On-Premise", "computeCost": 9666.67, "storageCost": 200, "dataTransferCost": 250, "totalMonthlyCost": 10116.67 }
    ]
  },
  "slaBreachHours": [10],
  "currency": "INR"
}
```

### Sample Response — `GET /health`

```json
{
  "roll_no": "VALUE_FROM_ENVIRONMENT",
  "problem": 2,
  "commit": "CURRENT_COMMIT_SHA"
}
```

---

## 7. Important Links

- **Live Demo:** https://cloudwise-chi.vercel.app
- **`/health` Endpoint:** https://cloudwise-chi.vercel.app/health
- **GitHub Repository:** https://github.com/swayamshukla/Cloudwise
- **Demo Video (2–3 min):** `[DEMO_VIDEO_URL]`

---

## 8. Declaration

- **Individual Work Declaration:** I confirm this submission is my individual work for the ABES Engineering College Cloud Computing CIA Assessment (Cloud Hackathon 2026 — Problem Statement 2). I can explain the project structure, central configuration, calculation formulas, elasticity simulation, API routes, and Neon PostgreSQL integration in a viva.
- **AI Tools Used & Purpose:**
  - Google Antigravity AI Assistant: assisted with scaffolding, TypeScript calculation engine implementation, responsive Tailwind UI components, automated Vitest test authoring, SVG/PNG architecture diagram generation, deployment configuration, and README documentation.
  - Note: CloudWise's runtime recommendation engine and optional natural-language workload extractor are **100% deterministic rule-based TypeScript code** — no paid or external AI API is called at runtime.

---

## Deployment & Production Verification Checklist

- [x] Full name, Roll number (`2500320101215`), and Section (`CSE-34`) filled in README
- [x] `ROLL_NO` set in Vercel environment variables (`DATABASE_URL` stored as sensitive secret, `COMMIT_SHA` via `VERCEL_GIT_COMMIT_SHA`)
- [x] Problem chosen: `2 – CloudWise`
- [x] Public GitHub repository pushed with clean commit history (`https://github.com/swayamshukla/Cloudwise`)
- [x] Neon PostgreSQL `production` branch (`br-steep-block-bri5o3br`) schema created and verified (`Scenario` table, primary key, `createdAt` index)
- [x] Local checks passed (`npm run lint`, `npx tsc --noEmit`, `npx vitest run` 34/34, `npm run build`)
- [x] Frontend & serverless API live on Vercel Hobby (`https://cloudwise-chi.vercel.app`)
- [x] Public `GET /health` endpoint verified (`200 OK`, returns `roll_no`, `problem: 2`, `commit`)
- [x] 8-step live production smoke test passed (create → direct open → refresh persistence → list → delete → `404` & `0`-row cleanup confirmed)
- [x] Architecture diagram (`public/architecture-diagram.png`) included
- [x] Cloud services per layer documented
- [x] AI tools used & individual work declaration completed
- [ ] 2–3 minute demo video recorded and linked
