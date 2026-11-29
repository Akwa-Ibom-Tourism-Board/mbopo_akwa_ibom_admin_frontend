import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import styled from "styled-components";
import { ArrowLeft, Pencil, Plus, SearchX, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button, Input, LoadingState } from "@/shared/ui";
import { Badge, ConfirmDialog, EmptyState } from "@/shared/components";
import { media } from "@/theme";
import { friendlyMessage } from "@/lib/http";
import {
  useDeleteGroup,
  useGroup,
  useRemoveGroupCandidate,
  useRemoveGroupJudge,
  useRenameGroup,
} from "../api/hooks";
import { AddJudgeDialog } from "../components/AddJudgeDialog";
import { AddCandidatesDialog } from "../components/AddCandidatesDialog";
import { fmtScore } from "@/features/judging/api/adminScores";

const Back = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 16px;
  color: ${({ theme }) => theme.colors.muted.foreground};
  font-size: 0.875rem;
  font-weight: 600;

  &:hover {
    color: ${({ theme }) => theme.colors.foreground};
  }
`;

const TitleRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 24px;

  h2 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    font-family: ${({ theme }) => theme.fonts.display};
    font-size: 1.5rem;
  }
`;

const TitleActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

const Section = styled.section`
  margin-bottom: 28px;

  h3 {
    margin: 0 0 12px;
    font-size: 1rem;
  }
`;

const SectionHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;

  ${media.sm} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  ${media.lg} {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
`;

const Card = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.lg};

  img {
    width: 36px;
    height: 36px;
    border-radius: ${({ theme }) => theme.radii.full};
    object-fit: cover;
    flex-shrink: 0;
  }
`;

const CardBody = styled.div`
  flex: 1;
  min-width: 0;

  p {
    margin: 0;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.75rem;
  }
`;

const CandidateLink = styled(Link)`
  display: flex;
  flex: 1;
  min-width: 0;
  align-items: center;
  gap: 10px;
  color: inherit;
  text-decoration: none;
`;

const Score = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  flex-shrink: 0;
  line-height: 1.2;

  strong {
    font-size: 1.0625rem;
  }

  small {
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.6875rem;
  }
`;

export function GroupDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: group, isLoading } = useGroup(id);
  const rename = useRenameGroup(id ?? "");
  const removeJudge = useRemoveGroupJudge(id ?? "");
  const removeCandidate = useRemoveGroupCandidate(id ?? "");
  const deleteGroup = useDeleteGroup();

  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState("");
  const [addingJudge, setAddingJudge] = useState(false);
  const [addingCandidates, setAddingCandidates] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (isLoading) return <LoadingState />;
  if (!group || !id) {
    return (
      <>
        <Back to="/groups">
          <ArrowLeft size={16} /> All groups
        </Back>
        <EmptyState
          icon={<SearchX size={26} />}
          title="Group not found"
          message="We couldn't find that group."
        />
      </>
    );
  }

  return (
    <>
      <Back to="/groups">
        <ArrowLeft size={16} /> All groups
      </Back>

      <TitleRow>
        <h2>{group.name}</h2>
        <TitleActions>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setName(group.name);
              setRenaming(true);
            }}
          >
            <Pencil size={14} /> Rename
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 size={14} /> Delete group
          </Button>
        </TitleActions>
      </TitleRow>

      <Section>
        <SectionHeader>
          <h3>Judges</h3>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setAddingJudge(true)}
          >
            <Plus size={14} /> Add judge
          </Button>
        </SectionHeader>
        {group.judges.length === 0 ? (
          <EmptyState
            icon={<SearchX size={22} />}
            message="No judges assigned yet — they won't see any contestants in this group until someone is added."
          />
        ) : (
          <Grid>
            {group.judges.map((judge) => (
              <Card key={judge.id}>
                <CardBody>
                  <p>
                    {judge.name}{" "}
                    {!judge.active && <Badge $tone="secondary">Inactive</Badge>}
                  </p>
                  <span>{judge.email}</span>
                </CardBody>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Remove ${judge.name}`}
                  disabled={removeJudge.isPending}
                  onClick={() =>
                    removeJudge.mutate(judge.id, {
                      onSuccess: () =>
                        toast.success("Judge removed from group"),
                      onError: (error) =>
                        toast.error(
                          friendlyMessage(error, "Couldn't remove this judge."),
                        ),
                    })
                  }
                >
                  <X size={14} />
                </Button>
              </Card>
            ))}
          </Grid>
        )}
      </Section>

      <Section>
        <SectionHeader>
          <h3>Contestants ({group.candidates.length})</h3>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setAddingCandidates(true)}
          >
            <Plus size={14} /> Add contestants
          </Button>
        </SectionHeader>
        {group.candidates.length === 0 ? (
          <EmptyState
            icon={<SearchX size={22} />}
            message="No contestants assigned yet."
          />
        ) : (
          <Grid>
            {group.candidates.map((c) => (
              <Card key={c.applicationId}>
                <CandidateLink
                  to={`/participants/${c.applicantId}?tab=scores`}
                  aria-label={`View ${c.name}'s scores`}
                >
                  <img src={c.photo ?? undefined} alt="" />
                  <CardBody>
                    <p>{c.name}</p>
                    <span>{c.lga ?? "—"}</span>
                  </CardBody>
                  <Score title="Total score at their current stage">
                    <strong>{fmtScore(c.score?.total)}</strong>
                    <small>
                      {c.score
                        ? `${c.score.judgesScored} judge${c.score.judgesScored === 1 ? "" : "s"}`
                        : "Not scored"}
                    </small>
                  </Score>
                </CandidateLink>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Remove ${c.name}`}
                  disabled={removeCandidate.isPending}
                  onClick={() =>
                    removeCandidate.mutate(c.applicationId, {
                      onSuccess: () =>
                        toast.success("Contestant removed from group"),
                      onError: (error) =>
                        toast.error(
                          friendlyMessage(error, "Couldn't remove them."),
                        ),
                    })
                  }
                >
                  <X size={14} />
                </Button>
              </Card>
            ))}
          </Grid>
        )}
      </Section>

      <AddJudgeDialog
        groupId={id}
        currentJudgeIds={group.judges.map((j) => j.id)}
        open={addingJudge}
        onClose={() => setAddingJudge(false)}
      />
      <AddCandidatesDialog
        groupId={id}
        currentApplicationIds={group.candidates.map((c) => c.applicationId)}
        open={addingCandidates}
        onClose={() => setAddingCandidates(false)}
      />

      <ConfirmDialog
        open={renaming}
        onOpenChange={setRenaming}
        title="Rename group"
        confirmLabel="Save"
        confirmDisabled={!name.trim()}
        loading={rename.isPending}
        onConfirm={() =>
          rename.mutate(name.trim(), {
            onSuccess: () => {
              toast.success("Group renamed");
              setRenaming(false);
            },
            onError: (error) =>
              toast.error(
                friendlyMessage(error, "Couldn't rename this group."),
              ),
          })
        }
      >
        <Input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={150}
        />
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this group?"
        description={`"${group.name}" will be permanently deleted. Its judges and contestants aren't deleted — they just stop being assigned to each other through this group. This can't be undone.`}
        destructive
        confirmLabel="Delete"
        loading={deleteGroup.isPending}
        onConfirm={() =>
          deleteGroup.mutate(id, {
            onSuccess: () => {
              toast.success("Group deleted");
              navigate("/groups");
            },
            onError: (error) =>
              toast.error(
                friendlyMessage(error, "Couldn't delete this group."),
              ),
          })
        }
      />
    </>
  );
}
