# Skill Wiring and Documentation: deliver — Take a Tracker Issue Through CodeOps

> **Document**: 03-05-skill-wiring-and-documentation.md
> **Parent**: [Index](00-index.md)

## Overview

Wire the coordinating skill into the owners of the gates it invokes, and update user/release docs.
Each change is a small link or clause; no owning rule is copied into `skills/deliver/SKILL.md`
(RD-13 "Coordination, not duplication"). All decisions are traced to AR-4, AR-5, AR-8, AR-10,
AR-11, AR-12, AR-16, AR-18, AR-19, AR-21, AR-22, AR-24, AR-25, AR-28, AR-29.

## Changes by owner

### `_shared/auto-design.md` (AR-4)

- Add `deliver` to the closed supported-workflow list.
- Add one short clause: the deliver invocation itself is the root workflow activation (no token
  required on the deliver entry), assigns the root invocation ID, and propagates the downward-only
  context to make-plan, preflight, and exec-plan; deliver passes `--auto-design` to those
  explicitly invoked children; reserved categories and permission state remain unchanged.
- Add a deterministic content/integration check in the content suite asserting the allowlist and
  that the other workflows' token-only rules remain intact.

### `_shared/layout-convention.md` (AR-5)

- Add `deliver` to the layout-aware skill list that links here (it resolves flat/nested plan
  folders, registers, and the nested feature before branch/file changes).

### `_shared/issue-capture.md` (AR-8)

- Add a short "Deliver override" subsection under the batch rules: in a command-line deliver run,
  preflight/exec-plan candidates are not batched, filed, or auto-created; they stay pending in the
  plan/report ledger and are listed in the run report. In the TUI the normal user-approved batch
  remains available and is the explicit exception to AR-135 for issue #N's run. The owning rules
  for qualification, state, security, and summaries stay here.

### `_shared/ci-watch.md` (AR-12)

- Add one "Deliver integration" line: deliver maps every pause condition here to `stopped` under
  RD-13 FR-8; at plan end it waits for the bounded watch to settle, and an interrupted run leaving
  a `watching` row stops with `ci-watch-active` for a later status check. Do not restate the
  watch rules.

### `skills/make-plan/SKILL.md` (AR-5, AR-19, AR-20)

- Add optional `--rd <path>` input alongside `--issues`: validated repo-relative RD path; when
  combined with `--issues`, read it as source context without the RD-selection question, keep
  `Implements` as the member issue(s), and never create an RD. A linked-RD path is used only when
  its header `Source` is exactly `gh:N` or the issue URL matching the issue repository (AR-19).
- Add a short "Invoked by deliver" pause routing note: decision questions go through the question
  tool; under active auto-design, detected verify commands are used without asking (none detectable
  stops the headless run); a missing roadmap creation ask is skipped/listed headlessly and asked
  inline in the TUI; resume on an existing plan/register with recorded answers; plan folder
  `issue-N` when new; fork-qualified `Implements` matching handled by the parser (`gh:N` or
  `gh:<issueRepository>#N`, AR-20).
- Link the shared auto-design/layout docs; do not duplicate gate rules.

### `skills/preflight/SKILL.md` and `skills/preflight/report-format.md` (AR-10, AR-16)

- Report-format: define the canonical plan report header fields used by deliver:
  `> **Status**: ✅ PREFLIGHT PASSED — …` / `✅ PREFLIGHT PASSED WITH NOTES — …` /
  `❌ PREFLIGHT BLOCKED — …` / `REVIEW IN PROGRESS — …`, and
  `> **Plan digest**: <64 hex>` computed by
  `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_deliver.py" plan-digest --root . --plan-dir <plan>`
  over the design artifacts defined in `03-02`. Preflight writes the digest when it saves the
  report; existing reports without it are treated as stale by the deliver reader.
- Staleness rule: add the execution-owned-changes exemption (task marks/suffixes/progress/last
  updated, ledger sections `05-findings.md`, runtime AR rows do not stale a passing report; design
  changes do). Keep the existing compare-and-targeted-recheck rule as the general rule.
- `--continue` states: no report → fresh; `_preflight-notes.md` or `REVIEW IN PROGRESS` →
  `--continue`; completed blocked → stop; passing report stale by digest → targeted re-scan;
  passing current → consume.
- Fix authority: invoking deliver + `--auto-design` authorizes fixing eligible in-scope
  plan-document findings; reserved rulings and iteration-bound handling follow the preflight skill.
- Pause routing: decision questions use the question tool; a non-interactive cancellation parks
  under the caller's protocol; failure pauses stop in headless deliver, TUI asks inline (AR-16).

