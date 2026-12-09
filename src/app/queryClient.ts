import { QueryCache, QueryClient } from "@tanstack/react-query";
import { ApiError, friendlyMessage, isConnectivityError } from "@/lib/http";
import { sonnerToast } from "@/shared/ui";

// One shared notice for "the server can't be reached / is misbehaving", so a
// failing page never just sits empty with no explanation. Using a fixed id
// makes repeated failures update the same toast instead of stacking up.
const CONNECTIVITY_TOAST_ID = "connectivity-error";

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => {
      if (isConnectivityError(error)) {
        sonnerToast.error(friendlyMessage(error), {
          id: CONNECTIVITY_TOAST_ID,
        });
      }
    },
  }),
  defaultOptions: {
    queries: {
      // Retry a dropped connection or server fault once; never retry a
      // rejection (4xx) — it would only fail the same way again.
      retry: (failureCount, error) =>
        failureCount < 1 &&
        error instanceof ApiError &&
        isConnectivityError(error) &&
        error.kind !== "bad_response",
    },
  },
});
