import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import styled from "styled-components";
import { ArrowLeft, Hourglass, SearchX, TriangleAlert } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  LoadingState,
} from "@/shared/ui";
import { Badge, EmptyState } from "@/shared/components";
import { useAuth } from "@/features/auth";
import { useCandidate } from "@/features/candidates/api/hooks";
import {
  PhaseBadge,
  StatusBadge,
} from "@/features/candidates/components/Badges";
import {
  educationLabel,
  eligibility,
  maritalFlag,
  occupationLabel,
} from "@/features/candidates/utils/derive";
import { PitchPlayer } from "@/features/candidates/components/MediaPlayers";
import { usePhaseStates } from "@/features/stages/api/hooks";
import { inField as candidateInField } from "@/features/stages/utils/participants";
import { phaseTitle } from "@/lib/phases";
import { YoutubeEmbed } from "@/features/voting-content";
import { media } from "@/theme";
import { CriteriaRubric } from "../components/CriteriaRubric";
import { ScoreForm } from "../components/ScoreForm";
import { ZoomableThumb } from "../components/ZoomableThumb";
import { VinBadge } from "../components/VinBadge";
import { VIDEO_ROUND_ID, roundsOf } from "../data/mock-stages";
import { useMyCandidateScores } from "../api/hooks";

const Back = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 16px;
  color: ${({ theme }) => theme.colors.muted.foreground};
  font-size: 0.875rem;
  font-weight: 600;
`;

const Layout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;

  ${media.xl} {
    grid-template-columns: 360px minmax(0, 1fr);
    align-items: start;
  }
`;

const Side = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;

  ${media.xl} {
    position: sticky;
    top: 96px;
  }
`;

const Head = styled.div`
  display: flex;
  gap: 14px;
  align-items: center;

  img {
    width: 84px;
    height: 84px;
    border-radius: ${({ theme }) => theme.radii.xl};
    object-fit: cover;
  }

  h2 {
    margin: 0 0 6px;
    font-family: ${({ theme }) => theme.fonts.display};
    font-size: 1.25rem;
  }
`;

const Tags = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`;

const Small = styled.p`
  margin: 0 0 10px;
  font-size: 0.8125rem;
  line-height: 1.55;
`;

const RoundTabs = styled.div`
  display: flex;
  gap: 8px;
  margin-bottom: 20px;
  padding-bottom: 4px;
  overflow-x: auto;
`;

