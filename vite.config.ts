import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { globeCaps } from "./scripts/globe-caps.mjs";

export default defineConfig({
  base: "/",
  plugins: [react(), globeCaps()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
  },
});
