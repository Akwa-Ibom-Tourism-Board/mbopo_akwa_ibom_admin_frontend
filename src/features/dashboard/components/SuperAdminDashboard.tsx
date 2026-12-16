import {
  Activity,
  LifeBuoy,
  Newspaper,
  Handshake,
  CalendarClock,
  UserCog,
  Users,
} from "lucide-react";
import { PageHeader } from "@/shared/components";
import { useCandidateStats } from "@/features/candidates/api/hooks";
import { useComplaints } from "@/features/complaints";
import { useUsers } from "@/features/users";
import { VOTING_STATUS_LABEL } from "@/features/voting-content/types";
import { useVotingSettings } from "@/features/voting-content/api/hooks";
import { formatNumber } from "@/lib/formatting";
import { count, useCurrentStage, useRecentActivity } from "../hooks";
import {
  ActivityList,
  NoteBox,
  QuickLinks,
  Section,
  StatGrid,
  StatTile,
} from "./DashboardParts";
import { CandidatesByLgaChart } from "./CandidatesByLgaChart";
import { useParticipantsCount } from "@/features/participants/api/hooks";
import { ParticipantsBreakdownChart } from "./ParticipantsBreakdownChart";

export function SuperAdminDashboard() {
  const stats = useCandidateStats().data;
  const users = useUsers().data;
  const open = useComplaints({ status: "open", limit: 1 }).data?.meta.total;
  const voting = useVotingSettings().data;
  const activity = useRecentActivity();
  const stage = useCurrentStage();
  const counts = useParticipantsCount().data;

  const votes = stats?.totalVotes;
  return (
    <>
      <PageHeader
        title="Super Admin overview"
        description="Full control of staff accounts and the voting platform."
      />
      <StatGrid>
        <StatTile
          label="Current stage"
          value={stage?.title ?? "—"}
          hint={
            stage?.status === "open"
              ? stage.resultsSubmitted
                ? "Results submitted — ready to close"
                : "Open for judging"
              : stage?.status === "pending"
                ? "Waiting to be opened"
                : undefined
          }
        />
        <StatTile
          label="Active staff accounts"
          value={count(
            users?.filter((u) => u.active && u.role !== "super_admin").length,
          )}
          hint="All roles except Super Admin"
        />
        <StatTile label="Candidates" value={count(stats?.total)} />
        <StatTile
          label="Votes cast"
          value={votes == null ? "—" : formatNumber(votes)}
        />
        <StatTile
          label="Public voting"
          value={voting ? VOTING_STATUS_LABEL[voting.status] : "—"}
        />
      </StatGrid>

      <Section title="">
        <CandidatesByLgaChart byLga={stats?.byLga} />
      </Section>

      <Section title="">
        <ParticipantsBreakdownChart counts={counts} />
      </Section>

      <Section title="Manage">
        <QuickLinks
          links={[
            {
              to: "/users",
              title: "Users",
              text: "Create and deactivate Admin, Media, Judges, Customer Service.",
              icon: UserCog,
            },
            {
              to: "/voting/settings",
              title: "Voting settings",
              text: "Set when voting opens and closes.",
              icon: CalendarClock,
            },
            {
              to: "/voting/picture-news",
              title: "Picture news",
              text: "Posts shown on the voting site.",
              icon: Newspaper,
            },
            {
              to: "/voting/sponsors",
              title: "Sponsors",
              text: "Sponsor cards on the voting site.",
              icon: Handshake,
            },
            {
              to: "/participants/contestants",
              title: "Contestants",
              text: "Records and public profiles.",
              icon: Users,
            },
            {
              to: "/messages",
              title: "Messages",
              text: `${count(open)} open — oversight and reassignment.`,
              icon: LifeBuoy,
            },
            {
              to: "/activity-log",
              title: "Event tracker",
              text: "Who did what, and when.",
              icon: Activity,
            },
          ]}
        />
      </Section>

      <Section title="Recent activity">
        <ActivityList items={activity} />
      </Section>

      <NoteBox>
        Live judge scores and the leaderboard are visible to Judges only — not
        even Super Admin. You can see that a candidate advanced or was
        disqualified, and who decided, in the activity log.
      </NoteBox>
    </>
  );
}
