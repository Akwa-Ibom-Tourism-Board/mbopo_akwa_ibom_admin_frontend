import {
  Activity,
  BellRing,
  Clapperboard,
  ClipboardPen,
  Crown,
  MapPin,
  LayoutDashboard,
  LifeBuoy,
  Newspaper,
  Handshake,
  Settings,
  Shuffle,
  CalendarClock,
  Trophy,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Capability } from "@/lib/rbac";
import { PHASES, phaseTitle, type PhaseId } from "@/lib/phases";

export interface NavItemConfig {
  // Parent items (the Grand Finale) have children and no page of their own.
  to?: string;
  label: string;
  // Topbar title when it differs from the label ("Grand Finale · Round 1").
  title?: string;
  icon?: LucideIcon;
  children?: NavItemConfig[];
  // Stage-of-elimination items show an "Open" pill while that stage is open.
  phaseId?: PhaseId;
  // Omitted = visible to every signed-in role.
  capability?: Capability;
}

export interface NavGroupConfig {
  label: string;
  items: NavItemConfig[];
}

// Single source for the sidebar *and* the topbar title. An item only renders
// for a role that holds its capability — and each route is separately
// protected by RoleGuard, so hiding a link is never the only barrier.
function stageItem(id: PhaseId, icon: LucideIcon | undefined): NavItemConfig {
  const p = PHASES.find((x) => x.id === id)!;
  return {
    to: p.path,
    label: p.label,
    title: phaseTitle(id),
    icon,
    phaseId: id,
    capability: "stages.view",
  };
}

export const NAV_GROUPS: NavGroupConfig[] = [
  {
    label: "Overview",
    items: [{ to: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Pageant",
    items: [
      {
        to: "/participants",
        label: "Participants",
        icon: Users,
        capability: "participants.view",
      },
      {
        to: "/judging/my-group",
        label: "My Group",
        title: "My Group · Profiles & Videos",
        icon: Clapperboard,
        capability: "judging.score",
      },
      {
        to: "/judging/leaderboard",
        label: "Leaderboard",
        icon: Trophy,
        capability: "judging.leaderboard",
      },
    ],
  },
  // The stages of elimination, in order. Everyone who can see candidates gets
  // a page per stage (the candidates in it, or an empty state); each page
  // adapts to the role — judges score, Admin / Super Admin open the stage.
  {
    label: "Stages",
    items: [
      stageItem("auditions", MapPin),
      {
        label: "Grand Finale",
        icon: Crown,
        capability: "stages.view",
        children: PHASES.filter((p) => p.group === "Grand Finale").map((p) =>
          stageItem(p.id, undefined),
        ),
      },
    ],
  },
  {
    label: "Scoring",
    items: [
      {
        to: "/scores/enter",
        label: "Enter Scores",
        title: "Enter Judges' Scores",
        icon: ClipboardPen,
        capability: "scores.enter",
      },
    ],
  },
  {
    label: "Voting platform",
    items: [
      {
        to: "/voting/settings",
        label: "Voting Settings",
        icon: CalendarClock,
        capability: "voting.settings",
      },
      {
        to: "/voting/picture-news",
        label: "Picture News",
        icon: Newspaper,
        capability: "voting.news",
      },
      {
        to: "/voting/sponsors",
        label: "Sponsors",
        icon: Handshake,
        capability: "voting.sponsors",
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        to: "/users",
        label: "Users",
        icon: UserCog,
        capability: "users.manage",
      },
      {
        to: "/groups",
        label: "Judge Groups",
        icon: Shuffle,
        capability: "groups.manage",
      },
      {
        to: "/notifications",
        label: "Notifications",
        icon: BellRing,
        capability: "notifications.send",
      },
      {
        to: "/activity-log",
        label: "Event Tracker",
        icon: Activity,
        capability: "activity.view",
      },
    ],
  },
  {
    label: "Support",
    items: [
      {
        to: "/messages",
        label: "Messages",
        icon: LifeBuoy,
        capability: "complaints.view",
      },
    ],
  },
  {
    label: "Account",
    // No capability — every signed-in role manages their own password.
    items: [{ to: "/settings", label: "Settings", icon: Settings }],
  },
];

// Every navigable page (children flattened in, parents without a page left out).
export const NAV_ITEMS: NavItemConfig[] = NAV_GROUPS.flatMap((g) =>
  g.items.flatMap((i) => [i, ...(i.children ?? [])]),
).filter((i) => i.to);

// Longest matching prefix wins, so /judging/leaderboard doesn't also light up
// /judging, and /candidates/:id still resolves to "Candidates".
export function matchNavItem(pathname: string) {
  return NAV_ITEMS.filter(
    (i) => pathname === i.to || pathname.startsWith(`${i.to}/`),
  ).sort((a, b) => b.to!.length - a.to!.length)[0];
}
