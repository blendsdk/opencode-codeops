# Preflight Report: Repo Provider Script

> **Status**: ✅ PREFLIGHT PASSED — all 25 findings resolved
> **Iteration**: 2 (first scan + applied fixes)
> **Artifact**: Implementation plan at `plans/repo-provider-script/` (9 documents)
> **Audit target**: the plan folder only; the RD-07/08/09/10/11 requirements, schema, test map, and
> source code are context
> **Scan-start revision**: tree `d1770c2fe916ced86c4eeb2801463c5e1a3514ae` at commit
> `735dbd815e5811ef842acdae66848eae6dddfbe8`
> **Codebase Grounded**: 24 files and 12 command/API references examined; 46 artifact references
> mapped — 41 verified, 5 corrected or missing (PF-004/005/012/019/023)
> **Last Updated**: 2026-12-01 17:30
> **Auto-design**: active — policy version 1, root invocation `PF-RPS-20261201-1`; one blind
> challenger; user rulings PF-001, PF-002, PF-009
> **Modification set**: `plans/repo-provider-script/` (the audit target). No RD, schema, source, or
> test file was changed. The roadmap row is synced after the pass.

**Same-agent bias.** The plan was created in an earlier session by the same model family. The review
used a fresh blind challenger for the high-stakes batch and re-verified every external claim against
`gh 2.103.0` and the GitHub REST docs. A human review of the security paths (scrub, allowlist, log
gate) is still recommended before execution; this report does not substitute for it.

## Codebase Context Summary

**Tech stack:** an OpenCode 2 plugin (TypeScript entry `plugin/index.ts`), Python 3.8+ standard-library
helpers under `scripts/`, Node 18+ `node --test` suites, a six-group test map under `codeops/test-map/`,
and Markdown skills under `skills/` and `_shared/`.

**Architecture:** the plan adds one Python adapter, `scripts/codeops_repo.py`, following
`scripts/codeops_plan.py` (argparse/JSON/atomic writes) and `scripts/codeops_worktree_snapshot.py`
(argv-only Git calls). No adapter exists yet. Issue reads must use REST because `gh issue list` and
`gh issue view` do not expose `author_association`; `gh search issues --json` does, but search lags
and cannot page the full list.

**Key files examined:** the 9 plan documents; `requirements/RD-07-repo-provider-script.md` and the
RD-08/09/10/11 integration sections; `schemas/codeops-config.schema.json`;
`codeops/test-map/{scripts,content,policy}.json`; `package.json`; `AGENTS.md`; `README.md`;
`scripts/codeops_plan.py`; `scripts/codeops_worktree_snapshot.py`; `scripts/install_agents.py`
(sanitization reference); `scripts/codeops_file_size.spec.test.mjs`; `bin/codeops-test.mjs`; the
`gh` help pages for `issue list/view/close/create/edit/comment/pin/reopen`, `label list/create`,
`api`, and `auth status`; the GitHub REST docs for repository advisories, sub-issues, check runs,
and commit-to-PR/branch lookups.

**Verified facts:**

| Fact | Result |
|------|--------|
| `gh` version | 2.103.0 (`gh --version`) |
| `gh issue list/view --json` trust field | no `authorAssociation`; `gh search issues --json` has it |
| `gh issue close --duplicate-of` | exists; `--reason` accepts `completed\|not planned\|duplicate` |
| `gh label list` default | 30 (`-L, --limit int`, default 30) |
| `gh issue edit --add-sub-issue` | exists; `gh issue link` does not |
| GitHub advisory severity | `critical\|high\|medium\|low` (not `moderate`) |
| GitHub advisory vulnerabilities | `package:{name,ecosystem}`, `patched_versions` (not `package_name`/`patched_version`) |
| Required-check reads | `commits/{ref}/pulls` and `commits/{ref}/branches-where-head` exist but are absent from the plan's allowlist |
| RD-06 parallel state | `scripts/codeops_file_size.spec.test.mjs` is red; `scripts/codeops_file_size.py` is absent |
| Test map | `scripts.tooling` runs `scripts/**/*.test.mjs`; the current scripts suite takes ~37 s; the map budget is 90 s |
| Config file | `codeops/codeops.json` is absent in this repo; the committed schema has no `repo` property |

**Key observations.**

