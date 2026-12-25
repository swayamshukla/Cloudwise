import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/toast-provider";
import { WorkloadProvider } from "@/components/workload-context";
import { AppShell } from "@/components/app-shell";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CloudWise — Intelligent Cloud Decision & Cost Optimization Platform",
  description:
    "Choose Smarter. Scale Faster. Spend Better. Rule-based cloud architecture recommendations, 5-model cost comparison, and elasticity simulation using the ABES Cloud Hackathon 2026 rate card.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-slate-50 text-slate-900">
        <ToastProvider>
          <WorkloadProvider>
            <AppShell>{children}</AppShell>
          </WorkloadProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
