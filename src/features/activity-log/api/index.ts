import { request } from "@/lib/http";
import type { ActivityPage, ActivityQuery } from "../types";

// Super Admin / Admin only (gated at the route via "activity.view"); a
// Super Admin's own entries are already left out for an Admin viewer by
// the backend.
export async function getActivity(
  query: ActivityQuery = {},
): Promise<ActivityPage> {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== "" && v !== "all") params.set(k, String(v));
  }
  const qs = params.toString();
  return request<ActivityPage>(`/admin/activity${qs ? `?${qs}` : ""}`);
}