- The plan's safety foundation (scrub detector, closed allowlist, timeout/exit-4 runner) was scheduled
  in Phase 4, but Phase 2 ST-19 and Phase 3 ST-30 depend on it; the phase gates could not pass.
- The per-command result tables used ellipses, so the "no undefined caller contract" acceptance
  criterion was not met.
- The advisory payload used a vocabulary the GitHub API rejects.
- The closed allowlist omitted endpoints the required-check algorithm needs.
- The RD-06 red spec is inside the same `scripts.tooling` group every task/phase gate runs, so the
  plan needs an explicit baseline rather than a passing gate.

## Summary by Dimension

| # | Dimension | Findings | Highest severity |
|---|-----------|----------|------------------|
| 1 | Ambiguities | 4 | 🟡 |
| 2 | Implicit Assumptions | 0 | — |
| 3 | Logical Contradictions | 4 | 🟠 |
| 4 | Completeness Gaps | 6 | 🟠 |
| 5 | Dependency Issues | 1 | 🟠 |
| 6 | Feasibility Concerns | 1 | 🟠 |
| 7 | Testability | 3 | 🟠 |
| 8 | Security Blind Spots | 1 | 🟠 |
| 9 | Edge Cases | 0 | — |
| 10 | Scope Creep Indicators | 1 | 🟡 |
| 11 | Ordering & Sequencing | 2 | 🟠 |
| 12 | Consistency | 1 | 🔵 |
| 13 | Codebase Alignment | 1 | 🔵 |

## Summary by Severity

| Severity | Count | Status |
|----------|-------|--------|
| CRITICAL | 0 | — |
| MAJOR | 12 | All resolved |
| MINOR | 11 | All resolved |
| OBSERVATION | 2 | All resolved |

## Resolution Ledger

| PF | Severity | Root cause | Authority | Resolution | Status |
|----|----------|------------|-----------|------------|--------|
| PF-001 | 🟠 | Diagnostics exit semantics vs AC-2 | User ruling A | `detect`/`doctor` exit 0 with a report; provider-requiring commands exit 3; AC-2 narrowed | Resolved |
| PF-002 | 🟠 | Payload rule vs documented argv inputs | User ruling A | Rule narrowed to issue/comment content and label descriptions; filters/search/label names/colors are validated control inputs | Resolved |
| PF-003 | 🟠 | Create lookup misses label-dropped fork issues | Auto-design A | Label-agnostic recent-listing union + full-body scan before every retry | Resolved |
| PF-004 | 🟠 | PR/head endpoints absent from the allowlist | Auto-design A | Added `commits/{ref}/pulls` and `branches-where-head`; pin `base.repo` | Resolved |
| PF-005 | 🟠 | Advisory vocabulary and reconciliation gap | Auto-design A | API-aligned payload, `GET /security-advisories`, `SECURITY.md` contents checks, description marker | Resolved |
| PF-006 | 🟠 | Result shapes are ellipses | Auto-design A | Published per-type field tables and per-command results | Resolved |
| PF-007 | 🟠 | Per-command payload schemas undefined | Auto-design A | Published per-command payload table and bounded generic `scrub` payload | Resolved |
| PF-008 | 🟠 | Safety foundation scheduled after dependants | Auto-design A | Scrubbing, allowlist, timeout/exit-4, and clock seam moved to Phase 1; ST ranges reassigned | Resolved |
| PF-009 | 🟠 | RD-06 red spec blocks every gate | User ruling A | Recorded failing-test set before each gate; expiry when RD-06 lands | Resolved |
| PF-010 | 🟠 | Test-only timeout override is production-reachable | Auto-design A | Hidden `--test-clock` gate plus clamped env value | Resolved |
| PF-011 | 🟠 | Watch timeout test blows the 90 s budget | Auto-design A | Same clock seam covers the watch poll/deadline | Resolved |
| PF-012 | 🟠 | Three mutating commands and close reasons lack STs | Auto-design A | Added ST-41…ST-44 and close-reason mapping | Resolved |
| PF-013 | 🟡 | Doctor schema `repo`/missing-file contradiction | Auto-design A | Strip `repo` before validation; missing file is a warning | Resolved |
| PF-014 | 🟡 | `--capture` with no `repo` section undefined | Auto-design A | Absent section is disabled for `--capture` | Resolved |
| PF-015 | 🟡 | Redaction vocabulary/locations and fingerprint transform | Auto-design A | Published type/action table, JSON-Pointer locations, same transform for create/find/update/search | Resolved |
| PF-016 | 🟡 | Degraded `detect` field nullability | Auto-design A | `null` for every unresolved field | Resolved |
| PF-017 | 🟡 | Doctor check names/data sources/table format | Auto-design A | Published ordered check table and table columns | Resolved |
| PF-018 | 🟡 | Link/label/list/cap command details | Auto-design A | `gh issue edit --add-sub-issue`; desired-final label set; payload labels added; `--full` caps; list filters aligned | Resolved |
| PF-019 | 🟡 | Dashboard-marker lookup is RD-09 scope | Auto-design A | Removed the phrase; `issue get` returns the full body for RD-09 | Resolved |
| PF-020 | 🟡 | Python 3.8 API guard too narrow | Auto-design A | Extended denylist and boundary cases | Resolved |
| PF-021 | 🟡 | Stale→queued and absent-required aggregate | Auto-design A | Stale→none; any required none → aggregate none | Resolved |
| PF-022 | 🟡 | Log zip file/refusal/secret-types undefined | Auto-design A | Concatenated 0600 file, `cli-error` refusal, `secretTypes` | Resolved |
| PF-023 | 🔵 | "Only REST exposes author_association" | Auto-design A | Corrected: `gh search issues` has it; REST remains the full-listing source | Resolved |
| PF-024 | 🔵 | `issue get` grouped with the list query | Auto-design A | Split `/issues` and `/issues/{n}` | Resolved |
| PF-025 | 🟡 | Usage errors violate the one-JSON envelope | Auto-design A | Documented the exit-2/argparse exception; AC-4 narrowed | Resolved |

