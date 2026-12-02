# Findings — split-adapter-spec

> **CodeOps Artifact Schema**: 1

Phase 1 review of the issue #7 split. No functional defect. Four minor findings; three were
necessary corrections caused by the split, one is a pre-existing harness defect reported for a
follow-up.

| ID | Phase | Severity | File | Status |
|----|-------|----------|------|--------|
| RV-001 | 1 | MINOR | `scripts/codeops_repo*.spec.test.mjs`, `scripts/codeops_repo_fixtures.mjs` | fixed |
| RV-002 | 1 | MINOR | `scripts/codeops_repo_fixtures.mjs` (`run`) | deferred — follow-up |
| RV-003 | 1 | MINOR | `package.json` | fixed |
| RV-004 | 1 | MINOR | `scripts/codeops_repo_fixtures.mjs` | fixed |

## Rulings

- **RV-001** — Removed the six unused imports and the dead `envelope` export. The spec files now
  import only what their cases use.
- **RV-002** — `run()` destructures only `{ cwd, noGh }`, so the `CODEOPS_TMPDIR` and
  `CODEOPS_REPO_TEST_TIMEOUT` options passed by some cases never reach the child. This predates
  the split and is outside strict scope; it is reported as a follow-up. The scratch assertions
  that would be affected remain as they were.
- **RV-003** — The new shared module is test support, so `package.json` now excludes
  `scripts/*_fixtures.mjs` from the npm tarball, matching the existing spec/test exclusions.
- **RV-004** — Added one-line JSDoc to the exported `ROOT`, `SCRIPT`, and `PYTHON` constants.

## File-size verdicts

| File | Verdict | Ruling |
|------|---------|--------|
| `scripts/codeops_repo_fixtures.mjs` | under-threshold (647 < 700) | nothing recorded |
| `scripts/codeops_repo_pipelines.spec.test.mjs` | keep-whole (583) | recorded |
| `scripts/codeops_repo.spec.test.mjs` | split proposed (991) | not executed — follow-up, out of issue #7 scope |
| `scripts/codeops_repo_issues.spec.test.mjs` | split proposed (1,062) | not executed — follow-up, out of issue #7 scope |

Issue #7 deliberately accepts that each resulting spec file stays above the 300-line signal; it
targets navigation and change locality, not the threshold. A further split is a new task.
