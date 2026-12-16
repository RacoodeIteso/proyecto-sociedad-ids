import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.{js,ts}"],
    env: {
      SECRET: "test-secret",
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      // The gate covers the pure modules with unit tests; UI and API routes are
      // exercised by the k6 and ZAP pipelines instead.
      include: ["src/utils/**/*.ts", "src/lib/api.js"],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
  },
});