## Major Findings

### PF-001: Diagnostics exit semantics conflict 🟠 MAJOR

**Dimension:** Logical Contradictions · **Location:** 03-01 "Envelope and exit codes",
"Provider and repository detection" step 6, Error Handling; 07 ST-2; 00-index Activation
**Evidence:** RD-07 AC-2/FR-5 says "every command" exits 3 for Azure; AR #9 and the 00-index say
diagnostics exit 0 with a report; the plan's error table and ST-2 encoded both readings.
**Problem:** a caller cannot tell whether `detect`/`doctor` should return a provider report or an
error for Azure/unknown hosts; RD-08's setup flow needs the report, while the acceptance text needs
the exit 3.
**Options:** A) diagnostics always exit 0 with a report and warning; provider-requiring commands
exit 3 (AR #9); B) every command exits 3, including diagnostics (AC-2 literal); C) split `detect`
and `doctor`.
**Recommendation:** A — it keeps the diagnostics useful and matches the delegated activation
decision. The cost is an explicit narrowing of AC-2.
**Counterargument (challenger):** B follows AC-2 literally and only requires deleting the exit-0
sentence; A amends the requirements text.
**Decision:** User chose A. **Challenger:** diverged — B (literal AC-2). **Confidence:** High after
the user ruling. **Status:** Resolved — 03-01/07/01/99 updated; RD-07's "every command" wording is a
follow-up for its next requirements revision.

### PF-002: Payload rule contradicts the command surface 🟠 MAJOR

**Dimension:** Logical Contradictions · **Location:** 03-01 "Payload file"; 03-02 command table and
read path; RD-07 FR-8/FR-11
**Evidence:** 03-01 said "no title, body, label, or comment is accepted on argv", while the same
plan documents `issue search --title`, `issue list --label`, and `label create --name --color
--description`; AR #26 only moved `issue find` to a payload.
**Problem:** the implementer must either reject documented commands or violate the rule; ST-20/ST-22
assume the argv forms.
**Options:** A) narrow the rule to issue/comment content and label descriptions, keeping filters,
search text, and closed-set values as validated control inputs; B) move search and label create to
payloads; C) keep the blanket rule and change the surface.
**Recommendation:** A — it preserves RD-07's command surface and the security intent (no untrusted
issue content on argv) without a new payload step for read-only filters.
**Counterargument (challenger):** `--title` on argv still exposes query text in the process list, and
B is more uniform.
**Decision:** User chose A. **Challenger:** converged. **Confidence:** High. **Status:** Resolved —
03-01/03-02/07 updated.

