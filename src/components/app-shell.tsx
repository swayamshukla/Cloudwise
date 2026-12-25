"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpen,
  Cloud,
  Database,
  GitCompare,
  Info,
  LayoutDashboard,
  Lightbulb,
  Menu,
  PlusCircle,
  X,
} from "lucide-react";
import { CLOUD_CONFIG } from "@/config/cloud-config";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/new-workload", label: "New Workload", icon: PlusCircle },
  { href: "/recommendations", label: "Recommendations", icon: Lightbulb },
  { href: "/cost-comparison", label: "Cost Comparison", icon: BarChart3 },
  { href: "/elasticity-simulator", label: "Elasticity Simulator", icon: Activity },
  { href: "/saved-scenarios", label: "Saved Scenarios", icon: Database },
  { href: "/scenario-comparison", label: "Scenario Comparison", icon: GitCompare },
  { href: "/how-we-decide", label: "How We Decide", icon: BookOpen },
  { href: "/about", label: "About CloudWise", icon: Info },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/saved-scenarios" && pathname.startsWith("/scenario/")) return true;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 focus:outline-none"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <Cloud className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-white">
              {CLOUD_CONFIG.app.name}
            </p>
            <p className="text-[10px] font-medium uppercase tracking-wider text-blue-300">
              Decision Platform
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-white" : "text-slate-400 group-hover:text-blue-300"
                }`}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-4">
        <div className="rounded-lg bg-slate-800/80 p-3 text-xs">
          <p className="font-semibold text-blue-200">{CLOUD_CONFIG.app.tagline}</p>
          <p className="mt-1.5 leading-relaxed text-slate-400">
            ABES Cloud Hackathon 2026 • Problem 2. Simulated INR (₹) rate card.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 transform transition-transform duration-200 ease-out lg:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-slate-600">
              <span className="font-semibold text-slate-900">CloudWise</span>
              <span className="mx-2 hidden text-slate-300 sm:inline">|</span>
              <span className="hidden text-slate-500 sm:inline">{CLOUD_CONFIG.app.tagline}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800 sm:inline-flex">
              Target Util: {CLOUD_CONFIG.systemParameters.targetUtilizationPercent}% • Delay:{" "}
              {CLOUD_CONFIG.systemParameters.scaleUpDelayHours}h
            </span>
            <Link
              href="/new-workload"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>Analyze</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 py-3 text-center text-xs text-slate-500 sm:px-6 lg:px-8">
          <p>{CLOUD_CONFIG.app.pricingDisclaimer}</p>
        </footer>
      </div>
    </div>
  );
}
