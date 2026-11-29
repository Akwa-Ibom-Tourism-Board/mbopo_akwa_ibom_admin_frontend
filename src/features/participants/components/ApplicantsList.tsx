import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import type { ApplicantFilterStatus } from "@/features/applicants/types";
import { useApplicants } from "@/features/applicants/api/hooks";
import { ApplicantTable } from "@/features/applicants/components/ApplicantTable";
import { BulkParticipantActions } from "./BulkParticipantActions";

// A real page size now that DataTable actually paginates server-side (see
// shared/components/DataTable.tsx) — not a "load everything up front" limit.
const PAGE_SIZE = 20;

export function ApplicantsList({ status }: { status?: ApplicantFilterStatus }) {
  // Kept in the URL (not useState) so the exact page/search survive a visit
  // to a participant's detail page and back — a plain remount would
  // otherwise reset both to page 1.
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get("page")) || 1;
  const search = searchParams.get("q") ?? "";

  const setPage = (next: number) =>
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.set("page", String(next));
        return params;
      },
      { replace: true },
    );

  const { data, isLoading, isFetching } = useApplicants({
    page,
    limit: PAGE_SIZE,
    status,
    search: search || undefined,
  });

  const totalPages = data?.meta.totalPages ?? 1;

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, totalPages]);

  return (
    <ApplicantTable
      applicants={data?.applicants}
      isLoading={isLoading}
      server={{
        page,
        totalPages,
        total: data?.meta.total ?? 0,
        limit: PAGE_SIZE,
        onPageChange: setPage,
        isFetching,
        onSearchChange: (term) => {
          // Already debounced by DataTable before this fires.
          setSearchParams(
            (prev) => {
              const params = new URLSearchParams(prev);
              if (term) params.set("q", term);
              else params.delete("q");
              params.set("page", "1"); // a new search must go back to page 1
              return params;
            },
            { replace: true },
          );
        },
      }}
      bulkActions={(selected, clear) => (
        <BulkParticipantActions
          ids={selected.map((a) => a.id)}
          names={selected.map(
            (a) => `${a.firstName ?? ""} ${a.lastName ?? ""}`.trim() || a.email,
          )}
          clear={clear}
        />
      )}
    />
  );
}