### PF-003: Idempotent create misses a label-dropped fork issue 🟠 MAJOR

**Dimension:** Completeness Gaps · **Location:** 03-02 "Fingerprint" and "Labels"; 07 ST-14/ST-16
**Evidence:** the create lookup lists issues carrying the provenance label; GitHub drops labels when
the token lacks push/triage (AR #21); a timed-out create never reaches the label read-back that
would widen the lookup.
**Problem:** a retry after exit 4 on a fork can create a duplicate issue, breaking FR-9's retry
guarantee.
**Options:** A) union the label-filtered listing with the newest unlabeled issues and scan full
bodies; B) skip the label filter only when push/triage is known missing; C) accept the duplicate
risk.
**Recommendation:** A — the only option that restores the guarantee without relying on a permission
that can change between runs.
**Counterargument (challenger):** it doubles lookup work and still misses beyond the 1,000 cap; B is
cheaper when the permission is known.
**Decision:** AI — delegated by `--auto-design` (root `PF-RPS-20261201-1`); eligibility:
data-integrity mechanism within FR-9; rejected B/C; confidence High; counterargument as above.
**Challenger:** converged. **Status:** Resolved — 03-02/03-03/07/AR #21 updated.

### PF-004: Required-check resolution needs unlisted endpoints 🟠 MAJOR

**Dimension:** Dependency Issues · **Location:** 03-03 "Required checks" step 1 vs "API allowlist"
**Evidence:** the algorithm resolves an open PR's base branch and the branch whose head is the
commit, but the allowlist only has check-runs, status, Actions, rules, protection, and metadata;
GitHub exposes `GET /commits/{ref}/pulls` and `GET /commits/{ref}/branches-where-head`.
**Problem:** the required set cannot be resolved without a call the closed allowlist forbids; dropping
the resolution silently changes the required set.
**Options:** A) add the two read-only GETs and pin `base.repo`; B) use `gh pr` subcommands; C) resolve
only the push default branch and warn.
**Recommendation:** A — keeps the allowlist's read-only boundary while implementing FR-15.
**Counterargument (challenger):** a PR's base repository can be a third repository; the endpoint
widens the allowlist.
**Decision:** AI — delegated; eligibility: integration mechanism within FR-15/FR-21; rejected B/C;
confidence Med; the `base.repo` pin is part of the resolution.
**Challenger:** converged, with the `base.repo` addition. **Status:** Resolved — 03-03/07/99 updated.

### PF-005: Advisory payload and reconciliation do not match GitHub 🟠 MAJOR

**Dimension:** Feasibility Concerns · **Location:** 03-02 "Security advisory"; 03-03 allowlist; 07 ST-22
**Evidence:** GitHub's create-advisory API accepts `severity` `critical|high|medium|low` and
`vulnerabilities:[{package:{name,ecosystem}, vulnerable_version_range, patched_versions}]`; the plan
used `moderate`, `package_name`, and `patched_version`; the plan's reconciliation needs a draft list
but the allowlist had only POST; `SECURITY.md` presence needs a contents read.
**Problem:** a valid plan payload can be rejected with 422; a timed-out draft cannot be reconciled;
the `SECURITY.md` fallback cannot tell whether the file exists.
**Options:** A) align the payload to the API, add the draft-list GET and fixed contents checks, and
put the marker in the description; B) keep the plan vocabulary with an explicit translation layer and
add the reads; C) drop the advisory command to RD-09.
**Recommendation:** A — no translation layer, a stable marker, and the reads the reconciliation
needs.
**Counterargument (challenger):** A leaks GitHub's vocabulary into the neutral payload; B keeps
callers provider-neutral.
**Decision:** AI — delegated; eligibility: integration/interface mechanism within FR-22/AR #23;
rejected B/C; confidence High.
**Challenger:** converged. **Status:** Resolved — 03-02/03-03/07/99 updated.

### PF-006: Result shapes are not caller contracts 🟠 MAJOR

