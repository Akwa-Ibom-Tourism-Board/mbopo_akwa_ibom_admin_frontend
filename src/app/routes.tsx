import { Navigate, Route, Routes } from "react-router-dom";
import { LoginPage } from "@/features/auth";
import {
  ParticipantDetailPage,
  ParticipantsPage,
} from "@/features/participants";
import { ActivityLogPage } from "@/features/activity-log";
import { NotificationsPage } from "@/features/notifications";
import { ComplaintDetailPage, ComplaintsPage } from "@/features/complaints";
import { DashboardPage } from "@/features/dashboard";
import { SettingsPage } from "@/features/settings";
import { BulkAddUsersPage, UsersPage } from "@/features/users";
import {
  PictureNewsAdminPage,
  VotingSettingsPage,
  SponsorsAdminPage,
} from "@/features/voting-content";
import {
  CandidateScoringPage,
  LeaderboardPage,
  MyGroupPage,
  ScoreEntryPage,
} from "@/features/judging";
import { StagePage } from "@/features/stages";
import { GroupDetailPage, GroupsPage } from "@/features/groups";
import { JudgingRedirect } from "./JudgingRedirect";
import { AdminShell } from "@/shared/components";
import { NotFoundPage } from "./NotFoundPage";
import { RequireAuth, RoleGuard } from "./RoleGuard";

// Every protected route sits under RequireAuth (signed in) and, where the
// route table in BUILD_ME.md §10 restricts it, a RoleGuard capability check.
// Front-end only — the backend must enforce the same rules itself.
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      <Route element={<RequireAuth />}>
        <Route element={<AdminShell />}>
          <Route path="/dashboard" element={<DashboardPage />} />

          {/* No RoleGuard — every signed-in role manages their own password here. */}
          <Route path="/settings" element={<SettingsPage />} />

          <Route element={<RoleGuard capability="participants.view" />}>
            {/* The three tabs are literal paths (not a :tab param) so they
                rank above /participants/:id in React Router's matching —
                otherwise "candidates"/"applicants"/"contestants" would be
                ambiguous with a real participant id at the same depth. */}
            <Route path="/participants" element={<ParticipantsPage />} />
            <Route
              path="/participants/candidates"
              element={<ParticipantsPage />}
            />
            <Route
              path="/participants/applicants"
              element={<ParticipantsPage />}
            />
            <Route
              path="/participants/contestants"
              element={<ParticipantsPage />}
            />
            <Route
              path="/participants/:id"
              element={<ParticipantDetailPage />}
            />
            {/* The same page, reached from a stage list: "back" returns to
                that stage instead of the participants list. */}
            <Route
              path="/stages/:phaseId/participants/:id"
              element={<ParticipantDetailPage />}
            />
          </Route>

          <Route element={<RoleGuard capability="stages.view" />}>
            <Route path="/stages/:phaseId" element={<StagePage />} />
          </Route>

          <Route element={<RoleGuard capability="scores.enter" />}>
            <Route path="/scores/enter" element={<ScoreEntryPage />} />
          </Route>
          <Route element={<RoleGuard capability="judging.access" />}>
            <Route path="/judging/my-group" element={<MyGroupPage />} />
            <Route
              path="/judging/my-group/:candidateId"
              element={<CandidateScoringPage mode="video" />}
            />
            <Route path="/judging" element={<JudgingRedirect />} />
            <Route
              path="/judging/:candidateId/score"
              element={<CandidateScoringPage />}
            />
          </Route>
          <Route element={<RoleGuard capability="judging.leaderboard" />}>
            <Route path="/judging/leaderboard" element={<LeaderboardPage />} />
          </Route>

          <Route element={<RoleGuard capability="voting.settings" />}>
            <Route path="/voting/settings" element={<VotingSettingsPage />} />
          </Route>
          <Route element={<RoleGuard capability="voting.news" />}>
            <Route
              path="/voting/picture-news"
              element={<PictureNewsAdminPage />}
            />
          </Route>
          <Route element={<RoleGuard capability="voting.sponsors" />}>
            <Route path="/voting/sponsors" element={<SponsorsAdminPage />} />
          </Route>

          <Route element={<RoleGuard capability="users.manage" />}>
            <Route path="/users" element={<UsersPage />} />
            <Route path="/users/bulk" element={<BulkAddUsersPage />} />
          </Route>

          <Route element={<RoleGuard capability="groups.manage" />}>
            <Route path="/groups" element={<GroupsPage />} />
            <Route path="/groups/:id" element={<GroupDetailPage />} />
          </Route>

          <Route element={<RoleGuard capability="complaints.view" />}>
            <Route path="/messages" element={<ComplaintsPage />} />
            <Route path="/messages/:id" element={<ComplaintDetailPage />} />
          </Route>

          <Route element={<RoleGuard capability="notifications.send" />}>
            <Route path="/notifications" element={<NotificationsPage />} />
          </Route>
          <Route element={<RoleGuard capability="activity.view" />}>
            <Route path="/activity-log" element={<ActivityLogPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
