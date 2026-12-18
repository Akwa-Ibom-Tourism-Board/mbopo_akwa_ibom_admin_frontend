import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import styled from "styled-components";
import { Checkbox, Input } from "@/shared/ui";
import { ConfirmDialog } from "@/shared/components";
import { inField } from "@/features/stages/utils/participants";
import { phaseTitle, type PhaseId } from "@/lib/phases";
import { useCan } from "@/lib/rbac";
import {
  useResultsStandings,
  useSubmitResults,
  useSubmitResultsAndClose,
} from "../api/hooks";
import type { LeaderboardEntry } from "../types";
import { formatScore } from "../utils/scoring";

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8125rem;

  th,
  td {
    padding: 8px 10px;
    border-bottom: 1px solid ${({ theme }) => theme.colors.border};
    text-align: left;
    white-space: nowrap;
  }

  th {
    position: sticky;
    top: 0;
    background: ${({ theme }) => theme.colors.card};
    color: ${({ theme }) => theme.colors.muted.foreground};
  }
`;

const Scroll = styled.div`
  max-height: 44vh;
  overflow: auto;
`;

const Note = styled.p<{ $warn?: boolean }>`
  margin: 0 0 10px;
  color: ${({ theme, $warn }) =>
    $warn ? theme.colors.destructive.DEFAULT : theme.colors.muted.foreground};
  font-size: 0.8125rem;
  font-weight: ${({ $warn }) => ($warn ? 600 : 400)};