**Dimension:** Completeness Gaps · **Location:** 03-01 "Per-command result shapes"
**Evidence:** the table used `issue:{…}`, `items:[…]`, `comments:[{…}]`, `runs:[…]`, and `state:…`;
`issue create` omitted the `labelsDropped`/`labelsApplied` fields 03-02 defines; `pipeline
list/status/watch` shared one shape; `doctor` names were undefined.
**Problem:** RD-08/09/10/11 cannot code against the envelope, and AC-5's "no undefined caller
contract" is false.
**Options:** A) publish per-type field tables with types/nullability and per-command results; B)
reference the GitHub REST subset; C) leave to the dependent plans.
**Recommendation:** A — a neutral adapter should not bind callers to provider field names.
**Counterargument:** the tables add volume and can drift from REST.
**Decision:** AI — delegated; eligibility: interface mechanism within AR #12/AC-5; rejected B/C;
confidence High.
**Challenger:** converged. **Status:** Resolved — 03-01/03-02/03-03 updated.

### PF-007: Payload schemas and the `scrub` draft are undefined 🟠 MAJOR

**Dimension:** Completeness Gaps · **Location:** 03-01 "Payload file"; 03-03 `scrub`
**Evidence:** `issue update`, `comment`, `close`, `find`, `scrub`, and `advisory draft` take
different fields; the plan gave one create-shaped example and global bounds; `scrub` is the content
safety choke point but had no draft schema.
**Problem:** the caller cannot know which fields are required; unknown-field validation cannot be
implemented consistently; `scrub` may reject the drafts it exists to clean.
**Options:** A) a per-command payload table plus a bounded generic `scrub` object/string; B) one
union schema with per-command required subsets; C) inline payloads in a JSON schema file.
**Recommendation:** A — smallest implementation with a stdlib validator and the least caller friction.
**Counterargument:** tables are not machine-enforced; B is stronger if the validator grows unions.
**Decision:** AI — delegated; eligibility: interface mechanism within FR-8/FR-19; rejected B/C;
confidence High.
**Challenger:** converged. **Status:** Resolved — 03-01/03-03/07 updated.

### PF-008: Safety foundation is sequenced after its dependants 🟠 MAJOR

**Dimension:** Ordering & Sequencing · **Location:** 99 Phase 1–4; 07 ST-19/ST-30/ST-40
**Evidence:** Phase 2 (2.2.4) includes advisory scrubbing and Phase 2/3 build outbound issue/comment/
log paths, while the scrub detector is 4.2.1; ST-19 (Phase 2) needs the exit-4 timeout in 4.2.3;
ST-30 (Phase 3) needs the same timeout; ST-40 (Phase 4) needs the Phase 5 README change.
**Problem:** the Phase 2/3/4 green gates cannot pass as written, and the security choke point is a
late retrofit instead of the foundation the issue and pipeline paths use.
**Options:** A) move the scrub/allowlist/timeout/clock foundation to Phase 1, keep the CI-log hard
gate in Phase 4, and reassign ST ranges (ST-40 to Phase 5); B) keep the order and move the dependent
STs to Phase 4/5; C) accept red gates with a recorded exception.
**Recommendation:** A — spec-first order requires the foundation before its dependants; the phase
count can stay 37 by redistributing the existing tasks.
**Counterargument:** front-loading grows Phase 1 and may duplicate later test coverage.
**Decision:** AI — delegated; eligibility: implementation sequencing within the confirmed phases;
rejected B/C; confidence High.
**Challenger:** converged (A, with scrub assertions on the outbound paths). **Status:** Resolved —
99 Phase 1 now includes the foundation; ST-31…ST-34 in Phase 1, ST-37/38 in Phase 2, ST-35/36/39 in
Phase 4, ST-40 in Phase 5.

### PF-009: The parallel RD-06 red suite blocks every gate 🟠 MAJOR

