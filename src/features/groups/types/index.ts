// Mirrors the backend's admin/groups/services/*.ts response shapes.

export interface GroupSummary {
  id: string;
  name: string;
  createdAt: string; // ISO
  judgeCount: number;
  judgeNames: string[];
  candidateCount: number;
}

export interface GroupJudgeMember {
  id: string;
  name: string;
  email: string;
  active: boolean;
}

export interface GroupCandidateMember {
  applicationId: string;
  name: string;
  photo: string | null;
  lga: string | null;
  senatorialDistrict: string | null;
  candidateStatus: string | null;
}

export interface GroupDetail {
  id: string;
  name: string;
  createdAt: string; // ISO
  judges: GroupJudgeMember[];
  candidates: GroupCandidateMember[];
}
