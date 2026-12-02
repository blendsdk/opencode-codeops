# Current State: The `issues` Skill and Plans From Issues

> **Document**: 02-current-state.md
> **Parent**: [Index](00-index.md)

## Existing Implementation

### What Exists

- `scripts/codeops_repo.py` is the single provider adapter (detect, doctor, issue, label, advisory,
  pipeline, scrub). It returns a neutral envelope and owns scrubbing, the API allowlist, and
  argv-only calls.
- `skills/github-issues/SKILL.md` is the current GitHub-only overview and close/reopen skill. It
  calls `gh` directly and has no create, cluster, tracking, or pending-close mode.
- `scripts/codeops_plan.py` parses `Implements` targets (RD/T/REQ), derives plan progress, and
  exposes `mark`. It is read-only for `Implements`.
- `scripts/codeops_plan_migrate.py` migrates legacy nested plans; it feature-qualifies every parsed
  target.
- `skills/make-plan/SKILL.md` and `templates.md` are RD-centric: `Implements` requires RD ids,
  Phase 5 links an RD row, and there is no `--issues` contract.
- `skills/exec-plan/` owns the plan ledger (`05-findings.md`), the plan-end batch, and the commit
  message format. The ledger currently gains only the candidate sections; the commit format has no
  issue-reference trailer.
- `skills/roadmap/` defines `T-NN` as a lightweight task with a compact lifecycle; the flat
  template has no `T-NN` row. `_shared/layout-convention.md` owns the task lane.
- `_shared/issue-capture.md` owns capture, the batch, the dashboard, security handling, and the
  candidate state machine. It excludes `link` and uses `close` only for duplicates.
- `bin/install-skills.mjs` installs packaged skills, writes the marker from the current package,
  and never prunes a skill that the previous marker owned.
- The adapter and issue/capture suites use fake `gh`/`git` fixtures; the content suites pin the
  skill/protocol text.

### Relevant Files

| File | Purpose | Changes Needed |
|------|---------|----------------|
| `scripts/codeops_repo.py` | Provider adapter | Overview fields/filters, relations, `issue unlink`, `close-check`, already-closed reason fix |
| `scripts/codeops_plan.py` | Plan parser/progress | Issue targets, `#n` canonicalization/warning, live+archive `## Issue closes` reader |
| `scripts/codeops_plan_migrate.py` | Legacy migration | Accept and preserve issue refs without feature qualification |
| `skills/github-issues/SKILL.md` | Current skill | Replaced by `skills/issues/` |
| `skills/make-plan/` | Plan authoring | `--issues`, issue-only readiness, `## Issue sources`, Tracking line, T-NN Phase 5, token assignment |
| `skills/exec-plan/` | Plan execution | `Refs:` trailer, ledger timing/states, parent-last close, FR-7 guards |
| `skills/roadmap/` + `_shared/layout-convention.md` | Roadmap/task lane | T-NN full-plan variant in both layouts |
| `_shared/issue-capture.md` | Capture protocol | Tracking identity/exclusion, link/close completed actions, pre-selected closes, security exclusion |
| `bin/install-skills.mjs` | Installer | Marker-owned `github-issues` removal before the marker rewrite |
| `README.md`, `CHANGELOG.md` | Release surface | Skill table, `gh` prerequisite, 4.0.0 entry |
| Tests | Oracles | New/updated adapter, content, installer, parser, migrate, roadmap, README cases |

### Code Analysis

The adapter is capture-oriented: `map_issue()` returns number, state, stateReason, title, body,
author, authorAssociation, external, labels, url, and timestamps only. `issue list` accepts
`--label`, `--state`, `--page`, `--full` only. `issue link` only adds a sub-issue; there is no
unlink. `pipeline status` reports checks but no default branch, containment, or PR merge state.
`detect` returns issue/push repositories but no default branch. These are the RD-07 read
extensions RD-10 owns (AR-6–AR-8, AR-29).

The plan parser is read-only except `mark`; `parse_implements` returns raw matches. The migration
tool feature-qualifies every target through `_qualify()`, so `gh:12` would become
`<feature>/gh:12`. The roadmap skill documents the `T-NN` task lane in nested layout; the flat
layout gained the task lane in 3.2.0, but the template and roadmap skill still lack a `T-NN` row.
`make-plan` Phase 5 links only an RD row. The installer writes the marker from packaged names and
never prunes a removed skill. These are the reference/roadmap/installer gaps (AR-25–AR-29).

## File-size verdicts

