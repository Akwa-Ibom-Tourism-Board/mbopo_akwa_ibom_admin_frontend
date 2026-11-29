import { useState } from "react";
import { Ban, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/ui";
import { ConfirmDialog } from "@/shared/components";
import { useCan } from "@/lib/rbac";
import { friendlyMessage } from "@/lib/http";
import {
  useBulkDeleteApplicants,
  useBulkSetApplicantsActive,
} from "@/features/applicants/api/hooks";

// Shared by every Participants list tab (Candidates/Applicants/Contestants
// all select from the same underlying User rows, just through different
// row shapes) — the caller resolves `ids`/`names` from its own selection.
export function BulkParticipantActions({
  ids,
  names,
  clear,
}: {
  ids: string[];
  names: string[];
  clear: () => void;
}) {
  const can = useCan();
  const bulkSetActive = useBulkSetApplicantsActive();
  const bulkDelete = useBulkDeleteApplicants();
  const [confirmingDeactivate, setConfirmingDeactivate] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const canDeactivate = can("applicants.manage");
  const canDelete = can("applicants.delete");
  if (!canDeactivate && !canDelete) return null;

  return (
    <>
      {canDeactivate && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => setConfirmingDeactivate(true)}
        >
          <Ban size={14} /> Deactivate
        </Button>
      )}
      {canDelete && (
        <Button
          size="sm"
          variant="destructive"
          onClick={() => setConfirmingDelete(true)}
        >
          <Trash2 size={14} /> Delete
        </Button>
      )}

      <ConfirmDialog
        open={confirmingDeactivate}
        onOpenChange={setConfirmingDeactivate}
        title={`Deactivate ${ids.length} account${ids.length === 1 ? "" : "s"}?`}
        description="They will no longer be able to log in. Their applications and data are kept as-is, and this can be undone at any time."
        destructive
        confirmLabel="Deactivate"
        loading={bulkSetActive.isPending}
        onConfirm={() =>
          bulkSetActive.mutate(
            { ids, active: false },
            {
              onSuccess: ({ updated }) => {
                toast.success(
                  `${updated} account${updated === 1 ? "" : "s"} deactivated`,
                );
                setConfirmingDeactivate(false);
                clear();
              },
              onError: (error) =>
                toast.error(
                  friendlyMessage(
                    error,
                    "Couldn't deactivate them — try again.",
                  ),
                ),
            },
          )
        }
      />

      <ConfirmDialog
        open={confirmingDelete}
        onOpenChange={setConfirmingDelete}
        title={`Delete ${ids.length} participant${ids.length === 1 ? "" : "s"}?`}
        description={`${names.join(", ")} will be permanently deleted, along with their applications and documents. This can't be undone. Anyone with judging scores on record is skipped — deactivate them instead.`}
        destructive
        confirmLabel="Delete"
        loading={bulkDelete.isPending}
        onConfirm={() =>
          bulkDelete.mutate(ids, {
            onSuccess: ({ deleted, blocked }) => {
              if (deleted) {
                toast.success(
                  `${deleted} participant${deleted === 1 ? "" : "s"} deleted`,
                );
              }
              if (blocked.length) {
                toast.error(
                  `${blocked.length} couldn't be deleted (judging scores on record): ${blocked
                    .map((b) => b.name)
                    .join(", ")}. Deactivate them instead.`,
                );
              }
              setConfirmingDelete(false);
              clear();
            },
            onError: (error) =>
              toast.error(
                friendlyMessage(error, "Couldn't delete them — try again."),
              ),
          })
        }
      />
    </>
  );
}