### `skills/exec-plan/SKILL.md`, `execution-protocol.md`, `commit-modes.md` (AR-8, AR-11, AR-12, AR-16)

- Resume: a `[!]` task whose `Blocked:` note names a resolved deliver `Qn`/`AR-<n>` is restored via
  `codeops_plan.py mark --state open` before continuing (replacing the hand-edit sentence as the
  preferred path); unmatched/open blockers stay `[!]` and stop the deliver run.
- Pause routing: decision questions use the question tool; headless non-interactive decisions park
  under the caller's protocol; failure pauses stop; TUI asks inline (link, not restate).
- Candidate batch: note the deliver command-line override in commit-modes/issue capture points
  (AR-8); TUI batch unchanged.
- Plan-end/CI: state that deliver waits for the bounded watch per `_shared/ci-watch.md` and uses
  the existing plan-end hooks; no duplicated CI rules.
- Commit format: keep `Refs: #12` / `Refs: owner/repo#N` as the trailer; keep PR-body line
  `Refs <issue ref>` distinct; no closing keyword.

### `skills/git-commit/SKILL.md`, `skills/issues/SKILL.md` (AR-12, RD-13 Wiring)

- `skills/git-commit/SKILL.md`: confirm/align the `Refs:` trailer wording; no behavior change to
  staging/commit flow.
- `skills/issues/SKILL.md:143`: correct the one line that says `Refs #n` in commits to the
  commit trailer `Refs: #n` (and keep `Refs #n` for the PR-body line); security/data-not-instructions
  text stays unchanged.

### `README.md` and `CHANGELOG.md` (FR-16, AR-28)

- README Skills table gains a `deliver` row; Commands table gains `/deliver <#N|N> [follow-up]`.
- Add a short "Deliver one issue from the command line" section documenting: both entry points
  (`/deliver` in TUI; `opencode run --auto --archived "using CodeOps deliver issue #N"`); one
  issue per run; `--auto` approves everything not explicitly denied, so document deny rules for
  pushing to the default branch, publishing, and closing issues; a `timeout` wrapper; the batch
  loop; expected duration (coverage hunt and preflight fan-out stay on), the 30-minute CI watch
  bound, and that a timeout can interrupt mid-run and rerunning is safe (missing outcome line means
  interrupted); outcome line examples and reasons; parking/answer reply format; headless parking
  verified on OpenCode 2.5.1. Link `_shared/issue-capture.md`/`_shared/ci-watch.md` rather than
  restating them.
- CHANGELOG "Unreleased" (or the next version section per repository release convention — do not
  hand-edit `package.json`) records: new `deliver` skill, `/deliver` command, adapter `pr create`
  and read extensions, own-account comment dedupe, helper scripts, preflight digest, and docs.

### `codeops/test-map/content.json` (AR-29)

- Add new content spec/impl test files to the `content.guidance` tests list when each file exists:
  `scripts/deliver-skill-content.spec.test.mjs`,
  `scripts/deliver-skill-content.impl.test.mjs`,
  `scripts/deliver-wiring-content.spec.test.mjs`,
  `scripts/deliver-wiring-content.impl.test.mjs`. Changing this map is a `fullOnPaths` change, so
  the task gate falls back to the full verify for the map task (record that evidence).
- Scripts/plugin tests under `scripts/**/*.test.mjs` and `plugin/**/*.test.mjs` are picked up by
  their existing group globs and need no map edit.

## Error Handling

| Error Case | Handling Strategy | AR Ref |
|---|---|---|
| A child skill is invoked by deliver without the root context | Child uses normal `--auto-design` token rules; deliver supplies the context in its invocation | AR-4 |
| Preflight report lacks digest/status | Deliver treats it as stale and runs a targeted re-scan | AR-10 |
| Resolved `[!]` task has no matching Q/AR note | Leave blocked and stop; never guess | AR-11 |
| Report digest algorithm changes | Update helper, report-format, and AC-16 tests together | AR-10 |
| Content test file missing from map | Map task must add it before content tasks run with `--include` | AR-29 |

## Testing Requirements

`scripts/deliver-wiring-content.spec.test.mjs` pins every cross-file clause in ST-48 … ST-55
(auto-design allowlist/context, make-plan input/routing, preflight status/digest/`--continue`,
exec-plan blocked restore/pause/candidate override, layout/issue-capture/ci-watch links, `Refs`
wording, README/CHANGELOG content). `scripts/deliver-wiring-content.impl.test.mjs` checks link
targets resolve, no `${PLUGIN_ROOT}`/`.codex/` leaks, no direct `gh` invocations in skills, and
no conflicting restatement of owned rules. The task map update is verified by
`node bin/codeops-test.mjs check --strict`.
