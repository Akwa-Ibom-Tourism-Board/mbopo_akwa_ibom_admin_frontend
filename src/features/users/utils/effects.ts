import type { AdminUser } from "../types";

// What deactivating or reactivating these accounts does beyond signing them
// out — only judges have a knock-on effect (their scores).
export function judgeEffectNote(users: AdminUser[], active: boolean) {
  const judges = users.filter((u) => u.role === "judge");
  if (!judges.length) return undefined;
  if (active) {
    return "Their scores count again in every stage that isn't closed yet.";
  }
  return 'Their scores stop counting in every stage that isn\'t closed yet — totals, rankings and the "everyone has voted" check. Closed stages are unaffected.';
}
