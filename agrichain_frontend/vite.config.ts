// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Default Vite config for a React + TS dApp
export default defineConfig({
  plugins: [react()],
});
