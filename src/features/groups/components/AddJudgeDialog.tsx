import { useState } from "react";
import { toast } from "sonner";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";
import { useUsers } from "@/features/users";
import { friendlyMessage } from "@/lib/http";
import { useAddGroupJudge } from "../api/hooks";

export function AddJudgeDialog({
  groupId,
  currentJudgeIds,
  open,
  onClose,
}: {
  groupId: string;
  currentJudgeIds: readonly string[];
  open: boolean;
  onClose: () => void;
}) {
  const { data: users } = useUsers();
  const addJudge = useAddGroupJudge(groupId);
  const [judgeId, setJudgeId] = useState<string>("");

  const available = (users ?? []).filter(
    (u) => u.role === "judge" && !currentJudgeIds.includes(u.id),
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          setJudgeId("");
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a judge to this group</DialogTitle>
          <DialogDescription>
            More than one judge can be added to the same group — their scores
            all count the same way.
          </DialogDescription>
        </DialogHeader>

        {available.length === 0 ? (
          <p style={{ margin: 0, fontSize: "0.875rem" }}>
            Every Judge account is already in this group.
          </p>
        ) : (
          <Select value={judgeId} onValueChange={setJudgeId}>
            <SelectTrigger aria-label="Judge">
              <SelectValue placeholder="Choose a judge" />
            </SelectTrigger>
            <SelectContent>
              {available.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.firstName} {u.lastName} ({u.email})
                  {!u.active ? " — inactive" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={addJudge.isPending}
          >
            Close
          </Button>
          <Button
            disabled={!judgeId || addJudge.isPending}
            onClick={() =>
              addJudge.mutate(judgeId, {
                onSuccess: () => {
                  toast.success("Judge added");
                  setJudgeId("");
                },
                onError: (error) =>
                  toast.error(
                    friendlyMessage(
                      error,
                      "Couldn't add this judge — try again.",
                    ),
                  ),
              })
            }
          >
            {addJudge.isPending ? "Adding…" : "Add judge"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
