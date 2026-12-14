import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    pool: "threads",
    globalSetup: ["tests/setup/unit-global.ts"],
    setupFiles: ["tests/setup/unit-env.ts"],
    include: [
      "src/**/*.{test,spec}.{ts,tsx}",
      "prisma/**/*.test.ts",
      "tests/fakes/**/*.test.ts",
      "lint/**/*.test.ts",
      "tests/setup/**/*.test.ts",
    ],
  },
});