| Path | Lines | Verdict | Reason / AR |
|------|-------|---------|-------------|
| `scripts/codeops_repo.py` | 3,284 | keep-whole (current) | One provider adapter: one envelope, one allowlist, one scrub choke point. The verdict is current; the registry row records 3,091 lines from 2026-12-01, while the file is now 3,284. Growth is tracked at phase end. AR-21. |
| `scripts/codeops_repo.spec.test.mjs` | 990 | keep-whole | One adapter-contract oracle; envelope, detection, config, doctor, scrubbing, and README checks share the fake CLI harness. Recorded 2026-12-02. |
| `scripts/codeops_repo_issues.spec.test.mjs` | 1,060 | keep-whole | One issue-command oracle; reads, fingerprints, create, mutations, and capture flows share the fake `gh` harness. Recorded 2026-12-02. |
| `scripts/codeops_plan.py` | 484 | under threshold | No verdict; source threshold 700. |
| `scripts/codeops_plan_migrate.py` | 332 | under threshold | No verdict. |
| `bin/install-skills.mjs` | 592 | under threshold | No verdict. |
| `skills/**`, `_shared/**` | — | excluded (docs-config) | Markdown protocols/skills are documentation, not source. |

New test files planned by this plan are created with one concern each and are not judged here; they
are measured at phase end. AR-21.

## Gaps Identified

### Gap 1: Adapter cannot supply the overview or close proof

**Current Behavior:** no assignee/milestone/native type/dependency fields, no assignee/author/
milestone/search filters, no unlink, no merge/containment proof.
**Required Behavior:** FR-5, FR-7, FR-8, FR-17 and the RD-07 read extensions.
**Fix Required:** AR-6–AR-8, AR-29; `03-01`.

### Gap 2: Tracking identity and batch actions are undefined

**Current Behavior:** the dashboard tracking section is `_none_`; `link` is excluded; `close` is
duplicate-only; no pre-selected closes.
**Required Behavior:** FR-12/FR-17 and the RD-09 revisions.
**Fix Required:** AR-25, AR-30; `03-02`.

### Gap 3: The skill, parser, roadmap, and installer do not know issues

**Current Behavior:** GitHub-only skill; RD-only `Implements`/Phase 5; the `T-NN` task lane is
documented for nested layout and the flat template lacks a `T-NN` row; the installer writes the
marker from packaged names and never prunes a removed skill.
**Required Behavior:** FR-1–FR-17.
**Fix Required:** AR-22–AR-29; `03-03`, `03-04`, `03-05`.

### Gap 4: The close loop and its consent are not wired

**Current Behavior:** the plan-end ledger is written after the commit; no live/archive reader; no
parent-last path; `Closes #n` can bypass the batch; `approve all` could include pre-selected closes.
**Required Behavior:** FR-8/FR-17 and AR-24/AR-29/AR-30.
**Fix Required:** `03-02`, `03-03`, `03-04`.

## Dependencies

### Internal Dependencies

- `scripts/codeops_repo.py` before the skill and close-loop phases.
- `_shared/issue-capture.md` before the skill/cluster/close phases.
- `scripts/codeops_plan.py`/migrate before make-plan/exec-plan reference phases.
- `_shared/layout-convention.md`/roadmap before the T-NN phase.
- The installer change before the README/release check.

### External Dependencies

- `gh` CLI ≥ the smoke-verified minimum; `--remove-sub-issue` capability (AR-8).
- GitHub REST issue, sub-issue, rules, check, and commit-to-PR APIs are already allowlisted;
  `GET /pulls/{n}`, `GET /pulls` (head/state), and `compare/{base}...{head}` are added by 03-01.
- Node 18+ and the existing fake `gh`/`git` fixtures; no new package.

## Risks and Concerns

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| GitHub REST lacks native blocked-by/type on some versions | Med | Med | Native-first with sub-issue/body fallbacks; disclose the degradation (AR-28). |
| `gh --remove-sub-issue` unavailable on an older client | Low | Med | `doctor`/capability check; report the residual links and never claim the invariant (AR-25). |
| Live/archive plan scan cost on a large repo | Med | Med | Shared bounded reader; 40 full-body cluster cap; close-check batch cap (AR-22, AR-24). |
| `Closes` auto-close bypasses the gate | High if kept | High | Use `Refs #n`; the batch/close-check is the only close path (AR-30). |
| Security-marked issue leaks into a plan | Low | High | Exclude at overview/cluster/plan intake; count only (AR-31). |
| Existing adapter tests break on new fields | Med | Med | Additive fields; update exact-shape assertions; run the full adapter suite. |
| Roadmap T-NN convention drift | Med | Med | Update `_shared/layout-convention.md` plus skill/template/stage-hooks; content tests (AR-27). |
