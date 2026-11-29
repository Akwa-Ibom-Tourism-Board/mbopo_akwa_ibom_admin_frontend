import styled from "styled-components";
import { ClipboardList, Flag } from "lucide-react";
import { LoadingState } from "@/shared/ui";
import { Badge, EmptyState, type BadgeTone } from "@/shared/components";
import { phaseTitle } from "@/lib/phases";
import { media } from "@/theme";
import {
  fmtScore,
  useCandidateScores,
  type PhaseBreakdown,
} from "@/features/judging/api/adminScores";

const Stack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
`;

const Banner = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 14px 16px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.card};
  font-size: 0.9375rem;

  svg {
    flex-shrink: 0;
    color: ${({ theme }) => theme.colors.primary.DEFAULT};
  }
`;

const PhaseCard = styled.section`
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.card};
  overflow: hidden;
`;

const PhaseHead = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  h3 {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin: 0;
    font-size: 1.0625rem;
  }
`;

const Totals = styled.div`
  display: flex;
  gap: 20px;

  div {
    display: flex;
    flex-direction: column;
    line-height: 1.15;
  }

  strong {
    font-size: 1.375rem;
  }

  span {
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
  }
`;

const Judges = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  padding: 16px;

  ${media.lg} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

const JudgeCard = styled.div<{ $muted: boolean }>`
  padding: 14px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.lg};
  opacity: ${({ $muted }) => ($muted ? 0.6 : 1)};
`;

const JudgeHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
  font-weight: 700;
`;

const RoundRow = styled.div`
  padding: 8px 0;
  border-top: 1px solid ${({ theme }) => theme.colors.border};
`;

const RoundTitle = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.875rem;
  font-weight: 600;
`;

const Criteria = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;

  span {
    padding: 2px 8px;
    border-radius: ${({ theme }) => theme.radii.full};
    background: ${({ theme }) => theme.colors.muted.DEFAULT};
    font-size: 0.75rem;
  }
`;

const Empty = styled.p`
  margin: 0;
  padding: 16px;
  color: ${({ theme }) => theme.colors.muted.foreground};
  font-size: 0.875rem;
`;

const OUTCOME: Record<string, { label: string; tone: BadgeTone }> = {
  competing: { label: "Competing", tone: "primary" },
  advanced: { label: "Went through", tone: "success" },
  eliminated: { label: "Stopped here", tone: "neutral" },
  disqualified: { label: "Disqualified", tone: "danger" },
  winner: { label: "Winner", tone: "success" },
};

const STATUS_LABEL = { pending: "Not opened", open: "Open", closed: "Closed" };

function PhaseSection({ phase }: { phase: PhaseBreakdown }) {
  const outcome = phase.outcome ? OUTCOME[phase.outcome] : undefined;
  return (
    <PhaseCard>
      <PhaseHead>
        <h3>
          {phase.title}
          <Badge>{STATUS_LABEL[phase.phaseStatus]}</Badge>
          {outcome && <Badge $tone={outcome.tone}>{outcome.label}</Badge>}
        </h3>
        <Totals>
          <div>
            <span>Total</span>
            <strong>{fmtScore(phase.total)}</strong>
          </div>
          <div>
            <span>Average</span>
            <strong>{fmtScore(phase.average)}</strong>
          </div>
        </Totals>
      </PhaseHead>

      {phase.judges.length === 0 ? (
        <Empty>No judge has submitted a score for this stage yet.</Empty>
      ) : (
        <Judges>
          {phase.judges.map((j) => (
            <JudgeCard key={j.judgeId} $muted={!j.counted}>
              <JudgeHead>
                <span>
                  {j.judgeName} {!j.counted && <Badge>Not counted</Badge>}
                </span>
                <span>{fmtScore(j.stageScore)} / 10</span>
              </JudgeHead>
              {phase.rounds.map((r) => {
                const s = j.rounds[r.id];
                return (
                  <RoundRow key={r.id}>
                    <RoundTitle>
                      <span>
                        {r.code} · {r.name}
                      </span>
                      <span>{s ? fmtScore(s.score) : "Not scored"}</span>
                    </RoundTitle>
                    {s && (
                      <Criteria>
                        {r.criteria.map((crit) => (
                          <span key={crit}>
                            {crit}: <strong>{s.values[crit] ?? "—"}</strong>
                          </span>
                        ))}
                      </Criteria>
                    )}
                  </RoundRow>
                );
              })}
            </JudgeCard>
          ))}
        </Judges>
      )}
    </PhaseCard>
  );
}

// Read-only score breakdown for Admin/Super Admin: every stage the
// candidate has reached, each judge's submitted round scores and criteria,
// and where they stand (or stopped). Drafts never appear.
export function ScoresTab({ applicationId }: { applicationId: string }) {
  const { data, isLoading } = useCandidateScores(applicationId);
  if (isLoading) return <LoadingState />;
  if (!data || data.phases.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardList size={26} />}
        title="No scores yet"
        message="This candidate hasn't been scored in any stage yet."
      />
    );
  }

  const where =
    data.candidateStatus === "disqualified"
      ? `Disqualified${data.disqualifiedAtPhase ? ` in ${phaseTitle(data.disqualifiedAtPhase)}` : ""}${data.disqualificationReason ? ` — ${data.disqualificationReason}` : ""}`
      : data.candidateStatus === "eliminated"
        ? `Stopped at ${phaseTitle(data.eliminatedAtPhase ?? data.currentPhase!)}`
        : data.candidateStatus === "winner"
          ? "Crowned winner"
          : data.currentPhase
            ? data.candidateStatus === "advanced"
              ? `Went through ${phaseTitle(data.currentPhase)} — waiting for the next stage`
              : `Currently competing in ${phaseTitle(data.currentPhase)}`
            : "Not in a stage yet";

  return (
    <Stack>
      <Banner>
        <Flag size={18} />
        <strong>{where}</strong>
      </Banner>
      {[...data.phases].reverse().map((p) => (
        <PhaseSection key={p.phaseId} phase={p} />
      ))}
    </Stack>
  );
}
