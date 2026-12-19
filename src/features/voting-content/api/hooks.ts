import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteNewsPost,
  deleteSponsor,
  getNewsPosts,
  getSponsors,
  getVotingSettings,
  runVotingAction,
  saveCodeChannel,
  saveNewsPost,
  saveSponsor,
  saveVotingSettings,
} from ".";

const keys = {
  settings: ["voting-content", "settings"] as const,
  news: ["voting-content", "news"] as const,
  sponsors: ["voting-content", "sponsors"] as const,
};

function useMutate<A, R>(fn: (arg: A) => Promise<R>, key: readonly string[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
}

export const useVotingSettings = () =>
  useQuery({
    queryKey: keys.settings,
    queryFn: getVotingSettings,
    // Keeps the status and vote total current while the page is open.
    refetchInterval: 60_000,
  });
export const useSaveVotingSettings = () =>
  useMutate(saveVotingSettings, keys.settings);

export const useSaveCodeChannel = () =>
  useMutate(saveCodeChannel, keys.settings);

export const useVotingAction = () => useMutate(runVotingAction, keys.settings);

export const useNewsPosts = () =>
  useQuery({ queryKey: keys.news, queryFn: getNewsPosts });
export const useSaveNewsPost = () => useMutate(saveNewsPost, keys.news);
export const useDeleteNewsPost = () => useMutate(deleteNewsPost, keys.news);

export const useSponsors = () =>
  useQuery({ queryKey: keys.sponsors, queryFn: getSponsors });
export const useSaveSponsor = () => useMutate(saveSponsor, keys.sponsors);
export const useDeleteSponsor = () => useMutate(deleteSponsor, keys.sponsors);
