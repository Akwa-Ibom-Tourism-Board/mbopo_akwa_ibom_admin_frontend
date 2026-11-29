import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useCan } from "@/lib/rbac";
import type { PhaseId } from "@/lib/phases";
import { useCandidates } from "@/features/candidates/api/hooks";
import { CandidateTable, ALL } from "./CandidateTable";
import { MediaCandidateTable } from "./MediaCandidateTable";
import { BulkParticipantActions } from "@/features/participants/components/BulkParticipantActions";
import type { CandidateStatus } from "../types";

// A real page size now that DataTable actually paginates server-side (see
// shared/components/DataTable.tsx) — not a "load everything up front" limit.
const PAGE_SIZE = 20;

export function ContestantsList() {
  const can = useCan();
  // Kept in the URL (not useState) so the exact page/search/filters survive
  // a visit to a contestant's detail page and back — a plain remount would
  // otherwise reset everything to page 1 with no filters.
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get("page")) || 1;
  const search = searchParams.get("q") ?? "";
  const phase = (searchParams.get("phase") as PhaseId | null) ?? ALL;
  const status = (searchParams.get("status") as CandidateStatus | null) ?? ALL;
  const district = searchParams.get("district") ?? ALL;
  const lga = searchParams.get("lga") ?? ALL;

  const update = (
    patch: Record<string, string | typeof ALL>,
    resetPage = false,
  ) =>
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(patch)) {
          if (!value || value === ALL) params.delete(key);
          else params.set(key, value);
        }
        if (resetPage) params.set("page", "1");
        return params;
      },
      { replace: true },
    );

  const setPage = (next: number) => update({ page: String(next) });

  const { data, isLoading, isFetching } = useCandidates({
    page,
    limit: PAGE_SIZE,
    search: search || undefined,
    phase: phase === ALL ? undefined : phase,
    candidateStatus: status === ALL ? undefined : status,
    district: district === ALL ? undefined : district,
    lga: lga === ALL ? undefined : lga,
  });

  const totalPages = data?.meta.totalPages ?? 1;

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, totalPages]);

  const server = {
    page,
    totalPages,
    total: data?.meta.total ?? 0,
    limit: PAGE_SIZE,
    onPageChange: setPage,
    isFetching,
    onSearchChange: (term: string) => update({ q: term }, true),
  };

  if (!can("candidates.viewDetails")) {
    return (
      <MediaCandidateTable
        candidates={data?.contestants}
        isLoading={isLoading}
        server={server}
      />
    );
  }

  return (
    <CandidateTable
      candidates={data?.contestants}
      isLoading={isLoading}
      server={server}
      phase={phase}
      onPhaseChange={(v) => update({ phase: v }, true)}
      status={status}
      onStatusChange={(v) => update({ status: v }, true)}
      district={district}
      onDistrictChange={(v) =>
        // Mutually exclusive on the backend (LGA wins if both are set) —
        // clear the other so the two dropdowns never silently disagree.
        update({ district: v, lga: ALL }, true)
      }
      lga={lga}
      onLgaChange={(v) => update({ lga: v, district: ALL }, true)}
      bulkActions={(selected, clear) => (
        <BulkParticipantActions
          ids={selected.map((c) => c.applicantId)}
          names={selected.map((c) => c.name)}
          clear={clear}
        />
      )}
    />
  );
}
