import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addGroupCandidates,
  addGroupJudge,
  createGroup,
  deleteGroup,
  getGroup,
  getGroups,
  removeGroupCandidate,
  removeGroupJudge,
  renameGroup,
} from ".";

export const groupKeys = {
  all: ["groups"] as const,
  detail: (id: string) => ["groups", id] as const,
};

export const useGroups = () =>
  useQuery({ queryKey: groupKeys.all, queryFn: getGroups });

export const useGroup = (id: string | undefined) =>
  useQuery({
    queryKey: groupKeys.detail(id ?? ""),
    queryFn: () => getGroup(id!),
    enabled: !!id,
  });

export function useCreateGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => createGroup(name),
    onSuccess: () => qc.invalidateQueries({ queryKey: groupKeys.all }),
  });
}

export function useRenameGroup(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => renameGroup(id, name),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: groupKeys.all }),
        qc.invalidateQueries({ queryKey: groupKeys.detail(id) }),
      ]),
  });
}

export function useDeleteGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteGroup(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: groupKeys.all }),
  });
}

export function useAddGroupJudge(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (judgeId: string) => addGroupJudge(id, judgeId),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: groupKeys.detail(id) }),
        qc.invalidateQueries({ queryKey: groupKeys.all }),
      ]),
  });
}

export function useRemoveGroupJudge(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (judgeId: string) => removeGroupJudge(id, judgeId),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: groupKeys.detail(id) }),
        qc.invalidateQueries({ queryKey: groupKeys.all }),
      ]),
  });
}

export function useAddGroupCandidates(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (applicationIds: string[]) =>
      addGroupCandidates(id, applicationIds),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: groupKeys.detail(id) }),
        qc.invalidateQueries({ queryKey: groupKeys.all }),
      ]),
  });
}

export function useRemoveGroupCandidate(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (applicationId: string) =>
      removeGroupCandidate(id, applicationId),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: groupKeys.detail(id) }),
        qc.invalidateQueries({ queryKey: groupKeys.all }),
      ]),
  });
}