const RoundTab = styled.button<{ $active: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  flex-shrink: 0;
  min-height: 48px;
  max-width: 220px;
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

const Glance = styled.dl`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 14px;
  margin: 0;
`;

const GlanceItem = styled.div`
  dt {
    margin: 0 0 4px;
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }

  dd {
    margin: 0;
    font-size: 1.0625rem;
    font-weight: 700;
    overflow-wrap: anywhere;
  }
`;

const Documents = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;

  ${media.sm} {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
`;

// A tab switcher, phone-only — a much shorter thumb-reach than scrolling
// past the whole profile to reach the scoring form and back, every single
// candidate. From `xl` up there's room to show both at once (see Layout),
// so this disappears and both panels render together as before.
const MobileTabs = styled.div`
  display: flex;
  gap: 8px;
  margin-bottom: 16px;

  ${media.xl} {
    display: none;
  }
`;

const MobileTabButton = styled.button<{ $active: boolean }>`
  flex: 1;
  padding: 14px;
  border: 1.5px solid
    ${({ theme, $active }) => ($active ? theme.colors.primary.DEFAULT : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme, $active }) =>
    $active
      ? theme.alpha(theme.colors.primary.DEFAULT, 0.08)
      : theme.colors.card};
  color: ${({ theme }) => theme.colors.foreground};
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
`;

const Panel = styled.div<{ $show: boolean }>`
  display: ${({ $show }) => ($show ? "block" : "none")};

  ${media.xl} {
    display: block;
  }
`;

const Warn = styled.p`
  display: flex;
  gap: 8px;
  margin: 0 0 16px;
  color: ${({ theme }) => theme.colors.destructive.DEFAULT};
  font-size: 0.875rem;
  font-weight: 600;
`;

// mode "video": reached from My Group — only the video pitch, only for the
// judge's own group. Default mode is the stage view, which in Auditions
// covers every round except the video.
export function CandidateScoringPage({
  mode = "stage",
}: {
  mode?: "stage" | "video";
}) {
  const video = mode === "video";
  const { candidateId = "" } = useParams();
  const { user } = useAuth();
  const judgeId = user!.id;
  const { data: c, isLoading } = useCandidate(candidateId);
  const myScores = useMyCandidateScores(judgeId, candidateId);
  const [roundId, setRoundId] = useState<string | null>(null);
  const [tab, setTab] = useState<"profile" | "score">(
    video ? "score" : "profile",
  );
  const states = usePhaseStates().data;

  if (isLoading || myScores.isLoading) return <LoadingState />;
  if (!c) {
    return (
      <EmptyState
        icon={<SearchX size={26} />}
        title="Candidate not found"
        message="We couldn't find that candidate."
      />
    );
  }
  if (!c.phase) {
    return (
      <EmptyState
        icon={<Hourglass size={26} />}
        title="Not in a stage yet"
        message="This candidate isn't in any stage yet."
      />
    );
  }
  if (video && !c.inMyGroup) {
    return (
      <EmptyState
        icon={<SearchX size={26} />}
        title="Not in your group"
        message="Only judges in this candidate's group can score the video pitch."
      />
    );
  }
  const phase = video ? "auditions" : c.phase;

  const rounds = roundsOf(phase).filter(
    (r) => (r.id === VIDEO_ROUND_ID) === video || phase !== "auditions",
  );
  const phaseState = states?.find((st) => st.phaseId === phase);
  const index = Math.max(
    0,
    roundId ? rounds.findIndex((r) => r.id === roundId) : 0,
  );
  const round = rounds[index]!;
  const existing = myScores.data?.find((s) => s.roundId === round.id);

  // Scores can only be entered while the candidate's stage is open and they
  // are still competing in it. A closed stage is locked for every judge.
  const stageLocked =
    phaseState?.status === "closed"
      ? `${phaseTitle(phase)} is closed — scores are locked.`
      : phaseState?.status === "pending"
        ? `${phaseTitle(phase)} hasn't been opened yet.`
        : phaseState?.resultsSubmittedAt
          ? `Results for ${phaseTitle(phase)} have been submitted — scores are locked.`
          : undefined;
  const competing = candidateInField(c, phase);
  // Grand Finale rounds stay with the candidate's own group.
  const outsideGroup = phase !== "auditions" && !c.inMyGroup;
  const locked = !phaseState || !!stageLocked || !competing || outsideGroup;
  const lockReason = outsideGroup
    ? "This candidate isn't in any of your groups, so you can't score them in this stage."
    : c.candidateStatus === "winner"
      ? "This candidate has been crowned winner; scoring is closed."
      : c.candidateStatus === "eliminated"
        ? `Eliminated${c.eliminatedAtPhase ? ` (${phaseTitle(c.eliminatedAtPhase)})` : ""}. Scoring is closed.`
        : c.candidateStatus === "disqualified"
          ? `Disqualified${c.disqualificationReason ? `: ${c.disqualificationReason}` : ""}. Scoring is closed.`
          : (stageLocked ??
            (c.candidateStatus === "advanced"
              ? `Finalized through ${phaseTitle(phase)}. Scoring is closed.`
              : undefined));

  const elig = eligibility(c.dateOfBirth);
  const marital = maritalFlag(c.maritalStatus);
  return (
    <>
      <Back to={video ? "/judging/my-group" : `/stages/${phase}`}>
        <ArrowLeft size={16} /> {video ? "My Group" : phaseTitle(phase)}
      </Back>

      <MobileTabs role="tablist">
        <MobileTabButton
          role="tab"
          aria-selected={tab === "profile"}
          $active={tab === "profile"}
          onClick={() => setTab("profile")}
        >
          Profile
        </MobileTabButton>
        <MobileTabButton
          role="tab"
          aria-selected={tab === "score"}
          $active={tab === "score"}
          onClick={() => setTab("score")}
        >
          Score
        </MobileTabButton>
      </MobileTabs>

      <Layout>
        <Panel $show={tab === "profile"}>
          <Side>
            <Card>
              <CardContent style={{ paddingTop: 20 }}>
                <Head>
                  <img src={c.photo ?? undefined} alt={c.name} />
                  <div>
                    <h2>{c.name}</h2>
                    <Tags>
                      <PhaseBadge phase={c.phase} />
                      <StatusBadge status={c.candidateStatus} />
                      <Badge>{c.lga}</Badge>
                    </Tags>
                  </div>
                </Head>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>At a glance</CardTitle>
              </CardHeader>
              <CardContent>
                <Glance>
                  <GlanceItem>
                    <dt>Age</dt>
                    <dd>{elig.age != null ? `${elig.age} yrs` : "—"}</dd>
                  </GlanceItem>
                  <GlanceItem>
                    <dt>Marital status</dt>
                    <dd>{marital?.status ?? "—"}</dd>
                  </GlanceItem>
                  <GlanceItem>
                    <dt>VIN status</dt>
                    <dd>
                      <VinBadge c={c} />
                    </dd>
                  </GlanceItem>
                  {c.inMyGroup && (
                    <>
                      <GlanceItem>
                        <dt>NIN</dt>
                        <dd>{c.nin ?? "—"}</dd>
                      </GlanceItem>
                      <GlanceItem>
                        <dt>NIN check</dt>
                        <dd>
                          {c.identityVerified ? (
                            <Badge $tone="primary">Verified</Badge>
                          ) : (
                            <Badge>Not verified</Badge>
                          )}
                        </dd>
                      </GlanceItem>
                    </>
                  )}
                  <GlanceItem>
                    <dt>VIN</dt>
                    <dd>{c.vin ?? c.draftVin ?? "—"}</dd>
                  </GlanceItem>
                </Glance>
                {c.isVinVerified === false && c.vinVerificationFailedReason && (
                  <Small style={{ marginTop: 12 }}>
                    VIN check: {c.vinVerificationFailedReason}
                  </Small>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Application</CardTitle>
              </CardHeader>
              <CardContent>
                <Small>
                  {occupationLabel(c)} · {educationLabel(c)}
                </Small>
                <Small>{c.why}</Small>
                {c.videoPitchUrl && (
                  <PitchPlayer
                    url={c.videoPitchUrl}
                    title={`${c.name} video pitch`}
                  />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Documents</CardTitle>
              </CardHeader>
              <CardContent>
                <Documents>
                  <ZoomableThumb
                    label="Full-length photo"
                    url={c.fullImageUrl}
                  />
                  <ZoomableThumb
                    label="Full-length photo (2)"
                    url={c.fullImageUrl2}
                  />
                  <ZoomableThumb
                    label="Certificate of Origin"
                    url={c.certificateOfOriginUrl}
                  />
                </Documents>
              </CardContent>
            </Card>

            {(c.bio ||
              c.additionalVideos?.length ||
              c.additionalPhotos?.length) && (
              <Card>
                <CardHeader>
                  <CardTitle>Public profile</CardTitle>
                </CardHeader>
                <CardContent>
                  {c.bio && <Small>{c.bio}</Small>}
                  {c.additionalVideos?.map((v, i) => (
                    <YoutubeEmbed key={i} url={v.youtubeUrl} title={v.title} />
                  ))}
                </CardContent>
              </Card>
            )}
          </Side>
        </Panel>

        <Panel $show={tab === "score"}>
          <Card>
            <CardHeader>
              <CardTitle>{video ? "Video pitch" : phaseTitle(phase)}</CardTitle>
            </CardHeader>
            <CardContent>
              {locked && lockReason && (
                <Warn>
                  <TriangleAlert size={16} />
                  {lockReason}
                </Warn>
              )}

              {!video && phase === "auditions" && (
                <Small>
                  {c.inMyGroup ? (
                    <>
                      The video pitch is scored separately.{" "}
                      <Link to={`/judging/my-group/${c.id}`}>
                        Score {c.name}'s video
                      </Link>
                    </>
                  ) : (
                    "The video pitch is scored only by the judges of this candidate's group."
                  )}
                </Small>
              )}

              <RoundTabs role="tablist">
                {rounds.map((r) => {
                  const s = myScores.data?.find((x) => x.roundId === r.id);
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

              <CriteriaRubric round={round} />
              {video && !c.videoPitchUrl && (
                <Warn>
                  <TriangleAlert size={16} />
                  This candidate hasn't submitted a video pitch.
                </Warn>
              )}
              {round.id === VIDEO_ROUND_ID && c.videoPitchUrl && (
                <PitchPlayer
                  url={c.videoPitchUrl}
                  title={`${c.name} video pitch`}
                />
              )}
              <ScoreForm
                key={`${c.id}-${round.id}-${existing?.updatedAt ?? "new"}-${locked}`}
                round={round}
                judgeId={judgeId}
                candidateId={c.id}
                existing={existing}
                disabled={locked || (video && !c.videoPitchUrl && !existing)}
              />
            </CardContent>
          </Card>
        </Panel>
      </Layout>
    </>
  );
}
