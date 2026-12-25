"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { runFullEstimate } from "@/lib/cost-engine";
import { SAMPLE_SCENARIO } from "@/lib/traffic-templates";
import type { FullEstimateResult, WorkloadInput } from "@/lib/types";

interface WorkloadContextValue {
  activeEstimate: FullEstimateResult;
  activeScenarioId: string | null;
  isUsingSample: boolean;
  setActiveEstimate: (estimate: FullEstimateResult, scenarioId?: string | null) => void;
  setActiveWorkload: (workload: WorkloadInput, scenarioId?: string | null) => FullEstimateResult;
  resetToSample: () => void;
}

const WorkloadContext = createContext<WorkloadContextValue | null>(null);

export function WorkloadProvider({ children }: { children: ReactNode }) {
  // Initial preview is deterministically computed from the exact PDF sample workload
  // using the real calculation engine (zero hardcoded results).
  const [activeEstimate, setEstimateState] = useState<FullEstimateResult>(() =>
    runFullEstimate(SAMPLE_SCENARIO)
  );
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [isUsingSample, setIsUsingSample] = useState<boolean>(true);

  const setActiveEstimate = useCallback(
    (estimate: FullEstimateResult, scenarioId: string | null = null) => {
      setEstimateState(estimate);
      setActiveScenarioId(scenarioId);
      setIsUsingSample(false);
    },
    []
  );

  const setActiveWorkload = useCallback(
    (workload: WorkloadInput, scenarioId: string | null = null) => {
      const next = runFullEstimate(workload);
      setEstimateState(next);
      setActiveScenarioId(scenarioId);
      setIsUsingSample(false);
      return next;
    },
    []
  );

  const resetToSample = useCallback(() => {
    setEstimateState(runFullEstimate(SAMPLE_SCENARIO));
    setActiveScenarioId(null);
    setIsUsingSample(true);
  }, []);

  return (
    <WorkloadContext.Provider
      value={{
        activeEstimate,
        activeScenarioId,
        isUsingSample,
        setActiveEstimate,
        setActiveWorkload,
        resetToSample,
      }}
    >
      {children}
    </WorkloadContext.Provider>
  );
}

export function useActiveWorkload(): WorkloadContextValue {
  const ctx = useContext(WorkloadContext);
  if (!ctx) {
    throw new Error("useActiveWorkload must be used within a WorkloadProvider");
  }
  return ctx;
}
