import type { Lga, SenatorialDistrict } from "@/lib/constants";
import type { Role } from "@/lib/rbac";
import type { CandidateStage, PhaseId } from "@/lib/phases";

export type { CandidateStage };

export type CandidateStatus =
  "active" | "advanced" | "eliminated" | "disqualified" | "winner";

export interface CandidateVideo {
  title: string;
  youtubeUrl: string;
}

export type ApplicationStatus = "draft" | "submitted";

// The 4 application file slots an admin may replace (never "avatar" — that
// comes from the verified NIN identity and is locked everywhere). Named
// exactly as the backend names them (configurations/cloudinary.ts PhotoField).
export type DocumentField =
  "certificateOfOrigin" | "fullImage" | "fullImage2" | "videoPitch";

/**
 * Mirrors exactly what GET /admin/contestants/:id (serializeCandidateForViewer)
 * returns — a flat, already-redacted record, not the backend's raw User +
 * Application tables. Fields below `candidates.view`'s base tier are
 * optional: Media only ever gets the base fields; `details`-tier fields
 * require `candidates.viewDetails`; `identity`-tier fields require
 * `candidates.viewIdentity`. See admin/helpers/candidate.helpers.ts.
 *
 * This list is always submitted-only, so `id`/`status` are never null here
 * — contrast with features/participants' `Participant`, the wider version
 * of this same shape returned by GET /admin/participants/:id, which can be
 * a draft or have no application at all yet.
 */
export interface Candidate {
  // ── Base tier (candidates.view — every role that can see candidates at all)
  id: string;
  applicantId: string;
  name: string;
  // A disabled account can't log in — see admin/applicants' deactivate
  // action, available from the unified participant detail page and the
  // Candidates/Applicants/Contestants list tabs alike.
  active: boolean;
  photo: string | null;
  lga: Lga | null;
  // The LGA they represent in the competition (their own unless changed).
  representingLga?: string | null;
  senatorialDistrict?: SenatorialDistrict;
  status: ApplicationStatus;
  referenceCode: string | null;
  submittedAt: string | null; // ISO
  bio: string | null;
  additionalPhotos: string[];
  additionalVideos: CandidateVideo[];
  voteCount: number;
  // A contestant only ever sits in one judging-panel group for as long as
  // they're competing (see backend Group.ts) — null until they're added to
  // one. Only present on GET /admin/contestants (list), not the single-
  // contestant fetch.
  groupId?: string | null;
  groupName?: string | null;
  // Judges only: whether this candidate is in one of their own groups.
  inMyGroup?: boolean;
  // NIN identity check passed. Sent to judges for their own group only.
  identityVerified?: boolean;

  // ── Details tier (candidates.viewDetails — Judge/Admin/Super Admin)
  stage?: CandidateStage | null;
  phase?: PhaseId | null;
  candidateStatus?: CandidateStatus | null;
  disqualificationReason?: string | null;
  eliminatedAtPhase?: PhaseId | null;
  disqualifiedAtPhase?: PhaseId | null;
  middleName?: string | null;
  gender?: "male" | "female" | null;
  dateOfBirth?: string | null;
  email?: string | null;
  phone?: string | null;
  maritalStatus?: string | null;
  socialMedia?: string | null;
  nextOfKin?: string | null;
  nextOfKinPhone?: string | null;
  nextOfKinRelationship?: string | null;
  village?: string | null;
  residenceState?: string | null;
  city?: string | null;
  address?: string | null;
  education?: string | null;
  educationOther?: string | null;
  institution?: string | null;
  institutionOther?: string | null;
  occupation?: string | null;
  occupationOther?: string | null;
  talents?: string | null;
  languages?: string | null;
  initiative?: string | null;
  why?: string | null;
  certificateOfOriginUrl?: string | null;
  fullImageUrl?: string | null;
  fullImageUrl2?: string | null;
  videoPitchUrl?: string | null;
  // VIN is optional and verified in the background after submission, never
  // blocking it — the outcome, and the VIN as entered, are both a judging
  // signal, so (unlike the separately-confirmed `vin` below) they're in the
  // details tier, available to Judge too. null here means "no
  // VIN was given at all", distinct from isVinVerified: false ("given but
  // failed") or null ("given, not checked yet").
  isVinVerified?: boolean | null;
  vinVerificationFailedReason?: string | null;
  draftVin?: string | null;

  // ── Identity tier (candidates.viewIdentity — Admin/Super Admin only)
  nin?: string | null;
  // The separately-confirmed VIN an applicant now *owns*, set only once
  // verification actually succeeds — distinct from draftVin above, which
  // is visible (and may be the only one that ever exists) regardless.
  vin?: string | null;
}

export const DOCUMENT_URL_FIELDS: Record<DocumentField, keyof Candidate> = {
  certificateOfOrigin: "certificateOfOriginUrl",
  fullImage: "fullImageUrl",
  fullImage2: "fullImageUrl2",
  videoPitch: "videoPitchUrl",
};

export type PublicProfileUpdate = Pick<
  Candidate,
  "bio" | "additionalPhotos" | "additionalVideos"
>;

// One line in a candidate's own Activity tab (GET /admin/activity/candidate/:id).
export interface CandidateEvent {
  id: string;
  at: string; // ISO
  actorId: string | null;
  actorName: string;
  actorRole?: Role | null;
  summary: string;
}

export const STAGE_LABELS: Record<CandidateStage, string> = {
  auditions: "Auditions",
  grand_finale: "Grand Finale",
};

export const STATUS_LABELS: Record<CandidateStatus, string> = {
  active: "Active",
  advanced: "Advanced",
  eliminated: "Eliminated",
  disqualified: "Disqualified",
  winner: "Winner",
};
