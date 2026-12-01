import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config";

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      // Browser journeys run separately under Playwright.
      include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.mjs"],
      environment: "node",
      setupFiles: ["./src/test/i18n.ts"],
      // Keep jsdom workers within the memory/CPU budget of laptops and CI runners.
      maxWorkers: 2,
    },
  }),
);
