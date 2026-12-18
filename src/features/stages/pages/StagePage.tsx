import { useMemo, useState } from "react";
import styled from "styled-components";
import { FileStack, SearchX, Users } from "lucide-react";
import { CompileProfilesDialog } from "@/features/compilation/CompileProfilesDialog";
import { EmptyState } from "@/shared/components";
import { Button, LoadingState } from "@/shared/ui";
import { useCandidates } from "@/features/candidates/api/hooks";
import { JudgeStageTable, ResultsPanel } from "@/features/judging";
import {
  STAGES,
  VIDEO_ROUND_ID,
  roundsOf,
} from "@/features/judging/data/mock-stages";
import { useCan } from "@/lib/rbac";
import {
  getPhaseDef,
  isPhaseId,
  phaseIndex,
  phaseTitle,
  prevPhaseId,
  type PhaseId,
} from "@/lib/phases";
import { fmtScore, usePhaseScores } from "@/features/judging/api/adminScores";
import { Link, useParams } from "react-router-dom";
import { usePhaseStates } from "../api/hooks";
import { StageCandidateTable } from "../components/StageCandidateTable";
import { StageHeader } from "../components/StageHeader";
import { inField, participantsOf } from "../utils/participants";

const Rounds = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: -8px 0 20px;
  padding: 0;
  list-style: none;

  li {
    padding: 4px 12px;
    border-radius: ${({ theme }) => theme.radii.full};
    background: ${({ theme }) => theme.colors.muted.DEFAULT};
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.75rem;
    font-weight: 600;
  }
