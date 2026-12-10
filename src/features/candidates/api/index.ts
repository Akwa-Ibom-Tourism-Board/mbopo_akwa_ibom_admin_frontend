import { request, downloadFile } from "@/lib/http";
import {
  uploadCandidateDocument as uploadDocumentToCloudinary,
  uploadContestantAvatar,
} from "@/lib/cloudinary";
import { LGA_TO_DISTRICT } from "@/lib/constants";
import type { PageMeta } from "@/shared/types/pagination";
import { sectionSchemas, type SectionId } from "../schemas";
import type {
  Candidate,
  CandidateEvent,
  DocumentField,
  PublicProfileUpdate,
} from "../types";

export interface CandidateListQuery {
  search?: string;
  lga?: string;
  district?: string;
  phase?: string;
  candidateStatus?: string;
  page?: number;
  limit?: number;
  // Judges only: "all" lists every submitted candidate, not just their group.
  scope?: "group" | "all";
}

export async function getCandidates(
  query: CandidateListQuery = {},
): Promise<{ contestants: Candidate[]; meta: PageMeta }> {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.lga) params.set("lga", query.lga);
  if (query.district) params.set("district", query.district);
  if (query.phase) params.set("phase", query.phase);
  if (query.candidateStatus) {
    params.set("candidateStatus", query.candidateStatus);
  }
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));
  if (query.scope) params.set("scope", query.scope);
  const qs = params.toString();
  return request(`/admin/contestants${qs ? `?${qs}` : ""}`);
}

export interface CandidateStats {
  total: number;
  active: number;
  withoutBio: number;
  totalVotes: number;
  byLga: Record<string, number>;
}

// Dashboard aggregates, computed server-side — never pull every contestant
// into the client just to add them up (the same reasoning behind paginating
// the Contestants list itself).
export async function getCandidateStats(): Promise<CandidateStats> {
  return request("/admin/contestants/stats");
}

export async function getCandidate(id: string): Promise<Candidate | null> {
  try {
    return await request<Candidate>(`/admin/contestants/${id}`);
  } catch {
    return null;
  }
}

export async function updateCandidateProfile(
  id: string,
  update: PublicProfileUpdate,
): Promise<Candidate> {
  return request<Candidate>(`/admin/contestants/${id}/profile`, {
    method: "PATCH",
    body: JSON.stringify(update),
  });
}

export async function retryVinVerification(id: string): Promise<Candidate> {
  return request<Candidate>(`/admin/contestants/${id}/retry-vin-verification`, {
    method: "POST",
  });
}

// Doesn't touch isVinVerified itself — just the explanatory note next to
// it (see the backend's set-vin-reason.service.ts). Pass null to clear it.
export async function setVinReason(
  id: string,
  reason: string | null,
): Promise<Candidate> {
  return request<Candidate>(`/admin/contestants/${id}/vin-reason`, {
    method: "PATCH",
    body: JSON.stringify({ reason }),
  });
}

// Every submitted contestant whose VIN isn't a confirmed match — no VIN at
// all, one that failed, or one that hasn't been checked yet.
export async function exportUnverifiedVins(): Promise<void> {
  return downloadFile(
    "/admin/contestants/export-unverified-vin",
    "mbopo-unverified-vins.xlsx",
  );
}

// The mirror image — every submitted contestant whose VIN is a confirmed
// match.
export async function exportVerifiedVins(): Promise<void> {
  return downloadFile(
    "/admin/contestants/export-verified-vin",
    "mbopo-verified-vins.xlsx",
  );
}

export async function getCandidateEvents(
  id: string,
): Promise<CandidateEvent[]> {
  return request<CandidateEvent[]>(`/admin/activity/candidate/${id}`);
}

// Section field names in this app's forms don't all match the backend's
// Application column names 1:1 — translated here so the backend only ever
// sees its own field names. "ward" has no backend column (legacy, unused —
// see the registration rework) so it's dropped rather than sent.
function toBackendPayload(section: SectionId, values: Record<string, unknown>) {
  const {
    ward: _ward,
    lga,
    ...rest
  } = values as Record<string, unknown> & {
    ward?: unknown;
    lga?: string;
  };
  return lga !== undefined ? { ...rest, localGovernment: lga } : rest;
}

export async function updateCandidateDetails(
  id: string,
  section: SectionId,
  raw: Record<string, unknown>,
): Promise<Candidate> {
  const parsed = sectionSchemas[section].safeParse(raw);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid details");
  }
  const values = { ...(parsed.data as Record<string, string | undefined>) };
  if (section === "work") {
    if (values.education !== "Other") values.educationOther = undefined;
    if (values.institution !== "Other") values.institutionOther = undefined;
    if (values.occupation !== "Other") values.occupationOther = undefined;
  }
  return request<Candidate>(`/admin/contestants/${id}/details`, {
    method: "PATCH",
    body: JSON.stringify(toBackendPayload(section, values)),
  });
}

export interface UploadProgress {
  onProgress?: (percent: number) => void;
}

// Signs, uploads straight to Cloudinary, then saves the result — see
// lib/cloudinary.ts's uploadCandidateDocument for the signed-upload half
// of this (POST /admin/contestants/:id/document-signature).
export async function uploadCandidateDocument(
  id: string,
  field: DocumentField,
  file: File,
  options: UploadProgress = {},
): Promise<Candidate> {
  const { url, publicId } = await uploadDocumentToCloudinary(
    id,
    field,
    file,
    options,
  );
  return request<Candidate>(`/admin/contestants/${id}/document`, {
    method: "PATCH",
    body: JSON.stringify({ field, url, publicId }),
  });
}

// Used by EditSectionDialog's live preview of how the LGA change would
// also move the senatorial district — purely local derivation, no request.
export function deriveSenatorialDistrict(lga: string): string | undefined {
  return LGA_TO_DISTRICT[lga as keyof typeof LGA_TO_DISTRICT];
}

// Admin / Super Admin: replace a contestant's profile photo. The image goes
// straight to Cloudinary; only its reference is saved here.
export async function changeContestantAvatar(
  id: string,
  image: Blob,
  onProgress?: (percent: number) => void,
): Promise<{ photo: string }> {
  const uploaded = await uploadContestantAvatar(id, image, { onProgress });
  return request<{ photo: string }>(`/admin/contestants/${id}/avatar`, {
    method: "PATCH",
    body: JSON.stringify({ url: uploaded.url, publicId: uploaded.publicId }),
  });
}

// The local government each contestant represents (one or many at once).
export async function setRepresentingLga(
  items: { id: string; lga: string }[],
): Promise<{ changed: number }> {
  return request<{ changed: number }>("/admin/contestants/representing-lga", {
    method: "PATCH",
    body: JSON.stringify({ items }),
  });
}
