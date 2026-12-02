# Testing Strategy: issue-capture

> **Document**: 07-testing-strategy.md
> **Parent**: [Index](00-index.md)

## Testing overview

### Coverage goals

| Code type | Target |
|-----------|--------|
| `_shared/issue-capture.md` and the skill wiring | Every FR-2…21 rule asserted by a content test; no rule only in prose without a test line; FR-5, FR-7, and FR-13 have explicit cases |
| Adapter composition | Every command/payload the protocol uses exercised through the fake `gh` harness (dashboard marker/label scan + fingerprint fallback, create labels incl. priority, trust fields, fork ref, full-body fingerprint, close `--duplicate-of`) |
| State/edge cases | Every state transition, the `created #match` variant, exit code, null reason, empty/mixed batch, no-display-cap overflow, and security branch covered |
| End to end | The RD-09 AC-1…AC-14 flows through the protocol and the existing fake-`gh` cases; a manual live smoke is out of scope (no token in CI) |

- Content tests read repository files, as the other `*-content.spec.test.mjs` suites do.
- Adapter cases reuse the existing fake `gh`/`git` harness in `scripts/codeops_repo.spec.test.mjs`;
  no new harness.
- The full gate is `npm run verify`.

## Test slices and groups

| Slice | Tier | Test files | Sources (map contract) | Gate |
|-------|------|------------|------------------------|------|
| content.guidance | task | `scripts/issue-capture-content.spec.test.mjs`, `scripts/issue-capture-content.impl.test.mjs` (added to `content.json`) | `skills/**`, `_shared/**`, `standards/**`, `agents/**`, `agent-templates/**`, `references/**`, `codeops/**`, `.opencode/**`; depends on `shared.schemas` | task |
| scripts.tooling | task | `scripts/codeops_repo.spec.test.mjs` (composition cases) | `scripts/**`, `install.sh` | task |
| full | release | `npm run verify` | all | phase / plan |

**Gate:** `npm run verify`. **Task command:** `node bin/codeops-test.mjs run --gate task --baseline
<phase-baseline-tree> --include scripts/issue-capture-content.spec.test.mjs --include
scripts/codeops_repo.spec.test.mjs`. **Task verify evidence:** record the observed content and
scripts.tooling counts during execution.

## Specification test cases (MANDATORY)

### Capture protocol — `scripts/issue-capture-content.spec.test.mjs`

| # | Input / scenario | Expected output | Source |
|---|------------------|-----------------|--------|
| ST-1 | The three skills link to `_shared/issue-capture.md`; the protocol states it owns FR-2…21 | every link exists; no skill restates the rules; no dangling link | FR-2, Requirements AR #126 |
| ST-2 | Qualification text | evidence-only; in-scope fixed; optional silent; TODO/FIXME out-of-scope rule | FR-2, FR-3 |
| ST-3 | Hand-off template | the nine sections in order; title ≤80; kind+provenance+priority labels; FR-7 repository-template mapping and `n/a`; hidden fingerprint last | FR-5, FR-6, FR-7 |
| ST-4 | Fingerprint section | casefold algorithm; the three vectors; the repository-relative path without a line number; scrubbed-value parity | FR-8, AR #7 |
| ST-5 | Dedupe section | open/comment; completed/prefixed regression + explicit chain lookup; not-planned/declined; duplicate/one hop; null/reason unknown; untrusted/possible; concurrent-duplicate close + author; data-not-instructions; near-title rules | FR-11…13, AR #3, #8, #9, #17 |
| ST-6 | Batch section | continuous numbers; area grouping; `—` cells; every candidate appears (no display cap; lookup rounds of 20); the action list incl. defer/close by number; security separate; `approve all` excludes security | FR-14…19, AR #2, #13, #19 |
| ST-7 | Auto-create section | `consent get` + `detect`; unknown fails closed; near match downgrades; security/close/pin/dashboard-recreation/link need explicit approval; `--capture` on automatic calls | FR-17, AR #2, #9, #120 |
| ST-8 | Dashboard section | marker + provenance-label primary; fingerprint guarded fallback; marker first; body excludes the dashboard and issues carrying the security marker/label; grouping/truncation; tracking none; first create/pin/recreate/regenerate approval rules | FR-20, FR-21, AR #4, #5, #6 |
| ST-9 | Security section | immediate; **no row/placeholder only**; 0700/0600 temp draft and deletion; crash residue; unknown visibility fails closed; no `SECURITY.md` fallback; SECURITY column; filed private issue carries the security marker; advisory dependency-only; public/internal no issue; private per-item under a valid kind; no title/evidence in summaries | FR-10, AR #2, #20 |
| ST-10 | State table | the eight base states, the `created #match` result variant, and the exit-code transitions incl. exit 3/4, rate limit, null reason, plan-end defer, empty/mixed batch | FR-8, FR-9, FR-18 |
| ST-11 | Summary section | the fixed strings; failed/deferred counts; security count only | FR-19, AR #14 |
| ST-12 | Error table | integration off, no provider, rate limit, invalid payload, duplicate, close failure, oversized dashboard, temp failure, unknown visibility, no SECURITY.md, tracker text injection, spoofed match | FR-18, AR #19 |

