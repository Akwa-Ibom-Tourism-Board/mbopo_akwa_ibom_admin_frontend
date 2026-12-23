import { format } from "date-fns";

// Shape of GET /admin/voting-content/settings/report. Voters are anonymous:
// the system keeps only hashes, so there are no emails or numbers here.
export interface VotingReportData {
  status: "unscheduled" | "upcoming" | "open" | "closed";
  opensAt: string | null;
  closesAt: string | null;
  generatedAt: string;
  codeChannel: "email" | "sms" | "both";
  totalVotes: number;
  logTruncated: boolean;
  candidates: {
    id: string;
    name: string;
    photo: string | null;
    referenceCode: string | null;
    lga: string | null;
    votes: number;
  }[];
  votes: { candidateId: string; at: string }[];
}

export interface ResultRow {
  id: string;
  rank: number;
  name: string;
  photo: string | null;
  referenceCode: string;
  lga: string;
  votes: number;
  share: string;
}

export interface DayRow {
  day: string;
  votes: number;
  cumulative: number;
}

export interface LogRow {
  n: number;
  date: string;
  time: string;
  candidate: string;
}

// Parts of the document that can be included or left out.
export const SECTIONS = [
  { key: "summary", label: "Summary", hint: "Total votes and voting window" },
  {
    key: "results",
    label: "Results by candidate",
    hint: "Votes per candidate",
  },
  { key: "timeline", label: "Votes over time", hint: "Votes per day" },
  { key: "log", label: "Vote log", hint: "Every vote: when, and for whom" },
] as const;
export type SectionKey = (typeof SECTIONS)[number]["key"];
export const ALL_SECTIONS: SectionKey[] = SECTIONS.map((s) => s.key);

// Details that can be switched on or off. Candidate names, vote counts and
// the total number of votes are always included.
export const FIELDS = [
  { key: "window", label: "Voting window", section: "summary" },
  { key: "leader", label: "Leading candidate", section: "summary" },
  { key: "photo", label: "Photo", section: "results" },
  { key: "reference", label: "Reference", section: "results" },
  { key: "lga", label: "Representing LGA", section: "results" },
  { key: "share", label: "Share of votes", section: "results" },
  { key: "cumulative", label: "Running total", section: "timeline" },
  { key: "date", label: "Date", section: "log" },
  { key: "time", label: "Time", section: "log" },
  { key: "voted-for", label: "Voted for", section: "log" },
] as const;
export type FieldKey = (typeof FIELDS)[number]["key"];
export const ALL_FIELDS: FieldKey[] = FIELDS.map((f) => f.key);

const dayOf = (iso: string) => format(new Date(iso), "EEE d MMM yyyy");

export function buildReport(data: VotingReportData) {
  const sorted = [...data.candidates].sort(
    (a, b) => b.votes - a.votes || a.name.localeCompare(b.name),
  );
  const total = data.totalVotes;
  let lastVotes = -1;
  let lastRank = 0;
  const results: ResultRow[] = sorted.map((c, i) => {
    const rank = c.votes === lastVotes ? lastRank : i + 1;
    lastVotes = c.votes;
    lastRank = rank;
    return {
      id: c.id,
      rank,
      name: c.name || "—",
      photo: c.photo,
      referenceCode: c.referenceCode ?? "—",
      lga: c.lga ?? "—",
      votes: c.votes,
      share: total ? `${((c.votes / total) * 100).toFixed(1)}%` : "0.0%",
    };
  });
  const nameOf = new Map(data.candidates.map((c) => [c.id, c.name || "—"]));

  const perDay = new Map<string, number>();
  const log: LogRow[] = data.votes.map((v, i) => {
    perDay.set(dayOf(v.at), (perDay.get(dayOf(v.at)) ?? 0) + 1);
    return {
      n: i + 1,
      date: format(new Date(v.at), "d MMM yyyy"),
      time: format(new Date(v.at), "h:mm:ss a"),
      candidate: nameOf.get(v.candidateId) ?? "—",
    };
  });
  let running = 0;
  const days: DayRow[] = [...perDay.entries()].map(([day, votes]) => {
    running += votes;
    return { day, votes, cumulative: running };
  });

  const leaders = results.filter((r) => r.rank === 1 && r.votes > 0);
  return { results, days, log, leaders };
}

export const WINDOW_STATUS: Record<VotingReportData["status"], string> = {
  unscheduled: "Not scheduled",
  upcoming: "Not yet open",
  open: "Open",
  closed: "Closed",
};

export const fileStem = (title: string) =>
  `${
    title
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-") || "voting-report"
  }-${format(new Date(), "yyyy-MM-dd")}`;