`;

// One page per stage of elimination. Every role that can see candidates sees
// the list (or an empty state); judges also get their scoring tools, and
// Admin / Super Admin get the Open button. No scores appear for non-judges.
export function StagePage() {
  const { phaseId } = useParams();
  const can = useCan();
  const states = usePhaseStates();
  // participantsOf needs the full contestant roster (it looks at the phase
  // before and after this one too, to show "advanced"/"incoming") — bounded
  // by total contestants, not the unbounded applicant pool, so one large
  // fetch here is fine; this isn't the kind of list the backend pagination
  // work is about.
  // Judges see every submitted candidate in Auditions; later stages stay
  // limited to their own group.
  const judge = can("judging.access");
  const candidates = useCandidates({
    limit: 500,
    ...(judge ? { scope: "all" as const } : {}),
  });
  const all = candidates.data?.contestants;
  const contestants = useMemo(
    () =>
      judge && phaseId !== "auditions" ? all?.filter((c) => c.inMyGroup) : all,
    [judge, phaseId, all],
  );

  const [compiling, setCompiling] = useState(false);
  const valid = isPhaseId(phaseId);
  const scores = usePhaseScores(
    phaseId as PhaseId,
    valid && can("scores.view"),
  );
  // Candidates at least one judge has submitted scores for.
  const scoredIds = useMemo(
    () =>
      new Set(
        Object.entries(scores.data ?? {})
          .filter(([, s]) => s.total != null)
          .map(([id]) => id),
      ),
    [scores.data],
  );
  const rows = useMemo(
    () => (valid && contestants ? participantsOf(phaseId, contestants) : []),
    [valid, phaseId, contestants],
  );

  if (!valid) {
    return (
      <EmptyState
        icon={<SearchX size={26} />}
        title="Stage not found"
        message="We couldn't find that stage."
      />
    );
  }
  const state = states.data?.find((s) => s.phaseId === phaseId);
  if (!state || candidates.isLoading) return <LoadingState />;

  const def = getPhaseDef(phaseId);
  const stageConfig = STAGES.find((s) => s.id === def.stage)!;
  const prev = prevPhaseId(phaseId);
  const prevClosed =
    !prev || states.data?.find((s) => s.phaseId === prev)?.status === "closed";
  const after = (states.data ?? []).filter(
    (s) => phaseIndex(s.phaseId) > phaseIndex(phaseId),
  );
  const laterClosed = after.some((s) => s.status === "closed");
  // Stages after this one that have been opened: reopening this one sends
  // them back to "not opened yet".
  const wipes = after
    .filter((s) => s.status !== "pending")
    .map((s) => s.phaseId);
  const incoming = rows.filter((r) => r.outcome === "incoming").length;
  const rounds = roundsOf(phaseId);
  const canEnter =
    can("scores.enter") &&
    phaseId === "auditions" &&
    state.status === "open" &&
    !state.resultsSubmittedAt;

  const canCompile =
    !judge && can("candidates.editDetails") && can("scores.view");

  const emptyMessage =
    state.status === "pending"
      ? prev && !prevClosed
        ? `No candidates yet — they arrive once ${phaseTitle(prev)} is closed and this stage is opened.`
        : "No candidates were finalized through the previous stage."
      : state.status === "open"
        ? "No candidates are competing in this stage."
        : "No candidates took part in this stage.";

  return (
    <>
      <StageHeader
        phaseId={phaseId}
        state={state}
        summary={stageConfig.summary}
        incoming={incoming}
        prevClosed={prevClosed}
        laterClosed={laterClosed}
        wipes={wipes}
      />
      <Rounds aria-label="What is judged">
        {rounds.map((r) => (
          <li key={r.id}>
            {r.code} · {r.name.replace(/^Round \d — /, "")}
            {judge && r.id === VIDEO_ROUND_ID ? " (scored under My Group)" : ""}
          </li>
        ))}
      </Rounds>
      {(can("judging.access") || can("stages.close")) &&
        state.status === "open" &&
        rows.length > 0 && <ResultsPanel phaseId={phaseId} state={state} />}
      {(canEnter || canCompile) && rows.length > 0 && (
        <p
          style={{
            margin: "0 0 16px",
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          {canEnter && (
            <Button asChild>
              <Link to="/scores/enter">Enter judges' scores</Link>
            </Button>
          )}
          {canCompile && (
            <Button variant="outline" onClick={() => setCompiling(true)}>
              <FileStack size={16} /> Compile profiles
            </Button>
          )}
        </p>
      )}
      {canCompile && (
        <CompileProfilesDialog
          open={compiling}
          onOpenChange={setCompiling}
          rows={rows}
          scores={scores.data}
          stageTitle={phaseTitle(phaseId)}
        />
      )}
      {rows.length === 0 ? (
        <EmptyState icon={<Users size={26} />} message={emptyMessage} />
      ) : can("judging.access") ? (
        <JudgeStageTable phaseId={phaseId} state={state} rows={rows} />
      ) : can("scores.view") ? (
        <StageCandidateTable
          rows={rows}
          phaseId={phaseId}
          scoredIds={scoredIds}
          scoredLabels={{ yes: "Scored by a judge", no: "Not scored yet" }}
          detailTab="scores"
          rowActions={
            canEnter
              ? (r) =>
                  inField(r.candidate, phaseId) ? (
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/scores/enter?candidate=${r.candidate.id}`}>
                        Enter scores
                      </Link>
                    </Button>
                  ) : null
              : undefined
          }
          extraColumns={[
            {
              id: "total",
              header: "Total score",
              sortValue: (r) => scores.data?.[r.candidate.id]?.total ?? -1,
              cell: (r) => (
                <strong>
                  {fmtScore(scores.data?.[r.candidate.id]?.total)}
                </strong>
              ),
            },
            {
              id: "average",
              header: "Average",
              sortValue: (r) => scores.data?.[r.candidate.id]?.average ?? -1,
              cell: (r) => {
                const s = scores.data?.[r.candidate.id];
                return s?.average == null
                  ? "—"
                  : `${fmtScore(s.average)} (${s.judgesScored} judge${s.judgesScored === 1 ? "" : "s"})`;
              },
            },
          ]}
        />
      ) : (
        <StageCandidateTable rows={rows} phaseId={phaseId} />
      )}
    </>
  );
}
