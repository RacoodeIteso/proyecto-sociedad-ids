// Mutation testing: fails the gate when tests survive too many mutants.
export default {
  testRunner: "vitest",
  mutate: ["src/utils/**/*.ts", "src/lib/api.js"],
  coverageAnalysis: "perTest",
  incremental: true,
  incrementalFile: "reports/stryker/incremental.json",
  thresholds: { high: 80, low: 60, break: 50 },
  reporters: ["clear-text", "progress"],
  tempDirName: ".stryker-tmp",
  vitest: { configFile: "vitest.config.mts" },
};
