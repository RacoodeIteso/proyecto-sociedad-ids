---
name: pipeline-standards
description: Use when writing, reviewing or committing code in this repository. Keeps changes green across the Biome lint/format gate, ast-grep AI-slop rules, jscpd, TypeScript, Vitest coverage and property tests, Stryker mutation thresholds, k6 performance tests, OWASP ZAP, SonarQube, the commit convention workflow and the graphify knowledge graph.
---

# Pipeline standards

Run the same checks CI runs before opening a pull request:

```bash
npm run lint        # Biome (biome ci)
npm run typecheck   # tsc --noEmit
npm run test:coverage
npm run lint:slop   # ast-grep rules + jscpd duplication budget
npm run test:mutation
npm run build
```

`npm run qa:gate` chains the typecheck, slop, coverage and mutation gates
exactly as `.github/workflows/qa-gate.yml` does in CI. Biome runs once, in
`.github/workflows/tests.yml`, so the same lint warning is not reported by
every workflow that needs a green tree; run `npm run lint` before pushing.

## Knowledge graph (graphify)

- `.githooks/pre-commit` runs `graphify update .` before every commit, so the graph matches the tree being committed. `package.json`'s `prepare` script sets `core.hooksPath` to `.githooks` on install.
- `graphify-out/` is generated and git-ignored on purpose: a committed graph would conflict on every merge or rebase and add megabytes to the PR. Rebuild it locally; never stage it.
- If `graphify` is not installed the hook skips with a notice instead of blocking the commit.
- Query the graph (`graphify query "..."`) instead of reading all of `GRAPH_REPORT.md`. Code changes are covered by `update`; new or edited docs need the semantic extraction flow.

After changing routes or startup behavior, also run the k6 smoke test:

```bash
npm run build && npm run start &
npm run perf:smoke
```

## Biome

- `biome.json` is the source of truth. Do not add ESLint: this project uses Biome.
- Fix the reported rule instead of disabling it. A suppression must sit on the reported line and explain why:
  `// biome-ignore lint/a11y/useSemanticElements: full-screen backdrop closes the modal`
- Keep `recommended` rules on. `noArrayIndexKey` is intentionally off because decorative lists use index keys.
- These rules are promoted to `error`: `noExcessiveCognitiveComplexity` (max 15), `noUselessCatch`, `noUselessCatchBinding`, `noUselessRename`, `noUselessUndefinedInitialization`, `noUnreachable`, `noUnusedImports`, `noUnusedVariables`, `noExplicitAny`, `noUnusedExpressions`.
- Legacy functions above the complexity limit carry a `// biome-ignore lint/complexity/noExcessiveCognitiveComplexity` line. Split them before adding features; do not raise the limit.
- Formatting and import sorting are not enforced yet; do not reorder unrelated imports in a feature PR.

## TypeScript and React

- `strict` is on. Avoid `any`, non-null assertions and unused parameters.
- Prefer native elements: use `<button type="button">` for clickable elements, tie every `<label>` to its control with `htmlFor`/`id`, and add keyboard handlers when a non-interactive element must be clickable.
- Give every interactive SVG an accessible name (`aria-label`) and decorative SVG `aria-hidden="true"`.
- Do not remove accessibility affordances (`aria-*`, labels, focus handling) to satisfy a test.

## AI slop detection (ast-grep and jscpd)

- `sgconfig.yml` loads `rules/ai-slop/*.yml`. Every rule is `severity: error`: empty catches, catch blocks that only rethrow or log, `as any` / `as unknown as T`, narrative LLM-style comments, and `TODO`/`FIXME` without `#123` or a URL.
- To accept an intentional case, put `// ast-grep-ignore: <rule-id>` on the line above the match with a reason in the surrounding comment. Do not rewrite the rule to allow it globally.
- `.jscpd.json` fails above 5% duplicated lines in `src` (50 tokens minimum). Extract the shared helper instead of raising the threshold.

## Mutation testing (Stryker)

- `stryker.config.mjs` mutates `src/utils/**` and `src/lib/api.js` with the Vitest runner. The gate fails below a 50% mutation score, warns below 60 and is green from 80.
- Incremental state lives in `reports/stryker/` (git-ignored, cached in CI). Delete it only when the mutation baseline looks stale.
- A surviving mutant means a weak or missing assertion: add a real test, never exclude the file to get green.

## Tests

- Put unit tests in `tests/unit/` as `*.test.{js,ts}`. Mock network and browser globals with `vi.stubGlobal`.
- Pure logic, parsers and calculations need a test. UI and routes are covered by the k6 and ZAP pipelines, not unit tests.
- Prefer property-based tests with `fast-check` (`tests/unit/property/`) for parsers, encoders and round-trips: assert invariants over generated data instead of hard-coding one example.
- Coverage gate: 80% lines, functions, branches and statements for `src/utils/**` and `src/lib/api.js`. Raise the scope when adding tested modules.

## Performance (k6)

- `tests/performance/smoke.js` and `load.js` only hit public, database-free routes. Keep it that way so the local CI build works with placeholder credentials.
- Thresholds are part of the contract: `http_req_failed` and `http_req_duration` must stay under the configured limits.

## Security (OWASP ZAP)

- The baseline scan fails on High or Medium alerts. Do not ignore a rule to get a green build; fix the finding.
- Add an entry to `.zap/rules.tsv` only for a documented, accepted risk, with a one-line rationale.

## SonarQube

- `.github/workflows/sonarqube.yml` runs `npm run test:coverage` and scans with `sonar-project.properties`.
- The scan is skipped with a notice until the repository defines `SONAR_TOKEN`; do not add a fake token or hard-code credentials.
- Keep `sonar.projectKey` and `sonar.organization` aligned with the SonarCloud project.
- Treat new SonarQube bug, vulnerability and code-smell findings on changed code as review blockers.

## Build and environment

- Required build variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SECRET`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`.
- Never commit secrets. Workflows fall back to placeholder values for forks.
- Keep the Next.js version patched: an affected version stops the build with a security error.

## Commits and pull requests

Use the convention enforced by `.github/workflows/commit-convention.yml` and `.github/scripts/validate-commit.mjs`:

```text
FIX: A short title under eighty characters

- What changed
- Why it changed

Issue: #123
```

- Type must be uppercase: `FEAT`, `FIX`, `CHORE`, `REFACTOR`, `DOCS`, `TEST`, `STYLE`, `PERF`, `BUILD`, `CI` or `REVERT`.
- The first line stays under 80 characters.
- Leave a blank line before the body.
- `Issue:` is optional; when present it must be `#123` or a URL.
- The pull request title follows the same `TYPE: title` format.

## Commit hygiene inside a pull request

- Keep one commit for fixes inside an open PR: amend it and force-push with `git push --force-with-lease`.
- Create a second commit only for a distinct, sizeable change; do not split work into many tiny commits.
- Do not create separate commits for test-only or derivative follow-ups. Fold them into the change they belong to, or leave them out and update this skill instead.
- Rebase or amend before requesting review so the PR history stays clean.
