import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  changeContestantAvatar,
  setRepresentingLga,
  getCandidate,
  getCandidateEvents,
  getCandidates,
  getCandidateStats,
  retryVinVerification,
  setVinReason,
  updateCandidateDetails,
  updateCandidateProfile,
  uploadCandidateDocument,
  type CandidateListQuery,
} from ".";
import type { Candidate, DocumentField } from "../types";
import type { SectionId } from "../schemas";
import type { PublicProfileUpdate } from "../types";

export const candidateKeys = {
  all: ["candidates"] as const,
  list: (query: CandidateListQuery) => ["candidates", "list", query] as const,
  detail: (id: string) => ["candidates", id] as const,
};

export const useCandidates = (query: CandidateListQuery = {}) =>
  useQuery({
    queryKey: candidateKeys.list(query),
    queryFn: () => getCandidates(query),
    placeholderData: keepPreviousData,
  });

export const useCandidateStats = () =>
  useQuery({
    queryKey: [...candidateKeys.all, "stats"],
    queryFn: () => getCandidateStats(),
  });

export const useCandidate = (id: string | undefined) =>
  useQuery({
    queryKey: candidateKeys.detail(id ?? ""),
    queryFn: () => getCandidate(id!),
    enabled: !!id,
    // VIN verification runs in the background after submission (and again
    // on a manual retry) — poll while it's still pending (null) so the
    // outcome shows up without a manual refresh, then stop.
    refetchInterval: (query) => {
      const data = query.state.data as Candidate | null | undefined;
      return data && data.isVinVerified === null ? 3000 : false;
    },
  });

export function useUpdateCandidateProfile(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (update: PublicProfileUpdate) =>
      updateCandidateProfile(id, update),
    onSuccess: () => qc.invalidateQueries({ queryKey: candidateKeys.all }),
  });
}

export function useUpdateCandidateDetails(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      section,
      values,
    }: {
      section: SectionId;
      values: Record<string, unknown>;
    }) => updateCandidateDetails(id, section, values),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: candidateKeys.all }),
        qc.invalidateQueries({ queryKey: ["candidate-events", id] }),
        qc.invalidateQueries({ queryKey: ["activity"] }),
      ]),
  });
}

export function useRetryVinVerification(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => retryVinVerification(id),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: candidateKeys.detail(id) }),
  });
}

export function useSetVinReason(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reason: string | null) => setVinReason(id, reason),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: candidateKeys.detail(id) }),
  });
}

// Admin / Super Admin only — callers gate it with can("candidates.viewActivity").
export const useCandidateEvents = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: ["candidate-events", id],
    queryFn: () => getCandidateEvents(id),
    enabled,
  });

export function useUploadCandidateDocument(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ field, file }: { field: DocumentField; file: File }) =>
      uploadCandidateDocument(id, field, file),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: candidateKeys.all }),
        qc.invalidateQueries({ queryKey: ["candidate-events", id] }),
        qc.invalidateQueries({ queryKey: ["activity"] }),
      ]),
  });
}

// Anything that changes how a contestant looks or is labelled shows up in
// lists, stage pages, groups and their own page — refresh all of them.
function useRefreshContestants() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: candidateKeys.all }),
      qc.invalidateQueries({ queryKey: ["participants"] }),
      qc.invalidateQueries({ queryKey: ["groups"] }),
      qc.invalidateQueries({ queryKey: ["judging"] }),
      qc.invalidateQueries({ queryKey: ["activity"] }),
    ]);
}

export function useChangeContestantAvatar(id: string) {
  const refresh = useRefreshContestants();
  return useMutation({
    mutationFn: ({
      image,
      onProgress,
    }: {
      image: Blob;
      onProgress?: (percent: number) => void;
    }) => changeContestantAvatar(id, image, onProgress),
    onSuccess: refresh,
  });
}

export function useSetRepresentingLga() {
  const refresh = useRefreshContestants();
  return useMutation({ mutationFn: setRepresentingLga, onSuccess: refresh });
}
