import { useAuth } from "@/features/auth/hooks/useAuth";

/*
 * ⚠️  FRONTEND-ONLY PERMISSION CHECKS — NOT REAL ACCESS CONTROL.
 *
 * Everything in this file decides what the UI *shows*: which routes render,
 * which nav items and buttons appear. It does nothing to stop a direct API
 * call. When the real backend is wired up, every rule below must be enforced
 * again, independently, server-side. Do not treat this as security.
 */

export type Role =
  "super_admin" | "admin" | "media" | "judge" | "customer_service";

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  media: "Media",
  judge: "Judge",
  customer_service: "Customer Service",
};

export type Capability =
  // Applicants — every registered account, from sign-up, regardless of
  // whether they ever finish. Customer Service can see but not manage.
  | "applicants.view"
  | "applicants.manage"
  // Hard-deleting a participant account entirely — Super Admin only, unlike
  // deactivate/reactivate (shared with Admin via "applicants.manage").
  | "applicants.delete"
  // The unified Participants view (features/participants) — one detail page
  // reachable from the Candidates/Applicants/Contestants tabs alike. Gates
  // the sidebar entry and the /participants route; a Judge/Media viewer is
  // additionally refused (server-side) any record that isn't a submitted
  // Contestant.
  | "participants.view"
  // Start a direct email conversation with a participant from their unified
  // detail page — same roster as complaints.respond.
  | "participants.message"
  // Candidates
  | "candidates.view"
  | "candidates.editPublicProfile"
  // Admin / Super Admin only: see the full NIN/VIN (everyone else sees them
  // masked), edit an applicant's details and upload or replace documents.
  | "candidates.viewIdentity"
  // Everything about a candidate beyond their name: stage, status, location,
  // application, documents. Media deliberately does NOT have this — they see
  // names and work only on public profiles.
  | "candidates.viewDetails"
  // The stages of elimination: their pages, candidates in them, status.
  | "stages.view"
  | "candidates.editDetails"
  // Admin / Super Admin: a candidate's own activity history.
  | "candidates.viewActivity"
  // Re-run VIN verification in the background (e.g. after a DVP outage) —
  // granted to whoever can already see the outcome (viewDetails), not just
  // editDetails, since it isn't an edit to the application itself.
  | "candidates.retryVinVerification"
  // Judging — Judges only. Deliberately granted to no other role, including
  // Super Admin: nobody outside the panel sees live scores. "results.submit"
  // (deciding who goes through) is also a Judge power — there's no Head
  // Judge any more; opening/closing the stage itself is Admin/Super Admin
  // only (see stages.open/stages.close below).
  | "judging.access"
  | "judging.score"
  | "judging.decide"
  | "judging.leaderboard"
  // Submitting a stage's results (who goes through): any Judge once every
  // judge has voted, or the Super Admin at any time. Nobody — the Super
  // Admin included — can edit or enter a judge's scores.
  | "results.submit"
  | "results.submitAnytime"
  // Admin / Super Admin choose who goes through when closing Auditions.
  | "results.decideAuditions"
  // Entering Auditions score sheets on a judge's behalf.
  | "scores.enter"
  // Closing a stage: Admin/Super Admin only, once results are submitted;
  // the Super Admin can also submit + close in one go, whenever.
  | "stages.close"
  // Admin / Super Admin only: open the next stage (Auditions, each Grand
  // Finale round). Judges can submit results but never open or close a
  // stage themselves.
  | "stages.open"
  // Super Admin only: reopen ANY closed stage (later stages go back to
  // "not opened yet", their scores kept).
  // Admin can only reopen the most recently closed one.
  | "stages.reopenAny"
  // Super Admin only: wipe a stage's own scores back to null and leave it
  // "not opened yet" — opening it again behaves exactly like the first
  // time. More destructive than reopenAny (which keeps the stage's own
  // scores), so it isn't bundled into that capability.
  | "stages.reset"
  // Read-only view of judges' submitted scores — Admin/Super Admin.
  | "scores.view"
  // Voting platform
  | "voting.settings"
  | "voting.news"
  | "voting.sponsors"
  // Users — "manage" is create/edit/activate/reset-password, shared with
  // Admin; "delete" is Super Admin only.
  | "users.manage"
  | "users.delete"
  // Complaints
  | "complaints.view"
  | "complaints.respond"
  | "complaints.reassign"
  // Audit trail
  | "activity.view"
  // Platform-wide registration open/closed toggle (Super Admin/Admin only).
  | "registration.manage"
  // Judge groups: who's assigned to which judging panel. Super Admin/Admin
  // only — judges never manage their own assignments, only see the effect
  // of them.
  | "groups.manage"
  // Sending in-app notifications (optionally emailed) to participants.
  | "notifications.send";