**Dimension:** Ordering & Sequencing · **Location:** 99 execution rule and phase gates; 01 AC-8;
07 gate paragraph
**Evidence:** `codeops/test-map/scripts.json` runs `scripts/**/*.test.mjs`; `node bin/codeops-test.mjs
select --gate task --baseline HEAD --include scripts/codeops_repo.spec.test.mjs` selects
`scripts.tooling`; `scripts/codeops_file_size.spec.test.mjs` fails because
`scripts/codeops_file_size.py` is absent; the current scripts suite takes ~37 s.
**Problem:** every task/phase/plan gate is red for a reason outside this plan; the plan said "subject
to the RD-06 baseline" but had no mechanism to separate the failures.
**Options:** A) record the exact RD-06 failing-test set and require every gate failure to be in it;
B) exclude the RD-06 spec from the task/phase gate; C) sequence RD-07 after RD-06.
**Recommendation:** A — it preserves a green signal for this plan without weakening the full gate;
the exclusion expires when RD-06 lands.
**Counterargument (challenger):** a recorded red baseline can hide a new failure in the same file;
C is the only clean green gate.
**Decision:** User chose A. **Challenger:** converged. **Confidence:** High. **Status:** Resolved —
99/07/01/02 updated.

### PF-010: The "test-only" timeout seam is production-reachable 🟠 MAJOR

**Dimension:** Security Blind Spots · **Location:** 03-03 "Timeouts, retries, and rate limits"; 01 AC-6
**Evidence:** `CODEOPS_REPO_TEST_TIMEOUT` changes the 60 s per-call timeout and the 10/30 s backoff;
the plan called it test-only but gave no guard or bound.
**Problem:** an ambient variable can shorten mutations into false exit 4s or lengthen them into hangs;
the production timeout contract is not enforced.
**Options:** A) hidden `--test-clock` gate plus a clamped env value; B) a documented, bounded
developer knob; C) remove the seam and use an immediate fake.
**Recommendation:** A — preserves AC-6's "test-only" contract and makes accidental use unlikely.
**Counterargument (challenger):** B is auditable and cannot silently raise the defaults, but it
expands the supported surface.
**Decision:** AI — delegated; eligibility: testing/security mechanism within AC-6; rejected B/C;
confidence Med.
**Challenger:** diverged — B (bounded, documented developer knob). **Status:** Resolved — 03-03/01/07
use A; reopen if the project wants a supported developer knob.

### PF-011: The watch timeout test exceeds the task budget 🟠 MAJOR

**Dimension:** Testability · **Location:** 07 ST-26; 03-03 clock seam; `codeops/test-map/scripts.json`
**Evidence:** `pipeline watch --timeout 1` is a 60 s wait; the `scripts.tooling` group's `durationSec`
is 90; the current scripts suite takes ~37 s; the seam covered only the per-call timeout/backoff.
**Problem:** the task gate either exceeds the budget or the watch case is skipped, weakening the
spec.
**Options:** A) extend the clock/sleeper seam to the watch poll/deadline; B) allow fractional
`--timeout`; C) move the watch test to the phase gate.
**Recommendation:** A — one bounded test seam covers both timing paths without changing the
production CLI.
**Counterargument:** the test no longer exercises the real 60 s default.
**Decision:** AI — delegated; eligibility: testing mechanism; rejected B/C; confidence High.
**Challenger:** converged. **Status:** Resolved — 03-03/07/01 updated.

### PF-012: Mutating commands lack specification cases 🟠 MAJOR

**Dimension:** Testability · **Location:** 07 ST-1…ST-40; 03-02 command table
**Evidence:** `issue link`, `label create`, `issue reopen`, and the close-reason mapping had no ST
case, while 07 claimed every RD-07 FR was exercised; `gh issue close --reason` accepts `not planned`
with a space, so the mapping was also untested.
**Problem:** mutating paths could be wrong without a failing oracle; the plan's coverage claim is
false.
**Options:** A) add ST-41…ST-44 (link, label create, reopen, close reasons); B) cover them in impl
tests; C) narrow the claim.
**Recommendation:** A — the spec file is the immutable oracle for FR behavior; impl tests are not.
**Counterargument:** four more cases add task-gate time and duplicate impl coverage.
**Decision:** AI — delegated; eligibility: testing strategy within FR-8/FR-11; rejected B/C;
confidence High.
**Challenger:** converged. **Status:** Resolved — 07/99/03-02 updated.

## Minor Findings

