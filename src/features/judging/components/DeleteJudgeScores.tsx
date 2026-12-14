import { useState } from "react";
import styled from "styled-components";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, Checkbox } from "@/shared/ui";
import { ConfirmDialog } from "@/shared/components";
import { friendlyMessage } from "@/lib/http";
import type { EntryJudge } from "../api";
import { fmtScore, useCandidateScores } from "../api/adminScores";
import { useDeleteJudgeScores } from "../api/hooks";

const Panel = styled.section`
  margin-bottom: 20px;
  padding: 16px;
  border: 1px solid
    ${({ theme }) => theme.alpha(theme.colors.destructive.DEFAULT, 0.35)};
  border-radius: ${({ theme }) => theme.radii.xl};

  h3 {
    margin: 0 0 4px;
    font-size: 0.9375rem;
  }
  p {
    margin: 0 0 12px;
    font-size: 0.875rem;
    color: ${({ theme }) => theme.colors.muted.foreground};
  }
  > div {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
`;

const Agree = styled.label`
  display: flex;
  gap: 10px;
  align-items: flex-start;
  font-size: 0.875rem;
  cursor: pointer;
`;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

// Admin / Super Admin: take a judge's Auditions scores back out of the totals.
export function DeleteJudgeScores({
  judge,
  candidateId,
  candidateName,
  sheetsForCandidate,
}: {
  judge: EntryJudge;
  candidateId: string;
  candidateName: string;
  sheetsForCandidate: number;
}) {
  const [scope, setScope] = useState<"candidate" | "all" | null>(null);
  const [agreed, setAgreed] = useState(false);
  const remove = useDeleteJudgeScores();

  // What the candidate's total will be once this judge is taken out.
  const auditions = useCandidateScores(candidateId).data?.phases.find(
    (p) => p.phaseId === "auditions",
  );
  const theirs = auditions?.judges.find((j) => j.judgeId === judge.id);
  const share = theirs?.counted ? theirs.stageScore : null;
  const before = auditions?.total ?? null;
  const othersCount = (auditions?.judges ?? []).filter(
    (j) => j.counted && j.stageScore != null && j.judgeId !== judge.id,
  ).length;
  const after =
    before == null || share == null
      ? before
      : othersCount
        ? before - share
        : null;

  const close = () => {
    setScope(null);
    setAgreed(false);
  };

  const confirm = () =>
    remove.mutate(
      {
        judgeId: judge.id,
        ...(scope === "candidate" ? { candidateId } : {}),
      },
      {
        onSuccess: (r) => {
          toast.success(
            `Deleted ${plural(r.sheets, "score sheet")} by ${judge.name}${r.candidates > 1 ? ` across ${r.candidates} candidates` : ""}`,
          );
          close();
        },
        onError: (e) =>
          toast.error(friendlyMessage(e, "Couldn't delete the scores.")),
      },
    );

  return (
    <Panel aria-label="Delete this judge's scores">
      <h3>Delete {judge.name}'s scores</h3>
      <p>
        {plural(sheetsForCandidate, "score sheet")} for {candidateName} ·{" "}
        {plural(judge.sheets, "sheet")} across{" "}
        {plural(judge.candidates, "candidate")} in Auditions. Deleted scores
        come off the totals straight away.
      </p>
      <div>
        <Button
          variant="outline"
          disabled={sheetsForCandidate === 0}
          onClick={() => setScope("candidate")}
        >
          <Trash2 size={16} /> For this candidate
        </Button>
        <Button variant="ghost" onClick={() => setScope("all")}>
          <Trash2 size={16} /> For all candidates
        </Button>
      </div>

      <ConfirmDialog
        open={scope !== null}
        onOpenChange={(open) => !open && !remove.isPending && close()}
        title={
          scope === "all"
            ? `Delete all of ${judge.name}'s scores?`
            : `Delete ${judge.name}'s scores for ${candidateName}?`
        }
        description={
          scope === "all"
            ? `This removes ${plural(judge.sheets, "score sheet")} across ${plural(judge.candidates, "candidate")}, and lowers each of those totals.`
            : share != null
              ? `${candidateName}'s total goes from ${fmtScore(before)} to ${fmtScore(after)}.`
              : "These scores aren't counted in the total yet (draft, or not a counted judge), so it won't change."
        }
        confirmLabel="Delete scores"
        destructive
        confirmDisabled={!agreed}
        loading={remove.isPending}
        onConfirm={confirm}
      >
        <Agree>
          <Checkbox
            checked={agreed}
            onCheckedChange={(v) => setAgreed(v === true)}
          />
          I understand this can't be undone. The removed marks are kept in the
          Event Tracker if they need to be typed in again.
        </Agree>
      </ConfirmDialog>
    </Panel>
  );
}
