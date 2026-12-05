import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import styled from "styled-components";
import { PlayCircle, Users, VideoOff } from "lucide-react";
import { Button, Input, LoadingState } from "@/shared/ui";
import { Badge, EmptyState, PageHeader } from "@/shared/components";
import { useAuth } from "@/features/auth";
import { useCandidates } from "@/features/candidates/api/hooks";
import type { Candidate } from "@/features/candidates/types";
import {
  eligibility,
  occupationLabel,
} from "@/features/candidates/utils/derive";
import { media } from "@/theme";
import { usePhaseStates } from "@/features/stages/api/hooks";
import { useMyPhaseScores } from "../api/hooks";
import { VinBadge } from "../components/VinBadge";
import { VIDEO_ROUND_ID } from "../data/mock-stages";
import type { Score } from "../types";

const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;

  input {
    flex: 1 1 240px;
    max-width: 420px;
  }
`;

const GroupTitle = styled.h3`
  margin: 24px 0 12px;
  font-family: ${({ theme }) => theme.fonts.display};
  font-size: 1.25rem;
`;

const Grid = styled.ul`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;

  ${media.md} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  ${media.xl} {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
`;

const Card = styled.li`
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.card};
`;

const Head = styled.div`
  display: flex;
  gap: 14px;

  img {
    flex-shrink: 0;
    width: 72px;
    height: 72px;
    border-radius: ${({ theme }) => theme.radii.lg};
    object-fit: cover;
  }

  div {
    min-width: 0;
  }

  h4 {
    margin: 0 0 4px;
    font-size: 1.0625rem;
    overflow-wrap: anywhere;
  }

  p {
    margin: 0;
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.875rem;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
`;

const Facts = styled.dl`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 8px 14px;
  margin: 0;
  font-size: 0.875rem;

  dt {
    color: ${({ theme }) => theme.colors.muted.foreground};
  }

  dd {
    margin: 0;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
`;

const Ended = styled.p`
  margin: 0 0 16px;
  padding: 12px 16px;
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.muted.DEFAULT};
  font-weight: 600;
`;

const Tags = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: auto;

  > * {
    flex: 1 1 130px;
    min-height: 44px;
  }
`;

function VideoStatus({ c, score }: { c: Candidate; score?: Score }) {
  if (score?.status === "submitted")
    return <Badge $tone="primary">Video scored</Badge>;
  if (score) return <Badge $tone="secondary">Video score in draft</Badge>;
  if (!c.videoPitchUrl)
    return (
      <Badge $tone="danger">
        <VideoOff size={12} /> No video
      </Badge>
    );
  return <Badge>Video not scored</Badge>;
}

// A judge's own group(s): who is in them, their profile, and the video pitch
// scoring that only the group's judges do.
export function MyGroupPage() {
  const { user } = useAuth();
  const candidates = useCandidates({ limit: 500 });
  const scores = useMyPhaseScores(user!.id, "auditions");
  const [search, setSearch] = useState("");
  const auditions = usePhaseStates().data?.find(
    (st) => st.phaseId === "auditions",
  );
  // Video scoring ends with Auditions (the backend refuses saves after this).
  const ended =
    auditions?.status === "closed" || !!auditions?.resultsSubmittedAt;

  const videoScore = useMemo(
    () =>
      new Map(
        (scores.data ?? [])
          .filter((s) => s.roundId === VIDEO_ROUND_ID)
          .map((s) => [s.candidateId, s]),
      ),
    [scores.data],
  );

  const members = candidates.data?.contestants ?? [];
  const q = search.trim().toLowerCase();
  const shown = members.filter(
    (c) => !q || `${c.name} ${c.lga}`.toLowerCase().includes(q),
  );
  const groups = [...new Set(shown.map((c) => c.groupName ?? "My group"))].sort(
    (a, b) => a.localeCompare(b, undefined, { numeric: true }),
  );
  return (
    <>
      <PageHeader
        title="My Group"
        description="The candidates in your group: view each profile, watch the video pitch and score it. Only your group's judges score these videos."
      />
      {candidates.isLoading || scores.isLoading ? (
        <LoadingState />
      ) : members.length === 0 ? (
        <EmptyState
          icon={<Users size={26} />}
          title="No group members yet"
          message="Once you're added to a group, its candidates appear here."
        />
      ) : (
        <>
          {ended && (
            <Ended>Auditions have closed, so video scoring has ended.</Ended>
          )}
          <Toolbar>
            <Input
              aria-label="Search my group"
              placeholder="Search by name or local government"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Toolbar>
          {shown.length === 0 && <p>Nobody matches your search.</p>}
          {groups.map((name) => (
            <section key={name}>
              <GroupTitle>{name}</GroupTitle>
              <Grid>
                {shown
                  .filter((c) => (c.groupName ?? "My group") === name)
                  .map((c) => {
                    const age = eligibility(c.dateOfBirth).age;
                    return (
                      <Card key={c.id}>
                        <Head>
                          <img src={c.photo ?? undefined} alt="" />
                          <div>
                            <h4>{c.name}</h4>
                            <p>
                              {age != null ? `${age} yrs · ` : ""}
                              {c.lga}
                            </p>
                            <p>{occupationLabel(c)}</p>
                          </div>
                        </Head>
                        <Facts>
                          <dt>NIN</dt>
                          <dd>
                            {c.nin ?? "—"}{" "}
                            {c.identityVerified && (
                              <Badge $tone="primary">Verified</Badge>
                            )}
                          </dd>
                          <dt>VIN</dt>
                          <dd>{c.vin ?? c.draftVin ?? "—"}</dd>
                          <dt>VIN check</dt>
                          <dd>
                            <VinBadge c={c} />
                            {c.isVinVerified === false &&
                              c.vinVerificationFailedReason && (
                                <div>{c.vinVerificationFailedReason}</div>
                              )}
                          </dd>
                          <dt>Marital status</dt>
                          <dd>{c.maritalStatus ?? "—"}</dd>
                        </Facts>
                        <Tags>
                          <VideoStatus c={c} score={videoScore.get(c.id)} />
                        </Tags>
                        <Actions>
                          <Button asChild>
                            <Link to={`/judging/my-group/${c.id}`}>
                              <PlayCircle size={16} />
                              {ended || videoScore.has(c.id)
                                ? "View video score"
                                : "Watch & score"}
                            </Link>
                          </Button>
                          <Button asChild variant="outline">
                            <Link to={`/judging/${c.id}/score`}>
                              Profile & other rounds
                            </Link>
                          </Button>
                        </Actions>
                      </Card>
                    );
                  })}
              </Grid>
            </section>
          ))}
        </>
      )}
    </>
  );
}
