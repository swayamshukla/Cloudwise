# CloudWise — Intelligent Cloud Decision & Cost Optimization Platform

## 1. Project Overview

- **Project name:** CloudWise – Intelligent Cloud Decision Platform
- **Student name:** `[YOUR_FULL_NAME]`
- **Roll number:** `[YOUR_ROLL_NUMBER]`
- **Section:** `[YOUR_SECTION]`
- **Problem chosen:** Problem 2 – CloudWise
- **Summary (≤ 15 words):** Rule-based cloud recommender, five-model INR cost comparator, and elasticity simulator with persistent PostgreSQL scenarios.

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

## 3. Technical Architecture

![CloudWise Architecture Diagram](./public/architecture-diagram.png)

*(Source vector: [docs/architecture-diagram.svg](./docs/architecture-diagram.svg))*

| Layer | Technology | Where It Runs | Service Model & Why |
|---|---|---|---|
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS, Recharts, Lucide React | Vercel Hobby Edge/CDN | **PaaS** — Zero server management, automatic HTTPS, Git push deployments, global caching. |
| **Backend** | Next.js Route Handlers (`/api/*`, `/health`), Zod validation, calculation engines | Vercel Serverless Functions | **FaaS / PaaS (Serverless)** — Stateless execution, automatic scale-to-zero and concurrent burst handling. |
| **Database** | Neon PostgreSQL + Prisma ORM (`Scenario` table with JSONB columns) | Neon Free Tier (Cloud Region) | **DBaaS (PaaS)** — Serverless PostgreSQL with SSL, parameterized queries, scale-to-zero after 5 min idle. |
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
  - Use Neon's pooled connection string (`-pooler` endpoint with `?sslmode=require`) for serverless deployments.
  - CloudWise caches the Prisma client instance per warm serverless container (`src/lib/prisma.ts`) and bounds list queries (`take: 100`) and request body sizes (`100 KB`).
- **Honest limitations of free-tier services:**
  Free tiers do not offer guaranteed uptime SLAs, unlimited concurrency, or zero cold-start latency. Both Vercel Hobby and Neon Free pause or throttle if monthly free quotas are exhausted.

---

## 6. Setup and API

### Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local
# Edit .env.local and add your Neon DATABASE_URL, ROLL_NO, and COMMIT_SHA

# 3. Push Prisma schema to Neon PostgreSQL
npx prisma db push

# 4. Run automated tests
npm test

# 5. Start development server
npm run dev
```

### Environment Variable Names (see `.env.example`)

- `DATABASE_URL` — Neon PostgreSQL SSL connection string (required for saving/retrieving scenarios)
- `ROLL_NO` — Student roll number returned by `GET /health`
- `COMMIT_SHA` — Git commit SHA returned by `GET /health` (falls back to `VERCEL_GIT_COMMIT_SHA` on Vercel)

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

- **Live Demo:** `[VERCEL_DEPLOYMENT_URL]`
- **`/health` Endpoint:** `[VERCEL_DEPLOYMENT_URL]/health`
- **GitHub Repository:** `[PUBLIC_GITHUB_REPO_URL]`
- **Demo Video (2–3 min):** `[DEMO_VIDEO_URL]`

---

## 8. Declaration

- **Individual Work Declaration:** I confirm this submission is my individual work for the ABES Engineering College Cloud Computing CIA Assessment (Cloud Hackathon 2026 — Problem Statement 2). I can explain the project structure, central configuration, calculation formulas, elasticity simulation, API routes, and Neon PostgreSQL integration in a viva.
- **AI Tools Used & Purpose:**
  - Google Antigravity AI Assistant: assisted with scaffolding, TypeScript calculation engine implementation, responsive Tailwind UI components, automated Vitest test authoring, SVG/PNG architecture diagram generation, and README documentation.
  - Note: CloudWise's runtime recommendation engine and optional natural-language workload extractor are **100% deterministic rule-based TypeScript code** — no paid or external AI API is called at runtime.

---

## Submission Checklist

- [ ] Roll number filled in README & Vercel `ROLL_NO` env var
- [ ] Full name & Section filled in README
- [ ] Problem chosen: `2 – CloudWise`
- [ ] Frontend URL live on Vercel Hobby (stays live 7 days post-deadline)
- [ ] Backend `/health` URL returns `{ roll_no, problem: 2, commit }`
- [ ] Public GitHub URL pushed with readable commit history
- [ ] Neon PostgreSQL `DATABASE_URL` configured & `npx prisma db push` executed
- [ ] 2–3 minute demo video recorded and linked
- [ ] Architecture diagram (`public/architecture-diagram.png`) included
- [ ] Cloud services per layer documented
- [ ] AI tools used & individual work declaration completed
