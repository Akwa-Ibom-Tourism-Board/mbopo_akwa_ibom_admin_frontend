import type { Role } from "@/lib/rbac";

// Must match the backend's ActivityCategory (admin/activity/ActivityLog.ts)
// exactly — an unknown category used to crash the tracker (no icon for it).
export type ActivityCategory =
  | "users"
  | "judging"
  | "voting"
  | "candidates"
  | "complaints"
  | "access"
  | "settings"
  | "groups"
  | "notifications";

export const ACTIVITY_CATEGORY_LABELS: Record<ActivityCategory, string> = {
  users: "Users",
  judging: "Judging decisions",
  voting: "Voting content",
  candidates: "Candidate profiles",
  complaints: "Messages",
  access: "Sign-ins",
  settings: "Settings",
  groups: "Judge groups",
  notifications: "Notifications sent",
};

export interface ActivityEntry {
  id: string;
  at: string; // ISO
  // Who did it — null for system events. The tracker groups entries by this.
  actorId: string | null;
  actorName: string;
  actorRole: Role | null;
  category: ActivityCategory;
  summary: string;
}

export interface ActivityPage {
  entries: ActivityEntry[];
  meta: { page: number; limit: number; total: number; totalPages: number };
  // Per-person count + latest entry, across everything (not just this page).
  people: { actorId: string; count: number; last: ActivityEntry | null }[];
}

export interface ActivityQuery {
  page?: number;
  limit?: number;
  category?: string;
  actorId?: string;
  search?: string;
}