`;

// Suggested selection the submitting Judge can change freely: the top half
// of the field, or the single leader in the Grand Finale's last round.
// There's no automatic per-LGA/per-district quota — judges decide manually
// who goes through.
function suggest(phase: PhaseId, standings: LeaderboardEntry[]) {
  const picked = new Set<string>();
  const keep =
    phase === "gf-r5" ? 1 : Math.max(1, Math.ceil(standings.length / 2));
  standings.slice(0, keep).forEach((e) => picked.add(e.candidate.id));
  return picked;
}

// Submit results: every judge's scores are added up and ranked, and whoever is
// submitting (any Judge, or the Super Admin) ticks who goes through.
// Submitting locks the scores; with `andClose` (Super Admin only) the stage is
// closed in the same step.
export function SubmitResultsDialog({
  phaseId,
  open,
  onOpenChange,
  andClose = false,
  previous,
}: {
  phaseId: PhaseId;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  andClose?: boolean;
  // The selection made before the stage was reopened, if any.
  previous?: string[] | null;
}) {
  const board = useResultsStandings(phaseId, open);
  const submit = useSubmitResults(phaseId);
  const submitAndClose = useSubmitResultsAndClose(phaseId);
  const finalize = andClose ? submitAndClose : submit;
  const finalRound = phaseId === "gf-r5";
  const auditions = phaseId === "auditions";
  // Whoever decides Auditions as an Admin starts from a blank selection.
  const can = useCan();
  const blank = auditions && can("results.decideAuditions");
  const [search, setSearch] = useState("");

  const standings = useMemo(
    () =>
      (board.data ?? [])
        .filter((e) => inField(e.candidate, phaseId))
        .sort((a, b) => (b.total ?? -1) - (a.total ?? -1)),
    [board.data, phaseId],
  );
  const [passed, setPassed] = useState<Set<string>>(new Set());

  // Set the starting selection once per opening — a background refetch of
  // the standings must not wipe the ticks made so far.
  const started = useRef(false);
  useEffect(() => {
    if (!open) {
      started.current = false;
      setSearch("");
    } else if (!started.current && standings.length) {
      started.current = true;
      const fieldIds = new Set(standings.map((e) => e.candidate.id));
      const kept = (previous ?? []).filter((id) => fieldIds.has(id));
      setPassed(
        kept.length
          ? new Set(kept)
          : blank
            ? new Set()
            : suggest(phaseId, standings),
      );
    }
  }, [open, phaseId, standings, blank, previous]);

  const q = search.trim().toLowerCase();

  // Against the selection made before the stage was reopened.
  const before = new Set(previous ?? []);
  const added = [...passed].filter((id) => !before.has(id)).length;
  const removed = [...before].filter(
    (id) => !passed.has(id) && standings.some((e) => e.candidate.id === id),
  ).length;

  const noCut =
    !finalRound && phaseId.startsWith("gf-") && passed.size >= standings.length;
  const invalid =
    passed.size === 0 || noCut || (finalRound && passed.size !== 1);

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={
        finalRound
          ? `Submit the winner${andClose ? " and close" : ""}`
          : `Submit results — ${phaseTitle(phaseId)}${andClose ? " and close" : ""}`
      }
      description={
        finalRound
          ? `Every judge's scores are added up below. Choose the single winner. Scores lock${andClose ? " and the stage closes" : ", then the stage can be closed"}.`
          : `Every judge's scores are added up below. Tick who goes through; everyone else still competing is eliminated. Scores lock${andClose ? " and the stage closes" : ", then the stage can be closed"}. This can't be undone.`
      }
      confirmLabel={
        andClose
          ? "Submit results & close"
          : finalRound
            ? "Submit winner"
            : "Submit results"
      }
      destructive={!finalRound}
      wide
      confirmDisabled={invalid || board.isLoading}
      loading={finalize.isPending}
      onConfirm={() =>
        finalize.mutate([...passed], {
          onSuccess: (r) => {
            toast.success(
              finalRound
                ? andClose
                  ? "Winner submitted — stage closed"
                  : "Winner submitted"
                : `${andClose ? "Results submitted and stage closed" : "Results submitted"} — ${r.through} through, ${r.eliminated} eliminated`,
            );
            onOpenChange(false);
          },
          onError: (e) => toast.error(e.message),
        })
      }
    >
      {noCut && (
        <Note $warn>A round has to eliminate at least one candidate.</Note>
      )}
      <Note>
        {passed.size} of {standings.length} going through
        {finalRound ? " — exactly one winner" : ""}.
      </Note>
      {before.size > 0 && (
        <Note>
          Your earlier selection is ticked. Changes so far: {added} added,{" "}
          {removed} removed. Anyone who went through before isn't emailed again.
        </Note>
      )}
      {auditions && (
        <>
          <Note>
            Video scoring ends too — only submitted scores count. Those who go
            through are emailed.
          </Note>
          <Input
            aria-label="Search candidates"
            placeholder="Search by name or local government"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ marginBottom: 10 }}
          />
        </>
      )}
      <Scroll>
        <Table>
          <thead>
            <tr>
              <th aria-label="Goes through" />
              <th>#</th>
              <th>Candidate</th>
              <th>LGA</th>
              <th>Total</th>
              <th>Average</th>
              <th>Judges</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((e, i) =>
              q &&
              !`${e.candidate.name} ${e.candidate.lga}`
                .toLowerCase()
                .includes(q) ? null : (
                <tr key={e.candidate.id}>
                  <td>
                    <Checkbox
                      aria-label={`${e.candidate.name} goes through`}
                      checked={passed.has(e.candidate.id)}
                      onCheckedChange={(v) =>
                        setPassed((prev) => {
                          const next = new Set(finalRound ? [] : prev);
                          if (v === true) next.add(e.candidate.id);
                          else next.delete(e.candidate.id);
                          return next;
                        })
                      }
                    />
                  </td>
                  <td>{i + 1}</td>
                  <td>
                    <strong>{e.candidate.name}</strong>
                  </td>
                  <td>{e.candidate.lga}</td>
                  <td>
                    <strong>{formatScore(e.total)}</strong>
                  </td>
                  <td>{formatScore(e.average)}</td>
                  <td>{Object.values(e.perJudge).filter(Boolean).length}</td>
                </tr>
              ),
            )}
          </tbody>
        </Table>
      </Scroll>
    </ConfirmDialog>
  );
}
