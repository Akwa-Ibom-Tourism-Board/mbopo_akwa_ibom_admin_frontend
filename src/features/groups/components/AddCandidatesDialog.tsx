import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui";
import { Badge, DataTable, type DataTableColumn } from "@/shared/components";
import { useCandidates } from "@/features/candidates/api/hooks";
import type { Candidate } from "@/features/candidates/types";
import { friendlyMessage } from "@/lib/http";
import { useAddGroupCandidates } from "../api/hooks";

const PAGE_SIZE = 20;

const columns: DataTableColumn<Candidate>[] = [
  { id: "name", header: "Candidate", cell: (c) => <strong>{c.name}</strong> },
  { id: "lga", header: "LGA", cell: (c) => c.lga },
  {
    id: "status",
    header: "Status",
    cell: (c) => (c.candidateStatus ? <Badge>{c.candidateStatus}</Badge> : "—"),
  },
];

export function AddCandidatesDialog({
  groupId,
  currentApplicationIds,
  open,
  onClose,
}: {
  groupId: string;
  currentApplicationIds: readonly string[];
  open: boolean;
  onClose: () => void;
}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const addCandidates = useAddGroupCandidates(groupId);

  useEffect(() => {
    if (!open) {
      setPage(1);
      setSearch("");
    }
  }, [open]);

  const { data, isLoading, isFetching } = useCandidates({
    page,
    limit: PAGE_SIZE,
    search: search || undefined,
  });

  const excluded = new Set(currentApplicationIds);
  // A contestant already sitting in some group (this one or another) isn't
  // offered here — a group is a one-time judging-panel assignment, not a
  // per-stage roster, so they can't be picked up by a second one.
  const rows = (data?.contestants ?? []).filter(
    (c) => !excluded.has(c.id) && !c.groupId,
  );
  const totalPages = data?.meta.totalPages ?? 1;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent style={{ maxWidth: 720 }}>
        <DialogHeader>
          <DialogTitle>Add contestants to this group</DialogTitle>
          <DialogDescription>
            Search and tick who belongs in this group, then add them. Anyone
            already in this group — or any other group — is left out of the list
            below.
          </DialogDescription>
        </DialogHeader>

        <DataTable
          columns={columns}
          rows={rows}
          getRowId={(c) => c.id}
          isLoading={isLoading}
          server={{
            page,
            totalPages,
            total: data?.meta.total ?? 0,
            limit: PAGE_SIZE,
            onPageChange: setPage,
            isFetching,
            onSearchChange: (term) => {
              setSearch(term);
              setPage(1);
            },
          }}
          searchPlaceholder="Search by name, email, LGA or phone"
          emptyMessage="No contestants match."
          bulkActions={(selected, clear) => (
            <Button
              size="sm"
              disabled={addCandidates.isPending}
              onClick={() =>
                addCandidates.mutate(
                  selected.map((c) => c.id),
                  {
                    onSuccess: ({ added, blocked }) => {
                      if (added) {
                        toast.success(
                          `${added} contestant${added === 1 ? "" : "s"} added`,
                        );
                      }
                      if (blocked.length) {
                        toast.error(
                          `${blocked.length} already belong to another group: ${blocked
                            .map((b) => `${b.name} (${b.groupName})`)
                            .join(", ")}`,
                        );
                      }
                      clear();
                    },
                    onError: (error) =>
                      toast.error(
                        friendlyMessage(
                          error,
                          "Couldn't add them — try again.",
                        ),
                      ),
                  },
                )
              }
            >
              {addCandidates.isPending
                ? "Adding…"
                : `Add ${selected.length} to group`}
            </Button>
          )}
        />

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
