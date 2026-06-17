// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Default Vite config for a React + TS dApp
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("/react/") || id.includes("react-dom")) return "react";
          if (id.includes("@tanstack/react-query") || id.includes("@tanstack/query-core")) return "query";
          if (id.includes("/ethers/")) return "ethers";
          if (id.includes("/wagmi/") || id.includes("@wagmi")) return "wagmi";
          if (
            id.includes("/viem/") ||
            id.includes("/abitype/") ||
            id.includes("/ox/") ||
            id.includes("/@noble/")
          ) {
            return "viem";
          }
          return "vendor";
        },
      },
    },
  },
});
