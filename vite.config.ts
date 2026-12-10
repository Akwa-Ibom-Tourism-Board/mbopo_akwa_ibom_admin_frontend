import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  // The export libraries are only imported when someone clicks download.
  // Pre-bundle them so the dev server never has to discover them mid-session
  // (which forces a full page reload instead of downloading).
  optimizeDeps: {
    include: ["jspdf", "jspdf-autotable", "exceljs"],
  },
});