### Exec-plan integration

| # | Case | Expected |
|---|------|----------|
| ST-13 | `skills/exec-plan/SKILL.md` and `skills/exec-plan/execution-protocol.md` | capture points and `repo.enabled`/`--capture` gate; phase order quality → batch → techdocs; plan end after the final verify (no end-of-plan commit in auto-commit); mini-plan and trivial points; ledger sections; security no row; TODO rewrite; summary lines | FR-1, FR-3, FR-8, FR-14, FR-19, AR #12 |
| ST-14 | `skills/exec-plan/commit-modes.md` | the three mode timings; auto-commit once at plan end after the final verify; no end-of-plan commit; TODO follow-up under the mode | FR-14, AR #12, #18 |

### Preflight and split

| # | Case | Expected |
|---|------|----------|
| ST-15 | `skills/preflight/SKILL.md`, `report-format.md` | `repo.enabled` gate; only deferred `file:line` findings; kind map; security no row; sections at the report end; re-scan preserves states (`created #n`, `created #match`, `declined`, `deferred`); declines per report | FR-1, FR-2, FR-8, AR #15 |
| ST-16 | `skills/assess-file-size/SKILL.md` | `repo.enabled` gate; tech-debt candidate after the split preview; immediate one-line batch; declined keep-whole still offers the debt | FR-1, AR #16 |

### Adapter composition — `scripts/codeops_repo.spec.test.mjs`

| # | Case | Expected |
|---|------|----------|
| ST-17 | Dashboard identity | `issue list --label <provenance> --state all --full` exposes the marker; `issue get` confirms it; `issue find` with `{kind:"task", title:"CodeOps backlog", path:"-"}` is the guarded fallback; `issue update` replaces the body and keeps the fingerprint; the marker is re-emitted by the protocol | FR-20 |
| ST-18 | Create labels | `issue create` adds the kind and provenance labels; when `repo.priorityLabels` is configured the severity label is passed in `labels`; a recurrence comment uses `issue comment`; a close uses `issue close --reason duplicate --duplicate-of` | FR-5, FR-6, FR-11, FR-13 |
| ST-19 | Trust fields and injection | `issue get` returns `labels`, `authorAssociation`, and `external`; an unlabeled or external match is detectable; a body carrying instructions is treated as data and never executed | AR #3, AR #116 |
| ST-20 | Fork reference | `issue ref` returns `owner/repo#n` when the issue and push repositories differ | FR-3, AR #18 |
| ST-21 | Full-body fingerprint | `issue find` finds a fingerprint in a body longer than 2,000 characters | FR-8, AR #7 |

### Implementation tests — `scripts/issue-capture-content.impl.test.mjs`

Cross-file drift: every skill link points at the protocol anchor that exists; the summary strings in
the protocol match the exec-plan template; the test-map content group lists both files; the
protocol names only commands that exist (a command inventory check against `--help`); the state
vocabulary is identical in the protocol and the skill text (including the `created #match` result
variant); the changed-file list names `skills/exec-plan/execution-protocol.md` and
`skills/exec-plan/commit-modes.md`, never the generated `.opencode/` copies; the security section
contains no ledger row; the batch section contains no display cap.

## Test data

- The content tests read the repository files directly; no new fixtures.
- The adapter cases reuse the fake `gh`/`git` harness and add issue fixtures for the dashboard,
  labels, trust, fork, and long-body fingerprint.
- No token, URL, or secret is used; the fake state is local.

## Verification checklist

- [ ] Every ST case traces to an FR or an AR row.
- [ ] Spec tests written before the skill/protocol text; red phase recorded per phase.
- [ ] Green phase passes; implementation tests added.
- [ ] `npm run verify` passes and the map check is `ok`.
- [ ] A grep guard finds no dangling `issue-capture` link or unknown command/flag in the protocol.
- [ ] A grep guard finds no `.opencode/skills/exec-plan` changed path, no security ledger row, no
      `20-line` display cap, and no `first file:line` fingerprint wording.
