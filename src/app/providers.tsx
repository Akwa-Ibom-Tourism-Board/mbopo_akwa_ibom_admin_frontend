import { useEffect, type ReactNode } from "react";
import { ThemeProvider } from "styled-components";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  Toaster,
  SonnerToaster,
  TooltipProvider,
  sonnerToast,
} from "@/shared/ui";
import { GlobalStyle, theme } from "@/theme";
import { AuthProvider } from "@/features/auth";

import { queryClient } from "./queryClient";

// Tell people straight away when their own connection drops or returns.
function useConnectionNotices() {
  useEffect(() => {
    const offline = () =>
      sonnerToast.error("You appear to be offline. Check your connection.", {
        id: "offline",
        duration: Infinity,
      });
    const online = () => {
      sonnerToast.dismiss("offline");
      sonnerToast.success("Back online.");
      void queryClient.invalidateQueries();
    };
    if (!navigator.onLine) offline();
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
    };
  }, []);
}

export function AppProviders({ children }: { children: ReactNode }) {
  useConnectionNotices();
  return (
    <ThemeProvider theme={theme}>
      <GlobalStyle />
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider>
            <Toaster />
            <SonnerToaster />
            {children}
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
