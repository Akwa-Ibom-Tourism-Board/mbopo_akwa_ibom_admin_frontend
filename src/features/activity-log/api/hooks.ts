import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getActivity } from ".";
import type { ActivityQuery } from "../types";

export const useActivity = (query: ActivityQuery = {}, enabled = true) =>
  useQuery({
    queryKey: ["activity", query],
    queryFn: () => getActivity(query),
    placeholderData: keepPreviousData,
    enabled,
  });
