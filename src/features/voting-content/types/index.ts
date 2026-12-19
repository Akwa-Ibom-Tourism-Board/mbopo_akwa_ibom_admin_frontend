// Same shapes as mbopo_akwa_ibom_voting's PictureNewsItem /
// Sponsor so the voting site can read what this app writes. One addition:
// NewsPost.videoUrls, since Media attaches YouTube links to posts (§3, §7) —
// the voting site's type needs the same optional field when wired up.
export type VotingStatus = "unscheduled" | "upcoming" | "open" | "closed";

export const VOTING_STATUS_LABEL: Record<VotingStatus, string> = {
  unscheduled: "Not scheduled",
  upcoming: "Not yet open",
  open: "Open",
  closed: "Closed",
};

export interface VotingSchedule {
  opensAt: string | null; // ISO
  closesAt: string | null; // ISO
}

export type CodeChannel = "email" | "sms" | "both";

export const CODE_CHANNEL_LABEL: Record<CodeChannel, string> = {
  email: "Email only",
  sms: "Text message (SMS) only",
  both: "Email and text message",
};

export interface VotingSettings extends VotingSchedule {
  status: VotingStatus;
  codeChannel: CodeChannel;
  totalVotes: number;
}

export interface NewsPost {
  id: string;
  title: string;
  summary: string;
  coverImage: string;
  images?: string[];
  videoUrls?: string[];
  body: string[];
  publishedAt: string; // ISO
}

export interface Sponsor {
  id: string;
  name: string;
  logo: string;
  description: string;
  websiteUrl?: string;
}
