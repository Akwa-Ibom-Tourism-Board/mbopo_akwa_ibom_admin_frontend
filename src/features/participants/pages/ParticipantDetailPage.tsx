import { useMemo, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import styled from "styled-components";
import {
  ArrowLeft,
  Ban,
  Camera,
  Mail,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  SearchX,
  Send,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Checkbox,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  LoadingState,
} from "@/shared/ui";
import {
  Badge,
  ConfirmDialog,
  EmptyState,
  Tabs,
  type TabItem,
} from "@/shared/components";
import { isPhaseId, phaseTitle } from "@/lib/phases";
import { useCan } from "@/lib/rbac";
import { friendlyMessage } from "@/lib/http";
import { media } from "@/theme";
import { useParticipant } from "../api/hooks";
import { participantKind } from "../types";
import { MessageParticipantDialog } from "../components/MessageParticipantDialog";
import {
  useDeleteApplicant,
  useSetApplicantActive,
  useSubmitForApplicant,
} from "@/features/applicants/api/hooks";
import { ActivityTab } from "@/features/candidates/components/ActivityTab";
import { ScoresTab } from "@/features/candidates/components/ScoresTab";
import { ApplicationTab } from "@/features/candidates/components/ApplicationTab";
import { EditSectionDialog } from "@/features/candidates/components/EditSectionDialog";
import type { SectionId } from "@/features/candidates/schemas";
import {
  PhaseBadge,
  StatusBadge,
} from "@/features/candidates/components/Badges";
import { CandidateProfilePanel } from "@/features/candidates/components/CandidateProfilePanel";
import { DocumentsTab } from "@/features/candidates/components/DocumentsTab";
import { UploadDocumentDialog } from "@/features/candidates/components/UploadDocumentDialog";
import type { DocumentSlot } from "@/features/candidates/data/documents";
import { OverviewTab } from "@/features/candidates/components/OverviewTab";
import { AvatarEditorDialog } from "@/features/candidates/components/AvatarEditorDialog";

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

const MediaTitle = styled.h2`
  margin: 0 0 20px;
  font-family: ${({ theme }) => theme.fonts.display};
  font-size: 1.75rem;
`;

const Hero = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin-bottom: 24px;

  ${media.sm} {
    flex-direction: row;
    align-items: center;
  }

  img {
    width: 120px;
    height: 120px;
    border-radius: ${({ theme }) => theme.radii["2xl"]};
    object-fit: cover;
  }

  h2 {
    margin: 0 0 6px;
    font-family: ${({ theme }) => theme.fonts.display};
    font-size: 1.75rem;
  }
`;

// The hero photo as a button: a camera overlay appears on hover/focus, and
// stays visible on touch screens where there is no hover.
const PhotoButton = styled.button`
  position: relative;
  flex-shrink: 0;
  width: 120px;
  height: 120px;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: ${({ theme }) => theme.radii["2xl"]};
  background: ${({ theme }) => theme.colors.muted.DEFAULT};
  cursor: pointer;

  img {
    display: block;
  }

  span {
    position: absolute;
    inset: auto 0 0 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 8px 4px;
    background: linear-gradient(transparent, rgba(0, 0, 0, 0.7));
    color: #fff;
    font-size: 0.75rem;
    font-weight: 600;
    opacity: 0;
    transition: opacity 0.15s;
  }

  &:hover span,
  &:focus-visible span {
    opacity: 1;
  }

  @media (hover: none) {
    span {
      opacity: 1;
    }
  }
`;

const Badges = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

const Reason = styled.p`
  margin: 12px 0 0;
  padding: 10px 14px;
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.alpha(theme.colors.destructive.DEFAULT, 0.1)};
  color: ${({ theme }) => theme.colors.destructive.DEFAULT};
  font-size: 0.875rem;
`;

const SkipChecksLabel = styled.label`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.lg};
  cursor: pointer;

  span {
    font-size: 0.8125rem;
    line-height: 1.5;
  }

  button {
    margin-top: 2px;
  }
