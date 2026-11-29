import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  bulkDeleteApplicants,
  bulkSetApplicantsActive,
  deleteApplicant,
  getApplicant,
  getApplicants,
  setApplicantActive,
  submitForApplicant,
  type ApplicantListQuery,
} from ".";
import { participantKeys } from "@/features/participants/api/hooks";
import { candidateKeys } from "@/features/candidates/api/hooks";

export const applicantKeys = {
  all: ["applicants"] as const,
  list: (query: ApplicantListQuery) => ["applicants", "list", query] as const,
  detail: (id: string) => ["applicants", id] as const,
};

export const useApplicants = (query: ApplicantListQuery = {}) =>
  useQuery({
    queryKey: applicantKeys.list(query),
    queryFn: () => getApplicants(query),
    placeholderData: keepPreviousData,
  });

export const useApplicant = (id: string | undefined) =>
  useQuery({
    queryKey: applicantKeys.detail(id ?? ""),
    queryFn: () => getApplicant(id!),
    enabled: !!id,
  });

// Shared by every mutation below — deactivating/deleting a participant can
// affect any of the three Participants tabs (same underlying User) plus
// their own detail page and the shared counts, not just the Applicants list.
function invalidateParticipants(
  qc: ReturnType<typeof useQueryClient>,
  id?: string,
) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: applicantKeys.all }),
    qc.invalidateQueries({ queryKey: candidateKeys.all }),
    qc.invalidateQueries({ queryKey: participantKeys.counts() }),
    ...(id
      ? [qc.invalidateQueries({ queryKey: participantKeys.detail(id) })]
      : []),
  ]);
}

export function useSetApplicantActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      setApplicantActive(id, active),
    onSuccess: (_data, { id }) => invalidateParticipants(qc, id),
  });
}

export function useDeleteApplicant() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteApplicant(id),
    onSuccess: (_data, id) => invalidateParticipants(qc, id),
  });
}

export function useBulkSetApplicantsActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, active }: { ids: string[]; active: boolean }) =>
      bulkSetApplicantsActive(ids, active),
    onSuccess: () => invalidateParticipants(qc),
  });
}

export function useBulkDeleteApplicants() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => bulkDeleteApplicants(ids),
    onSuccess: () => invalidateParticipants(qc),
  });
}

// Moves someone from Applicants to Contestants, so every list that cares
// about either (plus their shared participant counts/breakdown) needs to
// refetch, not just this one applicant's own cache entries.
export function useSubmitForApplicant(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (options: { skipCompletenessCheck?: boolean } = {}) =>
      submitForApplicant(id, options),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: applicantKeys.all }),
        qc.invalidateQueries({ queryKey: candidateKeys.all }),
        qc.invalidateQueries({ queryKey: participantKeys.detail(id) }),
        qc.invalidateQueries({ queryKey: participantKeys.counts() }),
      ]),
  });
}
