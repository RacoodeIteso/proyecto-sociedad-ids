// Mutation testing: fails the gate when tests survive too many mutants.
export default {
  testRunner: "vitest",
  mutate: [
    "src/utils/**/*.ts",
    "src/lib/api.js",
    "src/dtos/**/*.ts",
    "src/middlewares/auth.middleware.ts",
    "src/middlewares/error.middleware.ts",
    "src/controllers/controller.helpers.ts",
  ],
  coverageAnalysis: "perTest",
  incremental: true,
  incrementalFile: "reports/stryker/incremental.json",
  thresholds: { high: 80, low: 60, break: 50 },
  reporters: ["clear-text", "progress"],
  tempDirName: ".stryker-tmp",
  vitest: { configFile: "vitest.config.mts" },
};