`;

type TabId =
  "overview" | "scores" | "application" | "documents" | "profile" | "activity";

const ALL_TABS: TabItem<TabId>[] = [
  { id: "overview", label: "Overview" },
  { id: "scores", label: "Scores" },
  { id: "application", label: "Application" },
  { id: "documents", label: "Documents" },
  { id: "profile", label: "Public profile" },
  { id: "activity", label: "Activity" },
];

export function ParticipantDetailPage() {
  const { id, phaseId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { data: c, isLoading } = useParticipant(id);
  const can = useCan();
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const [editing, setEditing] = useState<SectionId | null>(null);
  const [uploading, setUploading] = useState<DocumentSlot | null>(null);
  const [messaging, setMessaging] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState(false);
  const [confirmingSubmit, setConfirmingSubmit] = useState(false);
  const [skipChecks, setSkipChecks] = useState(false);
  const [confirmingActive, setConfirmingActive] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const submitForApplicant = useSubmitForApplicant(id ?? "");
  const setActive = useSetApplicantActive();
  const deleteApplicant = useDeleteApplicant();

  const isSubmitted = c?.status === "submitted";
  // Documents exist as soon as registration uploads them (well before
  // submit), so that tab shows for any draft with an Application on file —
  // Profile and Activity are contestant-only concepts (public-profile
  // content and the admin edit trail only ever apply once submitted).
  const hasApplication = !!c?.id;
  const canSeeActivity = can("candidates.viewActivity") && isSubmitted;
  const canSeeScores = can("scores.view") && isSubmitted;
  const canEdit = can("candidates.editDetails") && isSubmitted;
  const canEditPhoto = canEdit && !!c?.id;
  const canMessage = can("participants.message");
  // Staff submitting on behalf of someone who can't finish the process
  // themselves — only makes sense for a draft that's actually started.
  const canSubmitForApplicant =
    can("applicants.manage") && hasApplication && !isSubmitted;
  // Deactivate/reactivate: Admin + Super Admin. Hard delete: Super Admin
  // only — see admin/applicants' rbac split on the backend.
  const canDeactivate = can("applicants.manage");
  const canDelete = can("applicants.delete");

  const tabs = useMemo(
    () =>
      ALL_TABS.filter((t) => {
        if (t.id === "documents") return hasApplication;
        if (t.id === "profile") return isSubmitted;
        if (t.id === "activity") return canSeeActivity;
        if (t.id === "scores") return canSeeScores;
        return true;
      }),
    [hasApplication, isSubmitted, canSeeActivity, canSeeScores],
  );
  const tab = useMemo<TabId>(
    () =>
      tabs.some((t) => t.id === requested) ? (requested as TabId) : "overview",
    [requested, tabs],
  );

  // Where "back" goes. Prefer the exact list page+search the row was
  // clicked from (so the page number and any filters/search are restored)
  // — carried over as navigation state, not a URL param, so a bookmarked or
  // shared link to this page still falls back cleanly. Only trust it if it
  // actually points back into the participants list.
  const cameFrom = (location.state as { from?: string } | null)?.from;
  // Opened from a stage page (/stages/:phaseId/participants/:id): "back"
  // returns to that stage — same filters, page and place — never to the
  // participants list.
  const stage = isPhaseId(phaseId) ? phaseId : null;
  const stageBack = stage ? `/stages/${stage}` : null;
  const backLabel = stage ? phaseTitle(stage) : "All participants";
  const backTo = stageBack
    ? cameFrom && cameFrom.startsWith(stageBack)
      ? cameFrom
      : stageBack
    : cameFrom && cameFrom.startsWith("/participants")
      ? cameFrom
      : `/participants/${
          c
            ? {
                candidate: "candidates",
                applicant: "applicants",
                contestant: "contestants",
              }[participantKind(c.status)]
            : "candidates"
        }`;

  if (isLoading) return <LoadingState />;
  if (!c) {
    return (
      <>
        <Back to={backTo}>
          <ArrowLeft size={16} /> {backLabel}
        </Back>
        <EmptyState
          icon={<SearchX size={26} />}
          title="Participant not found"
          message="We couldn't find that participant."
          action={
            <Button asChild>
              <Link to={backTo}>Back to {backLabel}</Link>
            </Button>
          }
        />
      </>
    );
  }

  // Media see a name and the public-profile tools — no stage, status, tabs
  // or application. (Their data is also stripped in the api.)
  if (!can("candidates.viewDetails")) {
    return (
      <>
        <Back to={backTo}>
          <ArrowLeft size={16} /> {backLabel}
        </Back>
        <MediaTitle>{c.name}</MediaTitle>
        <CandidateProfilePanel key={c.applicantId} candidate={c} editable />
      </>
    );
  }

  return (
    <>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <Back to={backTo}>
          <ArrowLeft size={16} /> {backLabel}
        </Back>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "flex-end",
            gap: 8,
            marginLeft: "auto",
          }}
        >
          {canSubmitForApplicant && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmingSubmit(true)}
            >
              <Send size={14} /> Submit for applicant
            </Button>
          )}
          {canMessage && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMessaging(true)}
            >
              <Mail size={14} /> Message
            </Button>
          )}
          {(canDeactivate || canDelete) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label="More actions"
                >
                  <MoreHorizontal size={16} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {canDeactivate && (
                  <DropdownMenuItem onSelect={() => setConfirmingActive(true)}>
                    {c.active ? (
                      <>
                        <Ban size={14} /> Deactivate account
                      </>
                    ) : (
                      <>
                        <RotateCcw size={14} /> Reactivate account
                      </>
                    )}
                  </DropdownMenuItem>
                )}
                {canDelete && (
                  <DropdownMenuItem
                    destructive
                    onSelect={() => setConfirmingDelete(true)}
                  >
                    <Trash2 size={14} /> Delete participant
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <Hero>
        {canEditPhoto ? (
          <PhotoButton
            type="button"
            onClick={() => setEditingPhoto(true)}
            aria-label={`Change ${c.name}'s profile photo`}
          >
            <img src={c.photo ?? undefined} alt={c.name} />
            <span>
              <Camera size={18} /> Change photo
            </span>
          </PhotoButton>
        ) : (
          <img src={c.photo ?? undefined} alt={c.name} />
        )}
        <div>
          <h2>{c.name}</h2>
          <Badges>
            {isSubmitted ? (
              <>
                <PhaseBadge phase={c.phase} />
                <StatusBadge status={c.candidateStatus} />
              </>
            ) : (
              <Badge $tone={c.status === "draft" ? "secondary" : "neutral"}>
                {c.status === "draft"
                  ? "Application in progress"
                  : "Registered — not started"}
              </Badge>
            )}
            {c.lga && <Badge>{c.lga}</Badge>}
            {isSubmitted &&
              c.representingLga &&
              c.representingLga !== c.lga && (
                <Badge $tone="secondary">
                  Representing {c.representingLga}
                </Badge>
              )}
            {c.senatorialDistrict && <Badge>{c.senatorialDistrict}</Badge>}
            {!c.active && <Badge $tone="danger">Account disabled</Badge>}
          </Badges>
          {c.candidateStatus === "eliminated" && (
            <p style={{ margin: "12px 0 0", fontSize: "0.875rem" }}>
              Eliminated —{" "}
              {c.eliminatedAtPhase
                ? phaseTitle(c.eliminatedAtPhase)
                : "not selected"}
              .
            </p>
          )}
          {c.candidateStatus === "disqualified" && c.disqualificationReason && (
            <Reason>Disqualified: {c.disqualificationReason}</Reason>
          )}
        </div>
      </Hero>
      {canEditPhoto && c.id && (
        <AvatarEditorDialog
          candidateId={c.id}
          candidateName={c.name}
          currentPhoto={c.photo}
          open={editingPhoto}
          onOpenChange={setEditingPhoto}
        />
      )}
      {canMessage && (
        <MessageParticipantDialog
          participantId={c.applicantId}
          participantName={c.name}
          open={messaging}
          onOpenChange={setMessaging}
        />
      )}
      {canSubmitForApplicant && (
        <ConfirmDialog
          open={confirmingSubmit}
          onOpenChange={(open) => {
            setConfirmingSubmit(open);
            if (!open) setSkipChecks(false);
          }}
          title="Submit this application?"
          description={`This submits ${c.name}'s application exactly as if they'd clicked submit themselves — using whatever they've filled in so far. They'll get the same confirmation email. This can't be undone.`}
          confirmLabel={skipChecks ? "Submit anyway" : "Submit application"}
          destructive={skipChecks}
          loading={submitForApplicant.isPending}
          onConfirm={() =>
            submitForApplicant.mutate(
              { skipCompletenessCheck: skipChecks },
              {
                onSuccess: () => {
                  toast.success(`${c.name}'s application was submitted.`);
                  setConfirmingSubmit(false);
                  setSkipChecks(false);
                },
                onError: (error) =>
                  toast.error(
                    friendlyMessage(
                      error,
                      "Couldn't submit this application — try again.",
                    ),
                  ),
              },
            )
          }
        >
          <SkipChecksLabel>
            <Checkbox
              checked={skipChecks}
              onCheckedChange={(checked) => setSkipChecks(checked === true)}
            />
            <span>
              <strong>Skip required-fields &amp; declarations check.</strong>{" "}
              Submits even if required fields, documents, or the identity /
              accuracy / terms declarations are missing — use only when you're
              deliberately pushing through an incomplete application. Nothing is
              filled in on the applicant's behalf; it just stops them being
              blocked.
            </span>
          </SkipChecksLabel>
        </ConfirmDialog>
      )}

      {canDeactivate && (
        <ConfirmDialog
          open={confirmingActive}
          onOpenChange={setConfirmingActive}
          title={
            c.active ? "Deactivate this account?" : "Reactivate this account?"
          }
          description={
            c.active
              ? `${c.name} will no longer be able to log in. Their application and data are kept as-is, and this can be undone at any time.`
              : `${c.name} will be able to log in again.`
          }
          destructive={c.active}
          confirmLabel={c.active ? "Deactivate" : "Reactivate"}
          loading={setActive.isPending}
          onConfirm={() =>
            setActive.mutate(
              { id: c.applicantId, active: !c.active },
              {
                onSuccess: () => {
                  toast.success(
                    c.active ? "Account deactivated" : "Account reactivated",
                  );
                  setConfirmingActive(false);
                },
                onError: (error) =>
                  toast.error(
                    friendlyMessage(
                      error,
                      "Couldn't update this account — try again.",
                    ),
                  ),
              },
            )
          }
        />
      )}

      {canDelete && (
        <ConfirmDialog
          open={confirmingDelete}
          onOpenChange={setConfirmingDelete}
          title="Delete this participant?"
          description={`${c.name}'s account, application and documents will be permanently deleted. This can't be undone. If they have judging scores on record, delete a judged candidate by deactivating instead.`}
          destructive
          confirmLabel="Delete"
          loading={deleteApplicant.isPending}
          onConfirm={() =>
            deleteApplicant.mutate(c.applicantId, {
              onSuccess: () => {
                toast.success(`${c.name} was deleted.`);
                navigate(backTo);
              },
              onError: (error) =>
                toast.error(
                  friendlyMessage(
                    error,
                    "Couldn't delete this participant — try again.",
                  ),
                ),
            })
          }
        />
      )}

      <Tabs
        tabs={tabs}
        value={tab}
        onChange={(t) =>
          setParams(t === "overview" ? {} : { tab: t }, { replace: true })
        }
      />

      {tab === "overview" && <OverviewTab candidate={c} />}
      {tab === "application" && (
        <ApplicationTab
          candidate={c}
          editAction={
            canEdit
              ? (section) => (
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`Edit ${section}`}
                    onClick={() => setEditing(section as SectionId)}
                  >
                    <Pencil size={14} /> Edit
                  </Button>
                )
              : undefined
          }
        />
      )}
      {tab === "documents" && (
        <DocumentsTab
          candidate={c}
          actions={
            canEdit
              ? (slot, url) => (
                  <Button
                    size="sm"
                    variant={url ? "outline" : "default"}
                    onClick={() => setUploading(slot)}
                  >
                    <UploadCloud size={14} /> {url ? "Replace" : "Upload"}
                  </Button>
                )
              : undefined
          }
        />
      )}
      {tab === "activity" && c.id && <ActivityTab candidateId={c.id} />}
      {tab === "scores" && c.id && <ScoresTab applicationId={c.id} />}
      <EditSectionDialog
        candidate={c}
        section={editing}
        onClose={() => setEditing(null)}
      />
      <UploadDocumentDialog
        candidate={c}
        slot={uploading}
        onClose={() => setUploading(null)}
      />
      {tab === "profile" && (
        // Keyed so the editor's local form state resets per candidate.
        <CandidateProfilePanel
          key={c.applicantId}
          candidate={c}
          editable={can("candidates.editPublicProfile")}
        />
      )}
    </>
  );
}
