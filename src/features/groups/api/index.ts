import { request } from "@/lib/http";
import type { GroupDetail, GroupSummary } from "../types";

export async function getGroups(): Promise<GroupSummary[]> {
  return request<GroupSummary[]>("/admin/groups");
}

export async function getGroup(id: string): Promise<GroupDetail> {
  return request<GroupDetail>(`/admin/groups/${id}`);
}

export async function createGroup(name: string): Promise<GroupSummary> {
  return request<GroupSummary>("/admin/groups", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export async function renameGroup(id: string, name: string): Promise<void> {
  await request(`/admin/groups/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ name }),
  });
}

export async function deleteGroup(id: string): Promise<void> {
  await request(`/admin/groups/${id}`, { method: "DELETE" });
}

export async function addGroupJudge(
  id: string,
  judgeId: string,
): Promise<void> {
  await request(`/admin/groups/${id}/judges`, {
    method: "POST",
    body: JSON.stringify({ judgeId }),
  });
}

export async function removeGroupJudge(
  id: string,
  judgeId: string,
): Promise<void> {
  await request(`/admin/groups/${id}/judges/${judgeId}`, { method: "DELETE" });
}

export async function addGroupCandidates(
  id: string,
  applicationIds: string[],
): Promise<{
  added: number;
  blocked: { id: string; name: string; groupName: string }[];
}> {
  return request(`/admin/groups/${id}/candidates`, {
    method: "POST",
    body: JSON.stringify({ applicationIds }),
  });
}

export async function removeGroupCandidate(
  id: string,
  applicationId: string,
): Promise<void> {
  await request(`/admin/groups/${id}/candidates/${applicationId}`, {
    method: "DELETE",
  });
}
