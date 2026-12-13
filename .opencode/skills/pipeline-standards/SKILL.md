---
name: pipeline-standards
description: Use when writing, reviewing or committing code in this repository. Keeps changes green across the Biome lint/format gate, TypeScript, Vitest coverage, k6 performance tests, OWASP ZAP, SonarQube and the commit convention workflow.
---

# Pipeline standards

Run the same checks CI runs before opening a pull request:

```bash
npm run lint        # Biome (biome ci)
npm run typecheck   # tsc --noEmit
npm run test:coverage
npm run build
```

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
- Formatting and import sorting are not enforced yet; do not reorder unrelated imports in a feature PR.

## TypeScript and React

- `strict` is on. Avoid `any`, non-null assertions and unused parameters.
- Prefer native elements: use `<button type="button">` for clickable elements, tie every `<label>` to its control with `htmlFor`/`id`, and add keyboard handlers when a non-interactive element must be clickable.
- Give every interactive SVG an accessible name (`aria-label`) and decorative SVG `aria-hidden="true"`.
- Do not remove accessibility affordances (`aria-*`, labels, focus handling) to satisfy a test.

## Tests

- Put unit tests in `tests/unit/` as `*.test.{js,ts}`. Mock network and browser globals with `vi.stubGlobal`.
- Pure logic, parsers and calculations need a test. UI and routes are covered by the k6 and ZAP pipelines, not unit tests.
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
