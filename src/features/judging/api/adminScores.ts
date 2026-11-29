import { useQuery } from "@tanstack/react-query";
import { request } from "@/lib/http";
import type { PhaseId } from "@/lib/phases";

// Read-only score views for Admin/Super Admin (capability "scores.view").
// Mirrors backend admin/helpers/admin-scores.helpers.ts.

export interface ScoreSummary {
  total: number | null;
  average: number | null;
  judgesScored: number;
}

export interface PhaseBreakdown {
  phaseId: PhaseId;
  title: string;
  phaseStatus: "pending" | "open" | "closed";
  outcome: string | null;
  rounds: { id: string; code: string; name: string; criteria: string[] }[];
  judges: {
    judgeId: string;
    judgeName: string;
    counted: boolean;
    stageScore: number | null;
    rounds: Record<
      string,
      { values: Record<string, number>; score: number | null } | null
    >;
  }[];
  total: number | null;
  average: number | null;
}

export interface CandidateScores {
  applicationId: string;
  currentPhase: PhaseId | null;
  candidateStatus: string | null;
  eliminatedAtPhase: PhaseId | null;
  disqualifiedAtPhase: PhaseId | null;
  disqualificationReason: string | null;
  phases: PhaseBreakdown[];
}

export const usePhaseScores = (phase: PhaseId, enabled: boolean) =>
  useQuery({
    queryKey: ["judging", "admin-scores", "phase", phase],
    queryFn: () =>
      request<Record<string, ScoreSummary>>(
        `/admin/judging/scores/phase/${phase}`,
      ),
    enabled,
  });

export const useCandidateScores = (applicationId: string | null | undefined) =>
  useQuery({
    queryKey: ["judging", "admin-scores", "candidate", applicationId],
    queryFn: () =>
      request<CandidateScores>(
        `/admin/judging/scores/candidate/${applicationId}`,
      ),
    enabled: !!applicationId,
  });

export const fmtScore = (n: number | null | undefined, digits = 2) =>
  n == null ? "—" : n.toFixed(digits);