const ALL_ROLES: Role[] = [
  "super_admin",
  "admin",
  "media",
  "judge",
  "customer_service",
];

// The permission matrix (BUILD_ME.md §3) as data: capability -> roles.
export const PERMISSIONS: Record<Capability, readonly Role[]> = {
  "applicants.view": ["super_admin", "admin", "customer_service"],
  "applicants.manage": ["super_admin", "admin"],
  "applicants.delete": ["super_admin"],

  "participants.view": [
    "super_admin",
    "admin",
    "customer_service",
    "media",
    "judge",
  ],
  "participants.message": ["super_admin", "admin", "customer_service"],

  "candidates.view": ["super_admin", "admin", "media", "judge"],
  "candidates.editPublicProfile": ["super_admin", "admin", "media"],
  "candidates.viewIdentity": ["super_admin", "admin"],
  // Customer Service gained this alongside the unified Participants view —
  // they need the full application (not just name/photo) to follow up with
  // someone before the deadline, same reason they already hold
  // applicants.view. They still never get viewIdentity (raw NIN/VIN).
  "candidates.viewDetails": [
    "super_admin",
    "admin",
    "judge",
    "customer_service",
  ],
  "stages.view": ["super_admin", "admin", "judge"],
  "candidates.editDetails": ["super_admin", "admin"],
  "candidates.viewActivity": ["super_admin", "admin"],
  "candidates.retryVinVerification": ["super_admin", "admin", "judge"],

  "judging.access": ["judge"],
  "judging.score": ["judge"],
  "judging.decide": ["judge"],
  "judging.leaderboard": ["judge"],
  "results.submit": ["judge", "super_admin"],
  "results.submitAnytime": ["super_admin"],
  "results.decideAuditions": ["admin", "super_admin"],
  "scores.enter": ["admin", "super_admin"],
  "stages.close": ["admin", "super_admin"],

  "stages.open": ["super_admin", "admin"],
  "stages.reopenAny": ["super_admin"],
  "stages.reset": ["super_admin"],
  "scores.view": ["super_admin", "admin"],

  "voting.settings": ["super_admin", "admin"],
  "voting.news": ["super_admin", "admin", "media"],
  "voting.sponsors": ["super_admin", "admin", "media"],

  "users.manage": ["super_admin", "admin"],
  "users.delete": ["super_admin"],

  "complaints.view": ["super_admin", "admin", "customer_service"],
  "complaints.respond": ["super_admin", "admin", "customer_service"],
  "complaints.reassign": ["super_admin", "admin"],

  "activity.view": ["super_admin", "admin"],
  "registration.manage": ["super_admin", "admin"],
  "groups.manage": ["super_admin", "admin"],
  "notifications.send": ["super_admin", "admin"],
};

// Which roles a given role may create/edit/deactivate. "super_admin" is never
// listed as a target — it can't be created through this app, by anyone.
export const ASSIGNABLE_ROLES: Record<Role, readonly Role[]> = {
  super_admin: ["admin", "media", "judge", "customer_service"],
  admin: ["media", "judge", "customer_service"],
  media: [],
  judge: [],
  customer_service: [],
};

// Kept as a named predicate (rather than inlined at call sites) since it
// used to cover two roles (Judge, Head Judge) and several call sites still
// read naturally as "is this a judging-panel role" — now just Judge.
export const isJudgeRole = (role: Role | null | undefined) => role === "judge";

export function can(role: Role | null | undefined, capability: Capability) {
  return !!role && PERMISSIONS[capability].includes(role);
}

export function canAssignRole(actor: Role | null | undefined, target: Role) {
  return !!actor && ASSIGNABLE_ROLES[actor].includes(target);
}

export function useCan() {
  const { role } = useAuth();
  return (capability: Capability) => can(role, capability);
}

export { ALL_ROLES };
