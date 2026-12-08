import { useEffect, useState } from "react";

// useState that survives leaving the page and coming back (per browser tab),
// so a list keeps its filters after a detail page is opened and closed.
export function usePersistedState<T>(key: string | undefined, initial: T) {
  const [value, setValue] = useState<T>(() => {
    if (!key) return initial;
    try {
      const raw = sessionStorage.getItem(`ps:${key}`);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    if (!key) return;
    try {
      sessionStorage.setItem(`ps:${key}`, JSON.stringify(value));
    } catch {
      /* storage unavailable — state just isn't remembered */
    }
  }, [key, value]);
  return [value, setValue] as const;
}
