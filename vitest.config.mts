/* eslint-disable @typescript-eslint/no-unsafe-call */
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    env: {
      SKIP_ENV_VALIDATION: "1",
      APP_SECRET: "test-secret-test-secret-test-secret-0000",
      NEXT_PUBLIC_BASE_URL: "https://fansync.test",
      ADMIN_SECRET: "admin-secret-for-tests",
      PREVIEW_PROVIDERS: "spotify",
      MAIL_POSTAL_ADDRESS: "1 Test St",
    },
  },
});
