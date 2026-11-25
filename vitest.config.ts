import { defineConfig } from "vitest/config";

export default defineConfig({
  // Native resolution of the `@/*` path aliases from tsconfig — replaces the
  // `vite-tsconfig-paths` plugin (now redundant in Vite).
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    include: [
      "src/**/*.{test,spec}.{ts,tsx}",
      "tests/fakes/**/*.test.ts",
      "lint/**/*.test.ts",
    ],
  },
});
