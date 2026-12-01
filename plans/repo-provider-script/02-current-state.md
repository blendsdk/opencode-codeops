# Current State: Repo Provider Script

> **Document**: 02-current-state.md
> **Parent**: [Index](00-index.md)

## Existing Implementation

### What Exists

- No `scripts/codeops_repo.py`. Every tracker/CI operation is still ad hoc: `skills/github-issues/SKILL.md`
  calls `gh` directly, and the README's `gh` prerequisite is scoped to that skill only (`README.md:25`,
  `README.md:402-406`).
- The provider patterns already exist in `scripts/`: `codeops_plan.py` (argparse, `--root`, JSON,
  `_write_atomically` with UTF-8/newline/fsync/mode), `codeops_worktree_snapshot.py` (`run_git` with
  argument lists and object-id validation), and `install_agents.py` (`sanitize_prompt_text` for
  `Cc`/`Cf`, symlink containment for writes).
- The test infrastructure exists: `codeops/test-map/scripts.json` runs `scripts/**/*.test.mjs`; the
  RD-06 spec suite (`scripts/codeops_file_size.spec.test.mjs`) shows the temp-directory/spawn-Python
  pattern; `node --test` is the runner.
- `schemas/codeops-config.schema.json` has no `repo` section; RD-08 FR-8 adds it. `gh` 2.103.0 is
  installed locally; the RD-07 minimum is the smoke-verified 2.103.0.

### Relevant Files

| File | Purpose | Changes Needed |
| ---- | ------- | -------------- |
| `scripts/codeops_repo.py` | The one provider adapter | New — RD-07 FR-1…FR-23 |
| `scripts/codeops_repo.spec.test.mjs` | Specification tests (the ST cases) | New |
| `scripts/codeops_repo.impl.test.mjs` | Fake CLI, edges, schema validator, clock seam | New |
| `README.md` | Requirements and skills table | Provider note; `gh` prerequisite update (AR #33) |
| `codeops/test-map/scripts.json` | Test selection | Read-only — the `scripts/**` glob covers the new tests |
| `schemas/codeops-config.schema.json` | Config schema | Read-only — RD-08 FR-8 adds `repo` |
| `skills/github-issues/SKILL.md` | Existing ad hoc `gh` caller | Read-only — RD-10 makes it provider-neutral |
| `_shared/workspace-hygiene.md` | Temp-file secrecy rule | Read-only — the log hard gate (AR #27) |
| `package.json` | Package `files`/scripts | Read-only — `scripts/` ships; the tests are excluded |

### Code Analysis

- **CLI and JSON.** `scripts/codeops_plan.py` uses `argparse` with `--root` before or after the
  subcommand, prints `json.dumps(..., indent=2)`, and writes atomically with UTF-8 and `newline=""`.
  The new script follows the same shape.
- **Git/CLI safety.** `scripts/codeops_worktree_snapshot.py:run_git` passes an argument list, never a
  shell, and validates object ids. The new script uses the same discipline for `gh` and `git`.
- **Sanitization and containment.** `scripts/install_agents.py:sanitize_prompt_text` strips `Cc`/`Cf`
  and collapses whitespace; its write paths refuse symlinked directories. The scrub detector and the
  registry-free script reuse those lessons.
- **Test harness.** `scripts/codeops_file_size.spec.test.mjs` builds throwaway git repositories under
  the temp root and spawns Python. The RD-07 tests prepend a temporary directory holding fake `gh`
  and `git` executables to `PATH` and assert argv, exit status, stdout, and stderr.
- **Provider configuration.** The `repo` section is RD-08's; RD-07 reads `provider`, `host`, `remote`,
  `enabled`, and `labels` when present. `doctor` validates the committed schema with a small stdlib
  validator and warns that a `repo` section is an RD-08 extension (AR #4, #11).
- **The `gh` contract.** `gh issue list --json` has no `authorAssociation`; the trust fields come from
  the REST issues endpoint. `gh issue close --duplicate-of` exists in 2.103.0. `gh label list` defaults
  to 30 labels; the script paginates fully. `gh api --hostname` and `-R HOST/OWNER/REPO` pin GHE calls.

## File-size verdicts

| Path | Lines | Verdict | Reason / AR |
| ---- | ----- | ------- | ----------- |
| None — the plan creates new files | — | — | measured at phase end when the RD-06 signal is installed |

The existing touched files are `README.md` (Markdown, excluded) and the plan documents. No existing
source file is over the signal; the new script is not pre-split (AR #6), and an over-signal verdict
at phase end would follow the RD-06 decision path.

## Gaps Identified

### Gap 1: No provider adapter
**Current Behavior:** Each skill or agent writes its own `gh` command and error handling.
**Required Behavior:** One neutral adapter with one envelope, one scrub path, and one allowlist.
**Fix Required:** `scripts/codeops_repo.py` (03-01 … 03-03), its tests (07), the README note.

### Gap 2: No trust, dedupe, or content-safety contract
**Current Behavior:** No `author_association` trust flag, no fingerprint, no scrub choke point.
**Required Behavior:** REST trust fields, the hidden fingerprint, outbound scrubbing, credential
stripping, and a log hard gate.
**Fix Required:** 03-02 (trust/dedupe), 03-03 (safety), the ST cases.

### Gap 3: No configuration or schema writer path
**Current Behavior:** No `repo` section; no GHE host; no label mapping.
**Required Behavior:** Read `repo` when present; pin the host; warn for the RD-08 extension.
**Fix Required:** 03-01; RD-08 owns the writer and the schema.

## Dependencies

### Internal
- `scripts/codeops_plan.py` and `scripts/codeops_worktree_snapshot.py` patterns.
- `scripts/install_agents.py` sanitization/containment patterns.
- `codeops/test-map/scripts.json` (`scripts/**/*.test.mjs`).
- `schemas/codeops-config.schema.json` (RD-08 adds `repo`); `_shared/workspace-hygiene.md`.
- The plan's own `00-ambiguity-register.md` gate.

### External
- `gh` 2.103.0 (the smoke-verified minimum) and `git` on `PATH`.
- Python 3.8+ standard library; no new package.
- The manual live smoke on the private sandbox (release checklist).

## Risks and Concerns

| Risk | Likelihood | Impact | Mitigation |
| ---- | ---------- | ------ | ---------- |
| Dependent RD-10/RD-11 read extensions (default branch, workflow existence, zero-run CI, overview filters) are outside RD-07 | Medium | Medium | Recorded as their plans' extension point (AR #34); the RD-07 command surface stays confirmed |
| GHE setup writer is RD-08; a GHE remote has no config path in 4.0.0 | Medium | High | RD-07 pins a configured host; RD-08 must ask for the host before the no-provider stop (AR #10) |
| Fork issue repositories drop labels without push access | Medium | High | Read-back, `labelsDropped`, body-marker fallback (AR #21) |
| `gh` error text drifts across versions | Medium | Medium | Fake `gh` message shapes; the release smoke records the verified version (AR #29) |
| The RD-06 red-phase spec suite makes the worktree's full verify red | High (parallel execution) | Low for this plan | Record the exact RD-06 failing-test set before each gate; every gate failure must be in it; the exclusion expires when RD-06 lands (01 AC-8, PF-009) |
| Live GitHub behavior (advisories, sub-issues, rules) is not tested in the suite | Medium | Medium | Fake cases plus the manual live smoke checklist (AR #3, #29) |
| The script grows past the file-size signal | Low | Low | Measured at phase end when RD-06 is active; keep-whole or a user-approved split (AR #6) |
