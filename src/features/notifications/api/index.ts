import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { request } from "@/lib/http";

// Mirrors the backend's admin/broadcasts module.
export type AudienceKind =
  | "all"
  | "submitted"
  | "drafts"
  | "not_started"
  | "status"
  | "groups"
  | "users";

export type CandidateStatus =
  "active" | "advanced" | "eliminated" | "disqualified" | "winner";

export interface Audience {
  kind: AudienceKind;
  statuses?: CandidateStatus[];
  groupIds?: string[];
  userIds?: string[];
}

export interface BroadcastEntry {
  id: string;
  title: string;
  body: string;
  audienceLabel: string;
  recipientCount: number;
  sendEmail: boolean;
  sentBy: string;
  createdAt: string;
}

export interface BroadcastPage {
  entries: BroadcastEntry[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export interface RecipientOption {
  id: string;
  name: string;
  email: string;
  applicationStatus: "not_started" | "draft" | "submitted";
  referenceCode: string | null;
}

const json = (body: unknown) => ({
  method: "POST",
  body: JSON.stringify(body),
});

export const useBroadcasts = (page: number) =>
  useQuery({
    queryKey: ["broadcasts", page],
    queryFn: () =>
      request<BroadcastPage>(`/admin/notifications?page=${page}&limit=10`),
    placeholderData: keepPreviousData,
  });

export const useAudiencePreview = (audience: Audience | null) =>
  useQuery({
    queryKey: ["broadcasts", "preview", audience],
    queryFn: () =>
      request<{ count: number; label: string }>(
        "/admin/notifications/preview",
        json({ audience }),
      ),
    enabled: !!audience,
    placeholderData: keepPreviousData,
  });

export const useRecipientSearch = (search: string) =>
  useQuery({
    queryKey: ["broadcasts", "recipients", search],
    queryFn: () =>
      request<{ users: RecipientOption[] }>(
        `/admin/notifications/recipients?search=${encodeURIComponent(search)}`,
      ),
    enabled: search.length >= 2,
    placeholderData: keepPreviousData,
  });

export function useSendBroadcast() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      title: string;
      body: string;
      audience: Audience;
      sendEmail: boolean;
    }) =>
      request<{ id: string; recipientCount: number }>(
        "/admin/notifications",
        json(input),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["broadcasts"] }),
  });
}