| PF | Finding | Resolution |
|----|---------|------------|
| PF-013 | Doctor validates the whole config against a schema with `additionalProperties:false` and no `repo`, yet promises a `repo` warning; this repo has no `codeops/codeops.json`. | Strip `repo` before validation; a `repo` section is a warning; a missing file is `config-missing`. 03-01/07 updated. |
| PF-014 | `--capture` with an absent `repo` section was undefined. | An absent section is treated as `enabled:false` for `--capture`; explicit commands still run. 03-01/07 updated. |
| PF-015 | Redaction types/locations were undefined; the fingerprint's scrub dependence was stated only in 03-03. | Published the type/action table, JSON-Pointer locations, the entropy boundary case, and the same transform for create/find/update/search. 03-03/07 updated. |
| PF-016 | Degraded `detect` fields had no nullability contract. | `provider`, `host`, repositories, `visibility`, and `cli` are `null` when unresolved. 03-01/07 updated. |
| PF-017 | Doctor check names, data sources, and table format were undefined. | Published the 13-row ordered check table and the `Check \| Status \| Detail` table. 03-01/07 updated. |
| PF-018 | `issue link` mechanism, update-label semantics, payload labels, list filters, and `--full` caps were ambiguous. | `gh issue edit --add-sub-issue`; desired-final label set; payload labels added; list filters aligned to the command surface; `--full` caps 1,000/2,000 and 1,000 comments. 03-01/03-02/03-03/07 updated. |
| PF-019 | "dashboard-marker lookup" is an RD-09 behavior in an RD-07 plan. | Removed the phrase; `issue get` returns the full body for RD-09's own lookup. 03-02/07 updated. |
| PF-020 | The Python 3.8 API guard scanned only four names. | Extended the denylist to `removesuffix`, `graphlib`, `functools.cache`, `math.lcm`, `ast.unparse`, `random.randbytes`, and kept the 3.8 AST parse. 07 updated. |
| PF-021 | `stale`→`queued` holds a terminal check to the watch timeout; the aggregate omitted required-`none` precedence. | `stale`→`none` with a warning; any required `none` → aggregate `none`; empty rules → `required:"all"`. 03-03/07/AR #19 updated. |
| PF-022 | A zip log had no single-file format; the unsafe-log refusal used an undefined "permission-denied-class"; the result lacked `secretTypes`. | Concatenate scrubbed entries with headers into one 0600 file; unsafe → `cli-error` with the types in the warning and no file; `secretTypes` on the redacted result. 03-03/03-01/07 updated. |
| PF-025 | "Every command prints one JSON object" conflicts with argparse's exit-2 usage error. | Documented the usage-error exception and narrowed AC-4. 03-01/01/07 updated. |

## Observations

| PF | Observation | Resolution |
|----|-------------|------------|
| PF-023 | 03-02 said `author_association` is "only exposed by REST"; `gh search issues --json authorAssociation` exists. | Corrected the rationale: `gh issue list`/`view` lack it; search has it but cannot page the full list, so REST remains the source. |
| PF-024 | 03-02 grouped `issue get` with the `GET /issues` list query. | Split `/issues` (list) and `/issues/{n}` (get). |

## Auto-design Provenance

**Shared fields.** Authority: AI — delegated by `--auto-design`. Policy version: 1. Root invocation:
`PF-RPS-20261201-1`. Objective: make the RD-07 plan executable, testable, and safe within the
confirmed scope. Eligibility: implementation mechanisms, interfaces, testing strategy, and
sequencing that stay inside RD-07 and the user's confirmed scope. Hardening: one blind challenger
received the CRITICAL/MAJOR batch without my picks; its per-finding verdicts are above.

**Per-finding record.** The detailed blocks for PF-003…PF-008 and PF-010…PF-012 carry the delegated
marker, evidence, rejected alternatives, strongest counterargument, confidence, and reopening
trigger. The minor/observation resolutions (PF-013…PF-025) use the same authority and the in-context
Layers 1–2; they are interface/mechanism corrections inside the same scope and are listed with their
evidence above. No delegated resolution waived a risk, dismissed a critical/major finding, expanded
the product scope, or changed a reserved decision.

**Reopening triggers.** PF-003: the 1,000-issue cap or a label-agnostic listing becomes infeasible.
PF-004: GitHub changes the PR/branch endpoints. PF-005: the advisory API changes or RD-09 moves the
target. PF-006/PF-007: a dependent plan needs a field or payload shape not tabled. PF-008: a phase
cannot be rebalanced without moving the log gate. PF-010: the project adopts a supported developer
knob. PF-011: the test runner gains a per-case timeout. PF-012: a new mutating command is added.

