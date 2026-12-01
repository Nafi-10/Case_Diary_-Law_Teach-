import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import deployment from "./vercel.json";

const universalHeaders = deployment.headers.find(
  (rule) => rule.source === "/(.*)",
);

export default defineConfig({
  plugins: [react()],
  server: {
    watch: {
      // Test reports are rewritten while the dev server is running; watching
      // their transient assets can raise EBUSY file-lock errors on Windows.
      ignored: [
        "**/playwright-report/**",
        "**/test-results/**",
        "**/tmp/**",
        "**/output/**",
        "**/deliverables/**",
      ],
    },
  },
  preview: {
    headers: Object.fromEntries(
      (universalHeaders?.headers ?? []).map(({ key, value }) => [key, value]),
    ),
  },
});
