import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import styled from "styled-components";
import { ChevronLeft, ChevronRight, Info, Lock } from "lucide-react";
import {
  Button,
  Combobox,
  Label,
  LoadingState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";
import { Badge, PageHeader } from "@/shared/components";
import { useCandidates } from "@/features/candidates/api/hooks";
import { PitchPlayer } from "@/features/candidates/components/MediaPlayers";
import type { Candidate } from "@/features/candidates/types";
import { usePhaseStates } from "@/features/stages/api/hooks";
import { inField } from "@/features/stages/utils/participants";
import { media } from "@/theme";
import { enterScore } from "../api";
import { useScoreEntry } from "../api/hooks";
import { CriteriaRubric } from "../components/CriteriaRubric";
import { DeleteJudgeScores } from "../components/DeleteJudgeScores";
import { ScoreForm } from "../components/ScoreForm";
import { VIDEO_ROUND_ID, roundsOf } from "../data/mock-stages";

const Card = styled.div`
  margin-bottom: 20px;
  padding: 16px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.card};

  ${media.md} {
    padding: 20px;
  }
`;

const Pickers = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;

  ${media.lg} {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
  }
`;

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
`;

const Stepper = styled.div`
  display: flex;
  gap: 8px;
  align-items: center;

  > :nth-child(2) {
    flex: 1;
    min-width: 0;
  }
`;

const Head = styled.div`
  display: flex;
  gap: 14px;
  align-items: center;
  margin-bottom: 16px;

  img {
    width: 72px;
    height: 72px;
    border-radius: ${({ theme }) => theme.radii.lg};
    object-fit: cover;
  }

  h2 {
    margin: 0 0 4px;
    font-family: ${({ theme }) => theme.fonts.display};
    font-size: 1.25rem;
  }

  p {
    margin: 0;
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.875rem;
  }
`;

const RoundTabs = styled.div`
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  padding-bottom: 4px;
  overflow-x: auto;
`;

const RoundTab = styled.button<{ $active: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  flex-shrink: 0;
  padding: 12px 16px;
  border: 1.5px solid
    ${({ theme, $active }) => ($active ? theme.colors.primary.DEFAULT : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme, $active }) =>
    $active
      ? theme.alpha(theme.colors.primary.DEFAULT, 0.08)
      : theme.colors.card};
  color: ${({ theme }) => theme.colors.foreground};
  font-size: 0.875rem;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
`;

const Note = styled.p`
  display: flex;
  gap: 8px;
  margin: 0 0 16px;
  font-size: 0.875rem;
  font-weight: 600;

  svg {
    flex-shrink: 0;
  }
`;

const labelOf = (c: Candidate) =>
  `${c.name} — ${c.referenceCode ?? c.lga ?? c.id.slice(0, 6)}`;

// Admin / Super Admin type in the score sheets judges sent them. Pick the
// judge once, then step through candidates.
export function ScoreEntryPage() {
  const [params, setParams] = useSearchParams();
  const judgeId = params.get("judge") ?? "";
  const candidates = useCandidates({ limit: 500 });
  const state = usePhaseStates().data?.find((s) => s.phaseId === "auditions");

  const field = useMemo(
    () =>
      (candidates.data?.contestants ?? [])
        .filter((c) => inField(c, "auditions"))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [candidates.data],
  );
  const index = Math.max(
    0,
    field.findIndex((c) => c.id === params.get("candidate")),
  );
  const candidate = field[index];
  const entry = useScoreEntry(candidate?.id ?? "");
  const judge = entry.data?.judges.find((j) => j.id === judgeId);

  const rounds = roundsOf("auditions");
  const [roundId, setRoundId] = useState(rounds[0]!.id);
  const round = rounds.find((r) => r.id === roundId) ?? rounds[0]!;
  const mine = (entry.data?.scores ?? []).filter((s) => s.judgeId === judgeId);
  const existing = mine.find((s) => s.roundId === round.id);

  const set = (key: string, value: string) =>
    setParams(
      (p) => {
        p.set(key, value);
        return p;
      },
      { replace: true },
    );

  if (candidates.isLoading || !state) return <LoadingState />;

  const locked = state.status !== "open" || !!state.resultsSubmittedAt;
  const videoBlocked = round.id === VIDEO_ROUND_ID && !!judge && !judge.inGroup;

  return (
    <>
      <PageHeader
        title="Enter judges' scores"
        description="Type in the Auditions score sheets judges sent you. Each score counts as that judge's own, and the Event Tracker records that you entered it."
      />
      {locked && (
        <Note>
          <Lock size={16} />
          {state.status === "pending"
            ? "Auditions hasn't been opened yet."
            : "Auditions results are in or the stage is closed, so scores are locked. Reopen Auditions to enter more."}
        </Note>
      )}
      {!candidate ? (
        <Card>No candidates are competing in Auditions.</Card>
      ) : (
        <>
          <Card>
            <Pickers>
              <Field>
                <Label>Whose score sheet?</Label>
                <Select value={judgeId} onValueChange={(v) => set("judge", v)}>
                  <SelectTrigger aria-label="Judge" style={{ width: "100%" }}>
                    <SelectValue placeholder="Choose a judge" />
                  </SelectTrigger>
                  <SelectContent>
                    {entry.data?.judges.map((j) => (
                      <SelectItem key={j.id} value={j.id}>
                        {j.name}
                        {j.inGroup ? " · this candidate's group" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <Label>
                  Candidate ({index + 1} of {field.length})
                </Label>
                <Stepper>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Previous candidate"
                    disabled={index === 0}
                    onClick={() => set("candidate", field[index - 1]!.id)}
                  >
                    <ChevronLeft size={18} />
                  </Button>
                  <div>
                    <Combobox
                      value={labelOf(candidate)}
                      options={field.map(labelOf)}
                      searchPlaceholder="Search by name or reference"
                      onValueChange={(v) => {
                        const found = field.find((c) => labelOf(c) === v);
                        if (found) set("candidate", found.id);
                      }}
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Next candidate"
                    disabled={index >= field.length - 1}
                    onClick={() => set("candidate", field[index + 1]!.id)}
                  >
                    <ChevronRight size={18} />
                  </Button>
                </Stepper>
              </Field>
            </Pickers>
          </Card>

          <Card>
            <Head>
              <img src={candidate.photo ?? undefined} alt="" />
              <div>
                <h2>{candidate.name}</h2>
                <p>
                  {candidate.groupName ?? "No group"} · {candidate.lga}
                </p>
              </div>
            </Head>
            {entry.isLoading ? (
              <LoadingState />
            ) : !judge ? (
              <Note>
                <Info size={16} /> Choose a judge to start entering scores.
              </Note>
            ) : (
              <>
                <RoundTabs role="tablist">
                  {rounds.map((r) => {
                    const s = mine.find((x) => x.roundId === r.id);
                    return (
                      <RoundTab
                        key={r.id}
                        role="tab"
                        aria-selected={r.id === round.id}
                        $active={r.id === round.id}
                        onClick={() => setRoundId(r.id)}
                      >
                        <span>
                          {r.code} · {r.name}
                        </span>
                        <Badge
                          $tone={
                            s?.status === "submitted"
                              ? "primary"
                              : s
                                ? "secondary"
                                : "neutral"
                          }
                        >
                          {s
                            ? s.status === "submitted"
                              ? "Submitted"
                              : "Draft"
                            : "Not scored"}
                        </Badge>
                      </RoundTab>
                    );
                  })}
                </RoundTabs>
                {videoBlocked ? (
                  <Note>
                    <Info size={16} /> {judge.name} isn't in this candidate's
                    group, so can't have a video score for this candidate.
                  </Note>
                ) : (
                  <>
                    {existing?.status === "submitted" && (
                      <Note>
                        <Info size={16} /> {judge.name} already has a submitted
                        score here. Saving will replace it.
                      </Note>
                    )}
                    <CriteriaRubric round={round} />
                    {round.id === VIDEO_ROUND_ID && candidate.videoPitchUrl && (
                      <PitchPlayer
                        url={candidate.videoPitchUrl}
                        title={`${candidate.name} video pitch`}
                      />
                    )}
                    <ScoreForm
                      key={`${judge.id}-${candidate.id}-${round.id}-${existing?.updatedAt ?? "new"}-${locked}`}
                      round={round}
                      judgeId={judge.id}
                      candidateId={candidate.id}
                      existing={existing}
                      disabled={locked}
                      saveWith={enterScore}
                    />
                  </>
                )}
              </>
            )}
          </Card>

          {judge && !locked && judge.sheets > 0 && (
            <DeleteJudgeScores
              key={`${judge.id}-${candidate.id}`}
              judge={judge}
              candidateId={candidate.id}
              candidateName={candidate.name}
              sheetsForCandidate={mine.length}
            />
          )}
        </>
      )}
    </>
  );
}