## Iteration 2 Verification

**Fixes applied to the audit target.**

| File | Change |
|------|--------|
| `00-index.md` | Preflight report indexed; minimum baseline now names issue/comment content; related files updated |
| `01-requirements.md` | Preflight decisions recorded; AC-1 (AC-2/AC-4 narrowing), AC-2, AC-5, AC-6, AC-8 updated |
| `02-current-state.md` | RD-06 risk mitigation now the recorded failing set |
| `03-01-cli-and-provider.md` | Diagnostics exit 0; `--capture` default; payload rule/table; result types and item shapes; doctor check table/schema strip; allowlist summary; usage-error exception; testing requirements |
| `03-02-issue-operations.md` | REST rationale; list/get split; caps; full-body get/find; search scrub; fingerprint transform; label-agnostic create lookup; payload/update labels; link/reopen/advisory reconciliation; API-aligned advisory payload; error table; ST coverage |
| `03-03-pipeline-and-safety.md` | Status/aggregate mapping; PR/head endpoints and `base.repo` pin; caps; scrub type/action/location table; fingerprint/search transform; log concatenation/refusal/`secretTypes`; allowlist; hidden test clock; exit-4 reopen/link/advisory; error table |
| `07-testing-strategy.md` | ST-2/3/4/6/7/8/12/14/15/16/18/19/20/22/23/24/25/26/27/28/30/32/33/35/39 updated; ST-41…ST-44 added; gate baseline; impl/test-data/checklist |
| `99-execution-plan.md` | Phase 1 now the CLI/provider + safety foundation; Phase 4 the log/portability gate; ST ranges reassigned; RD-06 baseline execution rule; counts stay 37 |
| `00-ambiguity-register.md` | AR #19/#21 amended; preflight amendments note |
| `00-preflight-report.md` | This report |

**Verification checks.**

- `python3 scripts/codeops_plan.py --plan plans/repo-provider-script --json` reports 37 tasks, 0
  problems, lifecycle Ready; the phase table and task lines agree.
- The ST identifiers in 07 (1–44) and the 99 phase ranges agree: Phase 1 → ST-1…10, 31…34; Phase 2 →
  ST-11…22, 37, 38, 41…44; Phase 3 → ST-23…30; Phase 4 → ST-35, ST-36, ST-39; Phase 5 → ST-40.
- No `${PLUGIN_ROOT}` or `.codex/` reference was added; the plan remains host-agnostic.
- The plan folder is Markdown-only; no source, schema, or test file was changed. The test suite is
  not run as part of this docs-only audit; its red RD-06 baseline is recorded, not waived.
- Codebase re-check: `gh` 2.103.0 facts, the test-map glob, the schema's `additionalProperties:false`,
  and the GitHub advisory/check-run docs still match the plan.

**Same-agent adversarial questions.** *What did I assume during creation that I may be confirming?*
That the plan's result tables were sufficient because the dependent RDs would fill them — the tables
were not contracts. *What external convention might this violate?* GitHub's advisory enum/field names
and its fork/PR endpoint semantics; both were corrected. *What would a domain expert flag?* That a
security choke point scheduled last is a security defect, not a hardening task; PF-008 moves it
first.

## Follow-ups

1. **RD-07 requirements text.** PF-001 narrows AC-2's "every command"; PF-025 narrows AC-4's usage-error
   case. The plan records the interpretation. The RD-07 owner should align the wording at the next
   requirements revision; this report does not modify the requirements document.
2. **RD-06 handoff.** The recorded failing set is `scripts/codeops_file_size.spec.test.mjs` (missing
   `scripts/codeops_file_size.py`). Re-record it at each phase gate; drop the exclusion when RD-06
   lands.
3. **Live smoke.** The manual private-sandbox run remains a release checklist item, not a plan gate.
4. **Roadmap.** This pass advances the RD-07 plan row to **Plan Preflighted** (🔬).

## Pass Verdict

**✅ PREFLIGHT PASSED — all 25 findings resolved.** No unresolved CRITICAL or MAJOR finding remains;
no finding was dismissed, deferred, or silently waived. The plan is ready for `exec-plan` within the
recorded RD-06 parallel baseline and the RD-07 AC-2/AC-4 interpretations above.
