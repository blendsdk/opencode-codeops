# Preflight Report: RD-13 — deliver (Take a Tracker Issue Through CodeOps) — Iteration 2

> **Status**: ✅ PREFLIGHT PASSED — all 19 findings resolved (1 critical, 17 major, 1 minor delegated by `--auto-design`; 0 accepted, 0 pending)
> **Iteration**: 2 (fix verification and bounded re-scan)
> **Previous Iteration**: 19 findings — all 19 resolved
> **This Iteration**: 0 new findings
> **Carried Forward**: none
> **Artifact**: Single requirement document at `requirements/RD-13-deliver.md`
> **Iteration 2 git blob**: `7158bd7b6f1c5f6b610e8c8f9d76743371ba360f`
> **Iteration 2 SHA-256**: `f6b1f62d7cd9bd49747fa8854c9b52ee7daa366bc6ef0a7715817a861c9d032d`
> **Iteration 1 git blob / SHA-256**: `1846f91f8637d581e1a79ee4aca184341c6c5b97` / `062d6156f743245b9cd37130378b0eecc72cbc847ff9afa74b61dd441b2f5d2c`
> **Codebase Grounded**: ~35 source/skill/protocol/test files examined; 45 references mapped, 43 verified against repository code or the installed OpenCode 2.5.1 binary; 2 external/live behaviors unverified
> **Independence**: fresh-context audit plus one independent general-subagent challenger for the CRITICAL/MAJOR batch; same-model/effort across author and auditor is possible and was not verifiable from the repository
> **Auto-design**: active; root invocation ID `pf-rd13-20261221-01`; policy version 1; complete delegated provenance in §Delegated authority record.
> **Effort**: high→unavailable (helper recorded in iteration 1; no plugin capability line was observed, so applied mapping is unknown)
> **Last Updated**: 2026-12-21

## Audit scope

| Item | Value |
|---|---|
| **Audit target** | `requirements/RD-13-deliver.md` (single requirement; Status `Review`) |
| **Context documents** (read as evidence, not audited) | RD-07, RD-08, RD-09, RD-10, RD-11; `requirements/00-ambiguity-register.md` (deliver register AR-132 … AR-159); `requirements/README.md`; `plans/00-roadmap.md`; `skills/make-plan/{SKILL.md,zero-ambiguity-gate.md,templates.md}`; `skills/preflight/{SKILL.md,dimensions.md,report-format.md}`; `skills/exec-plan/{SKILL.md,execution-protocol.md,commit-modes.md}`; `skills/git-commit/SKILL.md`; `skills/issues/SKILL.md`; `skills/roadmap/SKILL.md`; `_shared/{issue-capture.md,ci-watch.md,auto-design.md,zero-ambiguity-gate.md,scope-expansion-control.md,quality-profile.md,layout-convention.md,reasoning-effort.md}`; `scripts/{codeops_repo.py,codeops_plan.py,codeops_effort.py}`; `bin/lib/enhance-command.mjs`; `plugin/index.ts`; `package.json`; `node_modules/@opencode/schema/dist/{form.js,question.js}`; local `opencode v2.5.1` CLI help and binary strings |
| **Modification set** | `requirements/RD-13-deliver.md` (target-local fixes), this report, and the RD-13 row in `plans/00-roadmap.md` after the pass. Context documents (RD-07 … RD-11, skills, shared protocols, scripts) are unmodified; their required changes are recorded as implementation wiring in RD-13. |
| **Scope mode** | strict — no optional additions are reported as findings |
| **Confirmed baseline** | RD-13 Feature Overview, FR-1 … FR-16, Technical Requirements, Integration Points, Security Considerations, Acceptance Criteria 1 … 14; AR-132 … AR-159 (AR-133 superseded by AR-144; AR-147 approves adapter `pr create`) |
| **Domain lenses** | Distributed and concurrent; Data and migration (selected by the RD-13 Ambiguity Register). An additional external-standard check was run for the OpenCode CLI flags and question-cancellation text against installed OpenCode 2.5.1. |

**Same-agent bias note:** The artifact was created before this session, so this is not a same-session review. The author's model/session is not recorded in the artifact; a fresh-context independent challenger was used for the high-stakes batch, but the audit and author may share model-family blind spots. Behaviour bound to OpenCode 2.5.1 was checked against the installed CLI/binary, not from memory. Live end-to-end `opencode run` model behaviour was not exercised.

**Repository hint:** `Repo integration is off — run setup-repo to enable issue capture and CI watching.` No `codeops/codeops.json` exists in this repository, so no preflight issue-capture candidate sections or adapter calls were made.

---

## Codebase Context Summary

**Tech stack:** OpenCode 2 plugin (`@opencode/plugin` 2.x; installed CLI `opencode v2.5.1`); TypeScript plugin entry; Markdown skills and shared protocols; Python 3.8+ standard-library adapter/tooling; Node `--test` suite (`npm run verify`).

**Architecture:** Flat CodeOps repository. Skills live in `skills/`, shared protocols in `_shared/`, Python tools in `scripts/`, the plugin in `plugin/` with framework-free helpers in `bin/lib/`, and generated agents in `agents/`. The single tracker/CI adapter is `scripts/codeops_repo.py`; the read-only plan parser is `scripts/codeops_plan.py`.

**Key files examined:**

- `scripts/codeops_repo.py` — command surface, envelope, allowlist, issue/comment mapping, capture gate, scrubbing, git/gh runner.
- `scripts/codeops_plan.py` — plan discovery, `Implements` parsing, task state, close ledger.
- `skills/make-plan/SKILL.md`, `zero-ambiguity-gate.md` — issue-built planning, Phase 1.3, Phase 1C gate, coverage hunt, Phase 2/5.
- `skills/preflight/SKILL.md`, `report-format.md` — `--auto-design`, `--continue`, report persistence, pass tiers, iteration rules, apply-fixes authority.
- `skills/exec-plan/SKILL.md`, `execution-protocol.md`, `commit-modes.md` — resume, `[~]` handling, commit format, issue batch timing, plan-end hooks.
- `skills/git-commit/SKILL.md` — commit-authority and `Refs:` trailer format.
- `_shared/issue-capture.md`, `_shared/ci-watch.md`, `_shared/auto-design.md`, `_shared/zero-ambiguity-gate.md`, `_shared/layout-convention.md` — owning contracts referenced by RD-13.
- `bin/lib/enhance-command.mjs`, `plugin/index.ts` — `/enhance` command registration pattern.
- `node_modules/@opencode/schema/dist/form.js`, `question.js` — structured cancellation state and question prompt schema.

**Key observations verified against code:**

- `codeops_repo.py` `detect` returns provider, host, issue/push repository, visibility, CLI path/version, and `signedIn` only — no authenticated account/login (`scripts/codeops_repo.py:1664-1694`). Comment mapping returns `author`, `authorAssociation`, `createdAt`, and `url` with `external: true` (`:1459-1470`). There is no `/user` or branch-read endpoint in `API_TEMPLATES` (`:138-171`). `_validate_ref` rejects `:` (`:2697-2702`).
- Capture consent uses `require_capture` only for `issue create`/`issue comment` when `--capture` is passed and for pipeline commands (`scripts/codeops_repo.py:1324-1334`, `:4071-4085`, `:4146`). Other explicit mutations call only `require_provider`.
- `issue get --full` returns full issue body, mapped comments up to 1,000, and `truncated: len(comments) >= comment_cap` (`scripts/codeops_repo.py:1976-2013`, `:99-100`). Blocked-by readability is surfaced only as free-form warnings (`:1948-1974`).
- `issue comment` is idempotent by exact scrubbed text or an operation marker (`scripts/codeops_repo.py:2179-2182`, `:2288-2299`).
- `make-plan` Phase 1C blocks `00-index.md` and `99-execution-plan.md` until the gate passes (`skills/make-plan/zero-ambiguity-gate.md:10-13`; `skills/make-plan/SKILL.md:183-184`, `:414-442`). Phase 2 creates the plan folder/documents after the gate (`skills/make-plan/SKILL.md:446-450`). Nested layout may require confirming the target feature before the path exists (`:123-128`).
- `codeops_plan.py` discovers plans only by `99-execution-plan.md` (`scripts/codeops_plan.py:466-475`) and reads `Implements` from `00-index.md` (`:298-329`).
- Preflight saves reports as `00-preflight-report.md` with a status header, and `Plan Preflighted` is inferred from a passing set-wide report (`skills/preflight/SKILL.md:260-276`; `skills/roadmap/SKILL.md:128-134`). Plan documents have no "preflight pass line". `preflight --continue` reads `_preflight-notes.md`; notes are deleted on completion (`skills/preflight/SKILL.md:314-332`). Preflight requires explicit instruction to apply fixes (`:20`, `:208-209`; `skills/preflight/report-format.md:170-185`).
- `_shared/auto-design.md` activates only from an exact user-supplied token, assigns a root invocation ID, propagates downward-only context, and lists a closed supported-workflow allowlist: `make-requirements`, `make-plan`, `preflight`, `exec-plan` (`:12-32`, `:126-129`).
- Existing child skills ask questions in chat (`skills/make-plan/SKILL.md:241`, `:354-356`, `:421`; `skills/preflight/SKILL.md:201-207`; `skills/exec-plan/SKILL.md:86-92`, `:348-353`), not through the question tool.
- Commit trailers are `Refs: #12` / `Refs: <issue ref>` across `skills/exec-plan/commit-modes.md:147-151`, `skills/git-commit/SKILL.md:39-44`, `skills/exec-plan/SKILL.md:146-150`, and RD-10 `:141-150`, `:356-357`; the PR-description line is `Refs #12` (RD-10 `:149`, `:364`).
- The installed OpenCode 2.5.1 CLI supports `opencode run --auto --archived` (`opencode run --help`). Its binary contains both `This non-interactive run cannot ask the user questions, so the question was cancelled. Continue without an answer; make reasonable assumptions and state them.` and a colon variant, plus a separate permission-rejection message. `Form.State` cancellation can carry an optional message (`node_modules/@opencode/schema/dist/form.js:113-114`, `:127`).

---

## Summary by Dimension

| # | Dimension | Findings | Highest Severity |
|---|-----------|----------|------------------|
| 1 | Ambiguities | 3 | 🟠 MAJOR |
| 2 | Implicit Assumptions | 0 | — |
| 3 | Logical Contradictions | 2 | 🟠 MAJOR |
| 4 | Completeness Gaps | 1 | 🔴 CRITICAL |
| 5 | Dependency Issues | 1 | 🟠 MAJOR |
| 6 | Feasibility Concerns | 1 | 🟠 MAJOR |
| 7 | Testability | 2 | 🟠 MAJOR |
| 8 | Security Blind Spots | 1 | 🟠 MAJOR |
| 9 | Edge Cases | 0 | — |
| 10 | Scope Creep Indicators | 0 | — |
| 11 | Ordering & Sequencing | 1 | 🟠 MAJOR |
| 12 | Consistency | 2 | 🟠 MAJOR |
| 13 | Codebase Alignment | 5 | 🟠 MAJOR |

## Summary by Severity

| Severity | Count | Status |
|----------|-------|--------|
| 🔴 CRITICAL | 1 | 1 resolved (delegated) |
| 🟠 MAJOR | 17 | 17 resolved (delegated) |
| 🟡 MINOR | 1 | 1 resolved (delegated) |
| 🔵 OBSERVATION | 0 | — |

**Verdict:** ✅ **PREFLIGHT PASSED** — all 19 findings resolved; iteration 2 re-scan found 0 new findings. No accepted notes or deferred findings remain.


## Iteration 2 — Fix verification

**Changes applied to `requirements/RD-13-deliver.md`:** planning resume/discovery and layout rules; preflight pass/staleness/`--continue` states; question-tool mode protocol and failure mapping; adapter read extensions (account login, default branch, branch read); security-question no-status exception; fix-authority wording; auto-design supported-workflow wiring; commit trailer `Refs:` correction; restatement removal with explicit overrides; candidate-batch precedence; explicit rerun state machine and `done` predicate; deliver register/answer grammar/hash/scrub/bounds; workspace predicates; planning reuse/baseline contract; complete `pr create` contract; expanded acceptance criteria and testing approach; `/deliver` parser/usage; report/status v1 shapes and reason rules.

**Fix verification (all 19 findings):** each finding below carries an `Iteration 2 evidence` line mapping it to the revised RD-13 section and acceptance criterion. The previously contradictory rules now align with the owning contracts: make-plan Phase 1C gate, preflight report/notes artifacts, exec-plan `[~]` and plan-end hooks, `_shared/auto-design.md`, `_shared/ci-watch.md`, `_shared/issue-capture.md`, RD-10 `Refs:` commit trailer vs PR-body `Refs`, and adapter allowlist/gating (`scripts/codeops_repo.py`).

**Regression check and bounded fresh scan:** re-read the revised RD-13 across all 13 dimensions and re-checked the cited code paths: no new ambiguity, contradiction, dependency gap, phantom reference, or untestable criterion was found. `skills/issues/SKILL.md:143` remains a context-document inconsistency; RD-13 records its correction as implementation wiring (not modified in this target-local pass).

**Verification commands:** `npm run verify` passed — typecheck clean, 1,758 tests passing with 0 failures and 0 skipped, version parity `5.2.0`. No implementation files were changed; the requirements-only edits do not require code tests beyond repository verification. Files modified: `requirements/RD-13-deliver.md`, this report, and the RD-13 roadmap row.

**Independence/effort note:** iteration 2 used the same fresh-context audit plus the recorded independent challenger; no new high-stakes finding arose. Effort request was cleared after iteration 1; no applied mapping was observed.

---

## Findings

### PF-001: Rerun cannot resume make-plan before Phase 1C, and plan discovery cannot find a parked plan 🔴 CRITICAL

**Dimension:** 4 — Completeness Gaps (related: 11 Ordering & Sequencing, 13 Codebase Alignment)
**Location:** `RD-13:58-64` (FR-4), `RD-13:76-88` (FR-7), `RD-13:100-116` (FR-9), `RD-13:117-122` (FR-10)
**Codebase Evidence:** `skills/make-plan/zero-ambiguity-gate.md:10-13` blocks every plan document except `00-ambiguity-register.md` until Phase 1C passes. `skills/make-plan/SKILL.md:183-184`, `:414-442`, `:446-450` confirm the gate precedes plan-folder document creation, while `:123-128` can require a feature-name question in nested layout. `scripts/codeops_plan.py:466-475` discovers plans only by `99-execution-plan.md`; `:298-329` reads `Implements` from `00-index.md`.

**The Problem:** A headless run parks its first plan question during Phase 1/1A/1C (scope, coverage hunt, reserved gate item, file-size split, complexity escalation). At that point the plan folder exists only as a persisted register, or may not exist at all, and `00-index.md`/`99-execution-plan.md` are deliberately absent. FR-7 step 2 writes questions into "the plan's `00-ambiguity-register.md`" without defining where that file is created (especially for an intake scope question or an unresolved nested-layout feature). On rerun, FR-10 step (2) "find the plan whose `Implements` includes `gh:N`" is impossible because `Implements` is gate-blocked and `codeops_plan.py` does not discover plan folders without `99-execution-plan.md`; stage (3) then sends the incomplete plan to preflight. There is no stage that resumes make-plan with the accepted answers. This breaks the primary park → answer → continue journey for almost every real planning question.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Add an explicit planning stage before preflight: discover the parked plan by the branch plus a durable deliver/issue link in the persisted register (never by gate-blocked `Implements`), create the register path before parking with layout-aware resolution (including handling the nested feature-name question), and resume the same make-plan folder/register until Phase 1C and all plan documents exist | Preserves the register as the single answer store (AR-145) and make-plan's gate; makes a kill/rerun safe | Requires an explicit link marker/rule and a defined make-plan resume contract |

**Considered and dropped:** keying discovery on `Implements` before Phase 1C (impossible under the gate), keeping question state only in comments (contradicts AR-145's register-based answer reading), and creating an RD for issues (out of scope, AR-144).

**Recommendation:** Option A, refined by the challenger — use one deterministic discovery path on `codeops/issue-N` (extend the shared plan/register discovery rather than adding an ad-hoc scan), require a single candidate or fail closed, fix the plan folder name for deterministic reruns, create the folder/register when needed for both layouts, and resume `make-plan` on that same folder with stable question IDs until Phase 1C passes.

**Confidence:** High. **Hardening:** Challenger: converged — recommended A with a single-discovery fail-closed refinement.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-4 (`issue-N` plan naming, linked-RD context), FR-7 (workspace-first, register path, stable Q IDs), FR-10 stages 2–3 (register marker discovery and planning resume), Technical Requirements Layout/Serialized formats/Wiring, AC-16.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-001; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-002: "Preflight pass line" and `preflight --continue when a report exists` do not match preflight's artifacts or resume contract 🟠 MAJOR

**Dimension:** 13 — Codebase Alignment (related: 3 Contradiction, 7 Testability)
**Location:** `RD-13:65-69` (FR-5), `RD-13:93-99` (FR-8), `RD-13:117-122` (FR-10)
**Codebase Evidence:** Preflight saves `00-preflight-report.md` with a status header (e.g., `✅ PREFLIGHT PASSED` / `✅ PREFLIGHT PASSED WITH NOTES` / `❌ BLOCKED`) and records the target (`skills/preflight/SKILL.md:260-276`; `skills/preflight/report-format.md:67-107`; `skills/roadmap/SKILL.md:128-134`). No plan document has a "preflight pass line"; the roadmap treats a passing set-wide report as the evidence. `preflight --continue` resumes an interrupted session using `_preflight-notes.md` and deletes the notes on completion (`skills/preflight/SKILL.md:314-332`). Iteration rules allow iteration 2 and a bounded iteration 3, and forbid automatic iteration 4 (`skills/preflight/SKILL.md:298-312`; `skills/preflight/report-format.md:199-212`); no "iteration cap" constant exists.

**The Problem:** FR-10's stage (3) cannot reliably decide whether a plan is preflighted: a completed passing report has no plan line to check; a blocked report exists too, and a report can exist while notes are absent. Running `preflight --continue` when a report exists but no notes file exists is undefined by the preflight skill; if the report is complete/blocked, `--continue` is not the resume path. FR-5 and FR-8 also refer to an undefined "iteration cap" instead of the bounded iteration rule. This can loop preflight, skip it, or misroute a blocked plan to execution.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Define the pass evidence as the plan folder's passing set-wide `00-preflight-report.md` status (linking `report-format.md` and the roadmap rule); route states explicitly: no report → fresh preflight; notes present / in-progress report → `--continue`; blocked/completed report with unresolved findings → stop or rerun per FR-8; replace "iteration cap" with the preflight iteration rule | Uses existing artifacts and roadmap semantics; no new state | Requires inspecting report header/status and notes consistently |
| B | Add a new "preflight passed" stamp line to plan documents and use it as the stage-3 marker | Simple grep in plan | Creates a second source of truth contradicting the roadmap/preflight report rule; requires preflight changes and migration for existing plans |

**Recommendation:** Option A, refined by the challenger — define pass as a passing set-wide `00-preflight-report.md` whose recorded artifact hash matches the current plan blob (reuse preflight's staleness rule through one shared reader); explicitly separate no-report, in-progress-notes, completed-blocked, completed-pass-stale, and completed-pass transitions; link the cap to preflight's "no automatic iteration 4" rule.

**Confidence:** High. **Hardening:** Challenger: converged — recommended A with artifact-hash staleness and explicit state transitions.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-5 pass evidence/staleness/iteration bound, FR-10 stage 4 (report/notes/blocked/stale transitions), AC-16.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-002; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-003: The headless mode signal cannot drive failure stops, and existing child skills do not use the question tool 🟠 MAJOR

**Dimension:** 6 — Feasibility Concerns (related: 1 Ambiguity, 3 Contradiction, 7 Testability)
**Location:** `RD-13:65-75` (FR-5/FR-6), `RD-13:76-99` (FR-7/FR-8), `RD-13:209-214` (Mode signal)
**Codebase Evidence:** Existing skills ask the user in chat rather than through the question tool: `skills/make-plan/SKILL.md:241`, `:354-356`, `:421`; `skills/preflight/SKILL.md:201-207`; `skills/exec-plan/SKILL.md:86-92`, `:348-353`. The mode signal exists only when the question tool is actually called and cancelled. The installed OpenCode 2.5.1 binary contains the quoted cancellation text plus a second colon variant and a separate permission-rejection message (`This non-interactive run cannot ask the user for permission, so the request was rejected. Continue without this action.`). The binary also contains `The question couldn't be shown to the user in this client. Continue without an answer: make reasonable assumptions and state them, or ask the user in your reply if you can't proceed.` and `Permission denied: question`. `Form.State` cancellation carries an optional message (`node_modules/@opencode/schema/dist/form.js:113-114`, `:127`), so generic cancellation and non-interactive cancellation are not structurally identical in the schema.

**The Problem:** FR-8 says failures stop "on the command line" and "in the TUI these pauses behave as they do today", but the only mode signal is a cancelled question tool call. A headless run can reach a failure pause (preflight CRITICAL/MAJOR needing a ruling, CI red after one fix, failing hook, merge conflict, missing credentials) before any question tool call; the skill then cannot tell TUI from `opencode run` unless it deliberately asks a question. Conversely, if it treats any question-tool cancellation as headless, a TUI user dismissing/cancelling a question could trigger parking/stopping and push work to the issue. FR-6's plan-end candidate batch and FR-8's routine end-of-plan asks create the same problem. The requirement also nails the signal to one exact v2.5.1 string even though the schema exposes a structured `cancelled` state and the binary contains multiple message variants; and a rejected permission under `--auto` produces a different message that should arguably stop, not "continue without this action".

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Define one mode protocol: deliver routes every material pause (questions, candidate batch, failure rulings) through the question tool or one explicit probe; classify a cancellation by matching the structured cancelled state plus the non-interactive reason/message (not a bare cancellation); distinguish interactive dismissal; map permission-rejection to `stopped`; update the coordinated skills or make deliver own their pause points | Works with the AR-132/AR-139 signal without client detection; covers failure stops before the first question; testable with fake tool results | Requires explicit edits to how make-plan/preflight/exec-plan pause, or a deliver-owned wrapper protocol |

**Considered and dropped:** host/client detection (explicitly rejected by AR-132/AR-139) and matching only the exact v2.5.1 sentence (brittle across variants/versions and fails to distinguish TUI cancellation).

**Recommendation:** Option A, refined by the challenger — make every decision/interactive pause go through the question tool or deliver-owned pause points; classify all known non-interactive question strings and permission-denied/rejected outcomes as non-interactive; treat pure failures as stops and route TUI cancellation separately; update the coordinated skills or have deliver own the pause contract.

**Confidence:** High. **Hardening:** Challenger: converged — recommended A; noted the cross-skill pause-routing work is required for the signal to be usable.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-7/FR-8/FR-11 pause routing, Mode signal (structured non-interactive/permission messages, TUI cancel distinction), Wiring, AC-17.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-003; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-004: The adapter exposes no running-account identity, so FR-2 assignment checks and FR-9 forged-comment rejection cannot be built or tested 🟠 MAJOR

**Dimension:** 13 — Codebase Alignment (related: 4 Completeness, 7 Testability, 8 Security)
**Location:** `RD-13:40-47` (FR-2), `RD-13:100-105` (FR-9), `RD-13:220-224` (Integration Points), `RD-13:271-273` (Security), `RD-13:294-297`, `:310-314` (AC-3/AC-7)
**Codebase Evidence:** `scripts/codeops_repo.py:1664-1694` (`command_detect`) returns only provider, host, repositories, remotes, visibility, CLI info, and a boolean `signedIn`; no login. `map_issue` (`:1415-1456`) returns `assignees`; `map_comment` (`:1459-1470`) returns `author`, `authorAssociation`, `createdAt`, `url`. `API_TEMPLATES` (`:138-171`) has no user/viewer endpoint. RD-13's Integration Points add only `pr create`; no adapter read extension is specified.

**The Problem:** FR-2 must stop when the issue is "assigned to someone other than the running account", and FR-9 must accept only a questions comment "authored by the running account" (the stated defense against forged question comments). Neither the running GitHub login nor any equivalent identity is available through `codeops_repo.py`. A skill would have to call `gh api user` directly, violating RD-07/RD-10's single-adapter rule and the API allowlist, or guess from git config/environment. AC-3 and AC-7 cannot be implemented or unit-tested through the fake-`gh`/`git` contract without a defined identity source. This also leaves the claimed forged-comment resistance unverified.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Extend the adapter contract (e.g., `detect` or a small `account`/`viewer` read) to return the authenticated login, with an allowlisted read, fake-`gh` tests, and account identity documented in RD-13's Integration Points | Single choke point preserved; makes FR-2, FR-9 and AC-3/AC-7 testable; also supports commit/author ownership comparisons | Small approved adapter read extension in addition to `pr create` |

**Considered and dropped:** direct `gh api user` from the skill (breaks adapter/allowlist contract) and dropping the own-account filter (weakens AR-145's forged-question-comment defense).

**Recommendation:** Option A, refined by the challenger — extend the adapter read (e.g., allowlisted `GET /user` behind `detect` or a small read command) to return the authenticated login, fail or skip with a warning when unavailable, add fake-`gh` tests, and update RD-07/Integration Points; require the login where FR-2/FR-9 depend on it and fail closed otherwise.

**Confidence:** High. **Hardening:** Challenger: converged — recommended A with fail-closed behavior when the login is unavailable.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-2 running account/default branch, FR-9 account login, FR-15/Technical Adapter read extensions (detect login/default branch, allowlisted branch read, fail-closed), Integration Points, AC-14/AC-15.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-004; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-005: Security-question stop contradicts the status-comment rule and AC-8 🟠 MAJOR

**Dimension:** 8 — Security Blind Spots (related: 3 Contradiction, 7 Testability)
**Location:** `RD-13:89-92` (FR-7), `RD-13:123-134` (FR-11), `RD-13:315` (AC-8)
**Codebase Evidence:** RD-13 FR-7 says a security-policy/credential/security-finding question on a public, internal, or unknown-visibility repository ends `stopped` "with a local-only reason"; AC-8 says the run "posts nothing". FR-11 says the status comment is posted on every `done` and `stopped` run, with exceptions only for "intake rejections or security-marked issues". The `issue comment` adapter path posts any supplied body (`scripts/codeops_repo.py:2288-2311`); nothing in the adapter suppresses it based on the stop reason.

**The Problem:** A security-policy question on a public non-security-marked issue is a `stopped` run that is neither an intake rejection (the issue passed intake) nor a security-marked issue (the marker is only on the body). FR-11 therefore requires a status comment, directly contradicting FR-7's "local-only reason" and AC-8's "posts nothing". Additionally, FR-11 requires branch and commit SHAs in a status comment, but a stop before branch creation/commits (for example missing credentials or a security-policy stop) has neither; the field format is undefined.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Make a security-policy/credential/security-finding stop an explicit no-comment exception in FR-11 (alongside intake rejections and security-marked issues), and define how absent branch/SHA fields are represented on early stops | Preserves AR-150's local-only decision and AC-8; closes the leak boundary | Requires explicit status-comment field definitions |
| B | Post a minimal status comment on every `stopped` run, including security-policy stops, and change FR-7/AC-8 to allow that minimal comment | Uniform status reporting | Contradicts AR-150's local-only decision and weakens the security boundary; AC-8 must change |

**Recommendation:** Option A — keep the security boundary, make the security-policy/credential/security-finding stop an explicit no-status-comment exception in FR-11 (matching AC-8 and AR-150), and define empty/omitted fields for other early stops.

**Confidence:** High. **Hardening:** Challenger: converged — recommended A.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-7 local-only stop, FR-11 status-comment exception and `none` fields, Security, AC-8.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-005; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-006: FR-5/FR-8/AC-9 disagree about when findings stop, and preflight fix authority is not granted 🟠 MAJOR

**Dimension:** 3 — Logical Contradictions (related: 5 Dependency, 7 Testability)
**Location:** `RD-13:65-69` (FR-5), `RD-13:93-99` (FR-8), `RD-13:316-317` (AC-9)
**Codebase Evidence:** `skills/preflight/SKILL.md:20` says auto-design selects the strongest eligible remediation "but apply it only when the user already authorized fixes" and never auto-waives a critical/major finding; `:208-209` and `skills/preflight/report-format.md:170-185` say the agent MUST NOT apply fixes without explicit instruction. `_shared/auto-design.md:64-66` says `--auto-design` does not grant action permission or authorize implementation outside the invoked workflow. Preflight pass tiers still require every remaining minor finding to be explicitly accepted (`skills/preflight/SKILL.md:249-252`), and `report-format.md:139-158` treats finding deferral/acceptance as a user ruling (except eligible delegated technical resolutions). AR-152 approved minor-note handling for deliver, but the preflight/auto-design texts do not state that deliver supplies the apply-fixes authorization or that minor-note acceptance is a delegated resolution.

**The Problem:** FR-5 says eligible in-scope findings are fixed under auto-design and minor notes are accepted and recorded, FR-8 says only a finding "needing a ruling" stops, and AC-9 says "A CRITICAL finding during an `opencode run` delivery ends `stopped`" without qualification. Read literally, AC-9 requires an otherwise eligible CRITICAL finding (which FR-5 says auto-design fixes) to stop, and there is no fixture distinguishing eligible remediation from a reserved ruling. Separately, invoking deliver with no `--auto-design` flag and no fix instruction does not obviously satisfy preflight's explicit apply-fixes permission or the auto-design "does not grant action permission" rule.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Reword AC-9/FR-8 to "a CRITICAL/MAJOR finding that requires a reserved user ruling (not resolved under auto-design)"; state explicitly that invoking deliver authorizes eligible in-scope plan-document fixes under preflight `--auto-design`, and link AR-152's minor-note acceptance to the preflight finding-ruling contract (or update preflight to record delegated minor acceptance) | Makes authority explicit and AC-9 fixture deterministic; preserves AR-143/AR-152 | Requires aligning preflight/auto-design wording with deliver |
| B | Always stop on any CRITICAL finding even when auto-design could fix it | Simpler stop rule | Contradicts FR-5 and the purpose of auto-design; wastes eligible fixes |
| C | Never auto-fix preflight findings; park/stop every finding | Strict review separation | Contradicts AR-143/AR-152 and makes unattended delivery fail often |

**Recommendation:** Option A, refined by the challenger — reword AC-9/FR-8 to "a CRITICAL/MAJOR finding that needs a reserved ruling (or remains unresolved after an eligible fix)"; state that invoking deliver authorizes eligible in-plan fixes under preflight `--auto-design`, while reserved authority stops; explicitly link or update the preflight contract and AR-152's boundary for accepted minor notes.

**Confidence:** High. **Hardening:** Challenger: converged — recommended A with the explicit reserved-ruling wording.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-5 deliver fix authorization and AR-152 minor-note link, FR-8 reserved/unresolved wording, AC-9 positive/negative fixtures.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-006; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-007: Deliver is not on the auto-design supported-workflow allowlist and its child delegations lack one root invocation context 🟠 MAJOR

**Dimension:** 5 — Dependency Issues (related: 13 Codebase Alignment, 8 Security)
**Location:** `RD-13:58-75` (FR-4/FR-5/FR-6), `RD-13:218-235` (Integration Points)
**Codebase Evidence:** `_shared/auto-design.md:12-32` activates only from one standalone user-supplied `--auto-design` token, announces activation, assigns a root invocation ID, and propagates a downward-only context to explicitly invoked supporting children. `:126-129` defines the closed allowlist as `make-requirements`, `make-plan`, `preflight`, and `exec-plan`; adding a workflow requires specification coverage and deterministic integration checks. `:64-66` says auto-design does not grant action permission.

**The Problem:** RD-13's entry points (`using CodeOps deliver issue #N`, `/deliver #N`) do not include `--auto-design`; FR-4/5/6 instruct deliver to invoke three child skills with `--auto-design` tokens added by the skill. Deliver is not on the closed supported-workflow allowlist, and the RD defines no root invocation ID or downward-only context spanning make-plan → preflight → exec-plan. Each child therefore looks like an independent auto-design invocation rather than a delegated child of one deliver chain, and there is no deterministic integration check for the new workflow. This conflicts with the auto-design contract and may be treated as an unsupported workflow.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Add `deliver` to `_shared/auto-design.md`'s supported workflows, define invocation as one root invocation ID with a downward-only delegated-category context passed to make-plan/preflight/exec-plan, and add deterministic integration tests | Keeps one audit chain/provenance; uses the existing policy contract instead of bypassing it | Requires updating auto-design docs/tests and the deliver skill's invocation contract |
| B | Require the user to pass `--auto-design` explicitly on the deliver prompt | Literal token activation | Changes FR-1's entry strings and every `/deliver` invocation; still needs supported-workflow coverage |
| C | Invoke children without auto-design and ask every decision | No delegation chain change | Makes unattended delivery mostly stop/park; conflicts with the confirmed design |

**Recommendation:** Option A, refined by the challenger — add `deliver` to the supported workflows with an explicit invocation/authority rule (state whether the delivery prompt itself activates auto-design or requires a token), one root invocation ID and downward context propagated to make-plan/preflight/exec-plan, plus content/integration tests; confirm the widened authority surface with the user if needed.

**Confidence:** High. **Hardening:** Challenger: converged — recommended A and flagged the widened authority surface for explicit confirmation.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-4/FR-5/FR-6 chain context, Technical Wiring `_shared/auto-design.md` supported workflow with one root invocation ID and integration tests, Security.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-007; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-008: Commit trailer is `Refs #N` in RD-13 but `Refs: #N` in every owning commit contract 🟠 MAJOR

**Dimension:** 12 — Consistency (related: 13 Codebase Alignment)
**Location:** `RD-13:70-75` (FR-6), `RD-13:318-320` (AC-10)
**Codebase Evidence:** `skills/exec-plan/commit-modes.md:138-152` specifies the commit message with `Refs: #12`; `skills/git-commit/SKILL.md:39-44` uses `Refs: #12` / `Refs: owner/repo#12`; `skills/exec-plan/SKILL.md:146-150` uses the `Refs: #12` trailer and separately `Refs <issue ref>` for the PR description; RD-10 `:141-150`, `:356-357` uses `Refs: #12` for commits and `Refs #12` for the PR body. `skills/issues/SKILL.md:143` says `Refs #n` in commits and the PR-ready line, so that skill's wording is also inconsistent with the commit contracts. `scripts/codeops_repo.py:1933-1945` returns only the ref token `#12`/`owner/repo#12`, not the label punctuation.

**The Problem:** RD-13 says commits reference the issue with "`Refs #N`" and AC-10 tests "commits referencing `Refs #N`". The existing commit-trailer contract is `Refs: #N` (with a colon); `Refs #N` is the PR-description line. `skills/issues/SKILL.md:143` repeats the wrong form for commits. An implementation following RD-13/AC-10 could emit the wrong trailer and enshrine it in an acceptance test, diverging from exec-plan/git-commit/commit-modes/RD-10. This also restates a rule owned by those contracts instead of linking to them.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Change FR-6/AC-10 to `Refs: <issue ref>` and link to exec-plan/git-commit/RD-10's owning trailer rule; retain only deliver's badge/push-authority additions | One format; matches existing tests/skills; reduces duplication | Requires a target-local wording edit |
| B | Keep `Refs #N` and change exec-plan, git-commit, commit-modes, RD-10, and `skills/issues` | Uniform with RD-13 wording | Contradicts the established commit-trailer contract and requires wider edits |

**Recommendation:** Option A, refined by the challenger — use `Refs: <issue ref>` for commit trailers (the adapter `issue ref` supplies `#N`/`owner/repo#N`), link the owning commit contract, distinguish the PR-body `Refs #N` line from the commit trailer, and correct `skills/issues/SKILL.md:143` in the same change.

**Confidence:** High. **Hardening:** Challenger: converged — recommended A and noted the existing `skills/issues` wording is also inconsistent; severity raised to MAJOR because AC-10 would enforce the wrong assertion.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-6 `Refs: <issue ref>` commit trailer, FR-14 PR-body `Refs` line, Technical Wiring git-commit/issues correction, AC-10.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-008; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-009: RD-13 violates its own "referenced, never restated" rule and drifts from owning protocols 🟠 MAJOR

**Dimension:** 12 — Consistency (related: 10 Scope, 13 Redundancy)
**Location:** `RD-13:191-195` (Coordination, not duplication) versus `RD-13:58-75`, `:93-99`, `:123-134`, `:285-334`
**Codebase Evidence:** `_shared/issue-capture.md` owns qualification, candidate model, batch timing, auto-create, dashboard, security, and summaries (`:7-12`, `:206-290`, `:345-387`); `_shared/ci-watch.md` owns activation, attribution, and pause conditions (`:174-200`, `:230-259`); `skills/preflight/SKILL.md` and `report-format.md` own preflight auto-design/finding rules; `_shared/auto-design.md` owns delegation; `skills/exec-plan/commit-modes.md` and `skills/git-commit/SKILL.md` own commit formatting. RD-13's Technical Requirements promise: "Gate, commit, CI, capture, and auto-design rules are referenced, never restated."

**The Problem:** The functional requirements restate each of those contracts in abbreviated form: FR-4 restates auto-design/gate routing, FR-5 restates preflight auto-design and minor-note handling, FR-6 restates commit references and issue-capture batch behavior, FR-8 restates a subset of RD-11's pause conditions (it omits "the fix fails" and "the fix would leave the phase's scope", which `_shared/ci-watch.md:193-198` also lists), and FR-11 restates adapter comment dedupe. The abbreviated copies already drift (PF-008's trailer punctuation; FR-8's incomplete CI pause set; PF-006's finding rule). Implementers must choose between RD-13 and the owning skill/protocol.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Replace restated rule text with links to the owning skill/shared protocol; keep only deliver-specific rules (intake, workspace, parking, answers, rerun mapping, finish, follow-up, PR) and explicit overrides | Restores one owner per rule; removes drift and ambiguity | Requires a careful target-local rewrite of several FRs |
| B | Keep the copies and add cross-content tests asserting agreement with owning documents | Less wording change | Duplicated authority remains; tests only catch strings, not behavioral drift; maintenance cost |

**Recommendation:** Option A, refined by the challenger — replace copied rules with links to owning protocols, keep one-line glosses and an explicit deliver-specific override table (parked/stopped mapping, early-stop reasons, status/report format, fix authorization).

**Confidence:** High. **Hardening:** Challenger: converged — recommended A with a concise override table.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-4/FR-5/FR-6/FR-8/FR-11 now link owning contracts and name explicit overrides; Technical Requirements Coordination, not duplication and Wiring; duplicated rule text removed.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-009; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-010: FR-6's headless candidate-batch rule contradicts FR-7's "every question parks" rule and AR-135's write scope 🟠 MAJOR

**Dimension:** 3 — Logical Contradictions (related: 8 Security, 12 Consistency)
**Location:** `RD-13:70-75` (FR-6), `RD-13:76-88` (FR-7), `RD-13:245-246` (Scope Decisions/AR-135)
**Codebase Evidence:** `_shared/issue-capture.md:206-213` says the approval batch is shown at plan end in auto-commit mode; `skills/exec-plan/commit-modes.md:41-52` confirms one plan-end batch after final verify. Approving that batch creates/comments on tracker issues (`_shared/issue-capture.md:266-290`; `skills/issues/SKILL.md` create/cluster paths), and the per-user private-repo auto-create opt-in can perform create/recurrence-comment lines without a batch prompt (`_shared/issue-capture.md:266-290`). `RD-13:73-75` says: "the TUI asks the approval batch as usual; on the command line nothing is filed, the candidates stay pending in the plan ledger, and the report lists them." AR-135's scope table says TUI posts only the final status comment and no writes to other issues.

**The Problem:** FR-7 says "Every question is asked with the question tool. When the tool reports a non-interactive run ... it parks instead" for every question FR-7 covers. The plan-end issue-candidate batch is normally a question; in a headless run a cancelled batch question would route to FR-7 parking (posting a questions comment) unless FR-6 explicitly overrides FR-7. FR-6 does not say it overrides FR-7 or whether the batch is even asked on the command line. In the TUI, "asks the approval batch as usual" can file issues/comments on other issues, which AR-135's "no writes to other issues" and the tracker-writes decision do not explicitly except. The result is both a behavioral contradiction and a tracker-write boundary ambiguity.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | State explicitly that FR-6 overrides FR-7 for the issue-capture batch: on the command line the batch is not asked, nothing is posted to the tracker, and candidates remain pending in the plan ledger; in the TUI the existing approval batch is an explicit, user-approved exception to AR-135's "no writes to other issues" rule | Makes AR-137 behavior unambiguous and keeps the tracker-write boundary explicit | Requires an explicit exception note in the Scope/Security sections |
| B | Park the candidate batch as questions too | No special case in FR-7 | Contradicts AR-137's confirmed decision and would turn approvals into Q&A comments |
| C | Disable candidate capture in deliver entirely (both modes) | Simplest write surface | Contradicts AR-137's TUI behavior and loses capture in interactive delivery |

**Recommendation:** Option A, refined by the challenger — make FR-6 explicitly override FR-7 for the candidate batch (CLI: no batch question, no park, no filing and no private auto-create; candidates remain pending and listed in the report); make the TUI batch an explicit user-approved exception to AR-135/Scope row and record that exception in the register/scope text.

**Confidence:** High. **Hardening:** Challenger: converged — recommended A and added the RD-09 private auto-create case to the headless override.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-6 explicit candidate-batch override (CLI no question/park/filing/auto-create; TUI user-approved batch exception), FR-7 decision-only parking, Integration/Security, AC-17.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-010; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-011: FR-9/FR-10 rerun ordering and the "done" predicate conflict with parked handling and exec-plan's plan-end completion 🟠 MAJOR

**Dimension:** 11 — Ordering & Sequencing (related: 3 Contradiction, 4 Completeness, 13 Codebase Alignment)
**Location:** `RD-13:100-116` (FR-9), `RD-13:117-122` (FR-10), `RD-13:123-134` (FR-11)
**Codebase Evidence:** FR-9 says a rerun with no new trusted answer ends `parked` "right after intake, before any planning, preflight, or execution step." FR-10 defines stage derivation as branch → plan → preflight → exec-plan resume → done, with no "open parked questions" gate. `skills/exec-plan/execution-protocol.md:30` treats all `[x]` tasks as already complete; the real plan-end hooks are in `skills/exec-plan/SKILL.md:380-392` (finish CI watch, write `## Issue closes`, show plan-end batch, final verify, docs, roadmap Done) and `skills/exec-plan/commit-modes.md:53-60` (auto-commit has no end-of-plan code commit; the outcome follow-up carries the close ledger). `_shared/ci-watch.md:82-86` leaves pending/timed-out watches to status-check at plan end. `_shared/issue-capture.md:401-442` defines the close ledger and its commit timing.

**The Problem:** Two ordering gaps break rerun safety. First, FR-10 never checks the parked/open-question state before running stages (3)/(4): an unanswered plan parked at preflight or execution could be sent straight to preflight/execution, while a stopped run (not parked) with an older already-consumed answer comment could be misclassified as "no new answer" and re-parked. "New" is measured only relative to the questions comment, but an accepted answer remains newer than that comment on later reruns; the RD never says how consumed answers are recognized (the register rows cite the comment URL, but this is not stated as the consumption rule). Second, stage (5) declares `done` when all tasks are verified and pushed, but that state can exist before exec-plan's final verify, CI watch completion, `## Issue closes` write, ledger/outcome follow-up commit and push, or roadmap completion. A rerun after a kill between the last task commit and the plan-end bookkeeping would report `done` without ever completing the plan-end hooks or final gate.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Rewrite FR-9/FR-10 as an explicit state machine: first distinguish parked-with-open-questions vs stopped/runnable; ignore answers already cited by resolved register rows; route any unresolved open question with no new valid answer to `parked`; route incomplete planning to the planning stage (PF-001), unpassed plan to preflight, any exec-plan task/hook incomplete (including `[~]`, `[ ]`, blocked, missing final verify/close ledger/outcome follow-up) to exec-plan resume; define `done` only when exec-plan's completion artifacts are complete (tasks `[x]`, final verification passed, CI not red, close ledger written, outcome follow-up pushed, routine asks skipped/listed) | Eliminates false parking and false `done`; uses exec-plan as the completion owner | Requires explicit state predicates and keeps `done` aligned with plan-end hooks |
| B | Delegate `done` determination entirely to exec-plan by having deliver always invoke exec-plan resume until exec-plan reports complete/plan-end hooks done; extend exec-plan's all-`[x]` short-circuit to finish missing hooks idempotently | Single owner for completion; avoids duplicating plan-end predicates in deliver | Requires an exec-plan contract change for resuming complete-task plans with unfinished hooks; larger surface |

**Recommendation:** Option A, refined by the challenger — define an explicit state machine: resolve branch → plan/register; if unresolved open parked questions have no new valid answer since last consumption → `parked` before planning work; otherwise record accepted answers as resolved (track consumed answers by resolved-row comment URL, not only the question-comment timestamp), commit/push, then resume make-plan → preflight → exec-plan; `stopped` states re-evaluate and resume/stop by cause; `done` only when exec-plan completion predicates hold (all `[x]`, final verify passed, no red/unfinished required CI, `## Issue closes` written, ledger/outcome follow-up pushed, roadmap Done) plus deliver finish fields. Option B is a larger exec-plan ownership change; keep A unless the plan wants to extend exec-plan's all-`[x]` path.

**Confidence:** High. **Hardening:** Challenger: converged — recommended A; suggested CRITICAL severity, kept at MAJOR here because the core pre-Phase-1C failure is separately PF-001 and this is the same rerun-state family.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-9 consumed-answer semantics and parked/no-answer gate, FR-10 six-stage rerun state machine and `done` predicate (final verify, CI closure, ledger, outcome follow-up, roadmap), AC-7/AC-16.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-011; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-012: Parked-question register format, answer grammar, body-hash recheck, and untrusted answer text are underspecified 🟠 MAJOR

**Dimension:** 1 — Ambiguities (related: 7 Testability, 8 Security, 9 Edge Cases, 12 Consistency)
**Location:** `RD-13:76-88` (FR-7), `RD-13:100-116` (FR-9), `RD-13:197-207` (Serialized formats), `RD-13:303-314` (AC-5/AC-6/AC-7)
**Codebase Evidence:** The shared register template has columns `# | Category | Ambiguity / Gap | Options Presented | User Decision | Status` and statuses including `❌ Open` (`_shared/zero-ambiguity-gate.md:152-160`), with no question-id/option-letter columns or parked-row schema. Accepted answers are required to be written as resolved rows citing a comment URL (`RD-13:109-110`). The adapter returns comment `createdAt`/`url`/`author`/`authorAssociation` (`scripts/codeops_repo.py:1459-1470`), not `updatedAt` or an explicit ordering guarantee; `issue comment` caps at `MAX_BODY = 60000` (`scripts/codeops_repo.py:55`, `:1507-1518`). RD-10 `:74-81` requires issue-derived text to be paraphrased and excerpts scrubbed before being written to committed plan documents; RD-13 `:109-110` says accepted answers are written to the register citing the URL without stating scrubbing/paraphrase/bounds.

**The Problem:** Several implementation choices that AC-6/AC-7 must pin are undefined:

- How `Q1 … Qn` in the questions comment map to register rows and option letters, and how `options recommended first` maps to letters `A/B/...`; what an open row looks like while `Status` is not `✅ Resolved`/`⏸ Deferred`.
- On re-park, whether open questions are renumbered from `Q1` and how old register rows map to the new comment. AC-7 says "an invalid letter re-parks only that question", but the new comment's question number and mapping are unspecified.
- The exact answer grammar: whitespace, leading list markers, code fences/quotes, `Qn: other: <text>` empty text, unknown letters, extra text after a letter, and whether invalid lines are ignored or make the whole question invalid.
- Deterministic ordering/tie-break for "newest valid line" across multiple comments (timestamps can tie; edits do not change `createdAt`; no `updatedAt` is exposed) and whether one answer per line means one per comment or one per line.
- The body-hash input (raw issue body UTF-8? normalized line endings?) and what "answered questions are re-checked against the new body before use" means when the body changes: invalidate which answers, re-ask changed questions, or revalidate scope?
- `Qn: other: <text>` is tracker text supplied by a trusted author but can contain secrets, paths, or instructions; writing it verbatim into the committed plan register conflicts with RD-10's paraphrase/scrub rule (`_shared/issue-capture.md:194-198` and RD-10 `:74-81`). No length bound or question-comment overflow rule exists for the 60,000-character adapter limit.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Define the exact parked-question record model: stable question IDs in the register (or a documented mapping), option letters, canonical open-row shape, exact line grammar and invalidation rules, deterministic ordering/tie-break (including edit semantics), raw UTF-8 body hash, a concrete body-change recheck algorithm, scrubbed/paraphrased and bounded answer text, and comment-size splitting/limits | Makes AC-6/AC-7 executable and testable; closes an untrusted-text path into committed artifacts | Adds explicit formatting rules to the deliver skill |
| B | Move parked questions/answers into a new sidecar file or comment-only storage | Simpler table parsing maybe | Conflicts with AR-145/plan-register storage and adds a new artifact; not recommended |

**Recommendation:** Option A, refined by the challenger — add a deliver-owned fixed-column section/table in `00-ambiguity-register.md` (stable Q id, question, option letters, status, answer, comment URL); define exact answer grammar and precedence (including code fences, `createdAt`/`updatedAt`/id tie-break), exact hash bytes/encoding, a conservative body-change recheck algorithm, scrubbed/escaped/bounded `other:` text with provenance URL, and an explicit comment-size rule (bound questions or stop/split).

**Confidence:** High. **Hardening:** Challenger: converged — recommended A with a deliver-owned section and explicit bounds.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-7 register section/stable Q IDs, FR-9 answer grammar/precedence/consumption/hash recheck/re-park/scrub/bounds, Technical Serialized formats and 60k rule, AC-7.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-012; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-013: Workspace and branch ownership predicates are undefined 🟠 MAJOR

**Dimension:** 1 — Ambiguities (related: 4 Completeness, 9 Edge Cases, 13 Codebase Alignment)
**Location:** `RD-13:48-57` (FR-3), `RD-13:299-302` (AC-4)
**Codebase Evidence:** Plan existence is defined in RD-10/RD-13 FR-10 as `Implements` containing `gh:N` (`scripts/codeops_plan.py:108-124`), but FR-3 uses the undefined term "deliver plan for #N". FR-3 also says "commits by another author" without defining which commits (base history also contains other authors) or which identity (git config user vs running GitHub account — the latter is missing from the adapter, PF-004). `scripts/codeops_plan.py:466-475` discovers plans in both layouts; `bin/codeops-worktree` and `_shared/layout-convention.md:134-150` show `integrationBranch` is a marker key. The adapter's `_git_branch` returns `None` on detached HEAD (`scripts/codeops_repo.py:1093-1099`).

**The Problem:** FR-3 must fail closed (AR-153), but these predicates are not executable as written: (a) "no deliver plan for #N" is not defined versus any live plan whose `Implements` includes `gh:N`; (b) "commits by another author" would flag every shared base commit unless restricted to branch-only commits (`merge-base(base, HEAD)..HEAD`), and the author identity source is unstated; (c) local and remote `codeops/issue-N` both existing and diverged has no rule; (d) a requested/named base branch that does not exist has no stop reason; (e) the dirty-tree reason is defined only for a dirty tree on `codeops/issue-M`, not for arbitrary user changes on another branch/detached HEAD; (f) "when the base has moved" has no detection method (for example `merge-base(base, HEAD) != base` or `base..HEAD` vs `HEAD..base`); (g) AC-4 tests only clean first-run base selection/restoration and the `#7` dirty case, not existing local/remote reuse, base-moved reporting, or the two FR-3 stops.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Define every predicate and reason: deliver plan = live plan with `Implements` containing `gh:N` (or a named marker); author check = commits in `merge-base(base, HEAD)..HEAD` compared to the defined identity; treat local+remote divergence, missing base, unreadable branch metadata, and dirty non-own changes as explicit `stopped` reasons; define base-moved detection and add corresponding ACs | Makes AR-153 fail-closed behavior implementable and testable | More explicit FR-3 text and fixtures |
| B | Drop the another-author and no-plan checks and rely on branch freshness only | Simpler | Contradicts AR-153's fail-closed decision and could build on someone else's branch |

**Recommendation:** Option A, refined by the challenger — define "deliver plan" as a live plan whose `00-index.md` `Implements` includes `gh:N`; compare only `git merge-base(base, HEAD)..HEAD` commits against a stated identity (configured git author, fail closed if unknown); define explicit stopped reasons for local/remote divergence, missing/ambiguous base, dirty non-own changes, and define base-moved as base tip != merge-base with a stated ref/fetch rule; add ACs.

**Confidence:** High. **Hardening:** Challenger: converged — recommended A with branch-only commit identity and a fetch/ref rule.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-3 base selection, missing base, reuse/divergence, base-moved, no-plan, merge-base..HEAD author/identity, dirty-tree reasons, AC-4.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-013; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-014: Planning reuse and the trusted-issue Phase 1.3 baseline lack a contract with make-plan 🟠 MAJOR

**Dimension:** 13 — Codebase Alignment (related: 1 Ambiguity, 5 Dependency)
**Location:** `RD-13:58-64` (FR-4), `RD-13:303-305` (AC-5)
**Codebase Evidence:** `make-plan` accepts `--issues gh:N` and reads bodies as data, but its Phase 1.3 explicitly presents a scope confirmation and asks the user to confirm or adjust (`skills/make-plan/SKILL.md:239-244`); Phase 1.1 asks all material questions (`:211-215`). There is no flag/input contract to mark a trusted issue as the confirmed Phase 1.3 baseline. RD files have no parsed issue-link format: `codeops_plan.py` parses plan `Implements` only (`scripts/codeops_plan.py:108-124`, `:298-329`); RD-13's own header uses free-text `Source: issue #11` (`RD-13:8`), and make-plan's RD path asks the user which RD to use (`skills/make-plan/SKILL.md:188`).

**The Problem:** "A plan or RD already linked to `gh:N` is reused" is not implementable for RDs: there is no canonical RD-to-issue reference, parser, or precedence when both a plan and an RD exist (a mixed RD+issue plan is allowed by RD-10). For plans, reuse needs the same layout-aware discovery as PF-001. "The issue's scope and acceptance criteria count as the confirmed Phase 1.3 baseline only when both are explicit and the issue author's `authorAssociation` is OWNER, MEMBER, or COLLABORATOR" is also undefined: what counts as explicit scope/acceptance criteria in arbitrary issue prose, and what input or instruction makes make-plan treat that issue as the Phase 1.3 confirmation without asking the user (AC-5 expects no scope question). If deliver simply invokes stock make-plan, Phase 1.3 asks (and in headless mode parks) even for a trusted, explicit issue.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Define an explicit RD link format and reuse precedence (or state that only plans linked by `Implements gh:N` are reused and RDs are read as context), and define the trusted-issue baseline contract: explicit scope/acceptance criteria criteria plus the make-plan input/instruction that records Phase 1.3 as confirmed from the issue without a trip through the gate | Aligns deliver with make-plan and AC-5; preserves AR-142/AR-144 | Requires target-local make-plan contract text/changes |
| B | Always run make-plan's normal Phase 1.3 question for every issue | No make-plan change | Contradicts AR-142's trusted-baseline decision and defeats unattended runs |

**Recommendation:** Option A, refined by the challenger — define a canonical RD link format and reuse precedence (or change AR-144 if RD reuse is removed), define explicit extraction criteria for scope/acceptance criteria plus the trusted-author check and paraphrase/scrub rule, and add a make-plan input contract so a trusted issue baseline is recorded as the Phase 1.3 confirmation without asking; untrusted/missing baselines still park.

**Confidence:** High. **Hardening:** Challenger: converged — recommended A with a make-plan baseline input contract.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-4 `issue-N` plan name, canonical linked-RD `Source` rule and context pass, explicit baseline criteria and make-plan input contract, AC-5.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-014; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-015: `pr create` contract has unimplementable reads, a fork-head validation conflict, inaccurate consent wording, and missing result/test details 🟠 MAJOR

**Dimension:** 13 — Codebase Alignment (related: 5 Dependency, 6 Feasibility, 7 Testability)
**Location:** `RD-13:146-163` (FR-14/FR-15), `RD-13:321-325` (AC-11)
**Codebase Evidence:** `API_TEMPLATES` (`scripts/codeops_repo.py:138-171`) allows `GET /repos/{o}/{r}`, issue paths, `/pulls` GET, and `/branches/{b}/protection`, but no `GET /repos/{o}/{r}/branches/{branch}`. `Runner.api` rejects unallowlisted paths as `invalid-input` (`:782-789`). `_validate_ref` accepts only `[A-Za-z0-9][A-Za-z0-9._/-]{0,199}` (`:2697-2702`), so rendered fork head `owner:branch` would fail it. Only `issue create`/`issue comment` with `--capture` and pipeline commands call `require_capture` (`:1324-1334`, `:4071-4085`, `:4146`); other explicit mutations (`issue update`, `issue close`, `label create`, `advisory draft`) call only `require_provider` (`:4060-4150`). `gh pr create` is not in the existing command surface; `Runner._gh_command` pins `-R` to the issue repository (`:728-734`).

**The Problem:** Several FR-15 clauses cannot be implemented as written against the adapter: (1) "the base does not exist in the issue repository (one read)" has no allowlisted branch read; the allowlist must be extended or the read path named. (2) Checking "the pushed SHA of the head differs from local HEAD" has no named read source (a branch API read or `git ls-remote` on the push remote), and for forks the head lives in the push repository. (3) Head rendering `owner:branch` cannot pass the existing `_validate_ref` regex; the requirement must say validate the branch name first and then render the owner prefix. (4) "gated like other mutations by a detected provider and setup-repo consent" misstates the adapter: most explicit mutations are gated only by provider, while only capture/pipeline paths call `require_capture`; `pr create`'s consent gate (and whether it takes `--capture` or checks config directly) must be stated explicitly. (5) The result shape is missing (`created`, `number`, `url` for a new PR; what an existing open PR returns; how `head` matches on forks; multiple open PRs for the same head). (6) AC-11 lists several cases but omits title/body bounds, unknown payload fields, base/head ref validation, head equals base, detached HEAD, only existing error codes, and the one-read assertion.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Extend the adapter contract and allowlist for the base/head branch reads (or name `git ls-remote` for the pushed head), validate the branch name before rendering `owner:branch`, define the explicit consent gate and result/matching shape, and expand AC-11 to cover all FR-15 validations | Makes every FR-15 clause implementable and testable with fake `gh`/`git` | Adds allowlist test coverage and requires an explicit branch-read path |

**Considered and dropped:** relying on `gh pr create`'s own error text for base existence (does not satisfy the specified `invalid-input`/one-read contract and couples to CLI messages) and relaxing consent gating (contradicts AR-147).

**Recommendation:** Option A, refined by the challenger — extend the allowlist with a branch read and tests; split owner/branch validation from rendered `owner:branch`; define result shape and existing/multiple-open-PR matching; explicitly name the consent gate (`require_capture` or direct `repo.enabled` check) and error behavior; specify the pushed-SHA read, payload scrub/validation order, and `gh pr create` argv (`--repo`, `--head`, `--body-file`) on forks; expand AC-11.

**Confidence:** High. **Hardening:** Challenger: converged — recommended A with an explicit consent gate and fork argv.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-15 reads/validation/consent/result/multiple-PR/fork argv; Technical Adapter read extensions; Integration RD-07/RD-08; AC-11/AC-15.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-015; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-016: Acceptance criteria leave core Must behaviors untested, and several criteria are not testable as written 🟠 MAJOR

**Dimension:** 7 — Testability (related: 4 Completeness, 13 Codebase Alignment)
**Location:** `RD-13:285-334` (AC-1 … AC-14) versus FR-1 … FR-16
**Codebase Evidence:** Existing repository tests are adapter/Python unit tests with fake `gh`/`git` and skill content assertions (for example `scripts/codeops_repo*.test.mjs`, `scripts/issue-capture-content.spec.test.mjs`, `plugin/enhance-command.spec.test.mjs`); there is no harness that executes a Markdown skill end-to-end. `scripts/codeops_repo.py` `issue get` returns the full issue body in its JSON result (`:1976-2013`), so the phrase "run output contains no text from the issue body" in AC-3 depends on whether tool results are counted as run output. AC-10/Security require the installed OpenCode CLI flags; `opencode run --help` verifies `--auto` and `--archived` exist in v2.5.1.

**The Problem:** Many Must-Have behaviors have no corresponding AC: FR-3's existing local/remote reuse, base-moved note, no-plan stop, another-author stop, and restoration on non-first runs; FR-4's plan/RD reuse and make-plan flags; FR-5's preflight invocation, eligible fixes, minor-note recording, and iteration handling; FR-6's push authority, CI watching, and candidate pending/TUI behavior; FR-7's multi-question batch, private-repo parking, options/reply format, and commit/push order; FR-8's failure types other than AC-9; FR-9's body-hash change, newest-answer selection, `other:` format, and commit of resolved rows; FR-10's full stage derivation, `[~]` resume, and `--continue`; FR-11's report fields, status-comment content, and parked no-status; FR-13's follow-up-only-after-done and failed-follow-up stop; FR-14's scrubbed body and `Refs`; FR-15's bounds/unknown fields/ref/head-equal-base/detached cases; FR-16's `--archived` and CHANGELOG adapter command. AC-3 through AC-10 and AC-12 are runtime skill scenarios with no named verification method (fake harness, content assertion, or sandbox smoke). AC-2's "usage line" text is not defined, AC-3 "run output" is ambiguous in the presence of `issue get` tool results, AC-12 tests only issue-body deploy injection (not comments or failed follow-ups), AC-13 omits `--archived`, and AC-14's "recorded verification step" has no location/format.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Add an AC/test matrix per Must FR, name the verification method per criterion (adapter fake-`gh`/`git` unit tests, skill content tests, and sandbox smoke for live TUI/CLI behaviour), and define exact observable outputs (report lines, status body, comment marker, register rows, no tracker call) | Makes the RD implementable as a test oracle; catches gaps before planning | Requires expanding acceptance criteria and adding fixtures |
| B | Keep the current ACs and rely on recorded manual/sandbox verification steps for the rest | Smaller document | Leaves core rerun, branch, failure, and security rules unverified; "recorded" is not defined |

**Recommendation:** Option A, refined by the challenger — add an AC/test matrix per FR and name harnesses: Node `node:test` units for `/deliver` and deterministic helpers; fake-`gh`/fake-git adapter tests (including login, `pr create`, validation); skill/protocol content tests; sandbox smoke with named observable outputs for runtime flows. Define "run output" as deliver-authored report/comment/outcome text, not raw tool transcripts; make security cases automated; update AC-13 for `--archived` and the CHANGELOG adapter command.

**Confidence:** High. **Hardening:** Challenger: converged — recommended A with named harnesses.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — Acceptance Criteria AC-1…AC-18 expanded with named harnesses; Technical Testing and verification approach; AC-14 automated security/recorded live split; AC-13 docs.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-016; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-017: `/deliver` argument parsing and usage behaviour are ambiguous 🟡 MINOR

**Dimension:** 7 — Testability (related: 1 Ambiguity, 12 Consistency)
**Location:** `RD-13:135-140` (FR-12), `RD-13:289-293` (AC-2), `RD-13:287-288` (AC-1)
**Codebase Evidence:** `bin/lib/enhance-command.mjs:23-45` defines an exact exported usage text and a leading-option parser; `:90-113` returns `false` silently from `registerEnhanceCommand`, while `plugin/index.ts:560-567` logs the content-free warning when registration returns false. The `/enhance` spec tests assert the warning behavior through the plugin/module split (`plugin/enhance-command.spec.test.mjs`).

**The Problem:** FR-12 rejects "more than one reference before the follow-up", but there is no delimiter between the issue reference and optional follow-up. AC-2 says `/deliver #12 #13` must show usage, while a legitimate follow-up such as "then open a PR to fix #13" contains a second `#N`; the parser rule is undefined. The exact usage line is not specified, so AC-2's "submits the usage line" has no oracle. AR-158 says an invalid reference "shows a usage line and submits nothing", while FR-12 says it "submits a usage line instead" and AC-2 says "submit the usage line"; the intended host behavior is unresolved. AC-2 requires a content-free warning for a host without the command API, but the module/plugin split means the test must state whether the warning belongs to `deliver-command.mjs` or `plugin/index.ts`. AC-1 checks only "using CodeOps deliver issue #N", not the second trigger "deliver issue #N".

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Define the exact usage constant and a deterministic parser precedence (for example, reject only a second reference that appears before the first non-reference token; allow `#N` inside follow-up text), specify the plugin warning owner, and include both trigger phrases in AC-1 | Makes AC-2 unit-testable like `/enhance`; avoids false rejection of legitimate follow-ups | Requires a precise parser rule |
| B | Remove argument parsing from the command module and let the skill interpret all text | Less code | AC-2's invalid inputs and usage response become non-deterministic |

**Recommendation:** Option A, refined by the challenger — define an exported exact usage constant and parser precedence with examples; resolve the FR-12/AC-2 "submits a usage line" wording against AR-158's "shows a usage line and submits nothing" and the host API behavior (verify the `/enhance` pattern or add an explicit notification path); keep the content-free warning in `plugin/index.ts` after `registerDeliverCommand` returns false, with tests for both; make AC-1 check both trigger phrases.

**Confidence:** Med — the usage-submission behavior conflicts with AR-158 and needs a user ruling on the host behavior.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-12 exact usage line/parser precedence and usage-only reply reconciled with AR-158, plugin warning owner; AC-2.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-017; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-018: Report and status-comment content, early-stop fields, and reason categories are underspecified 🟠 MAJOR

**Dimension:** 1 — Ambiguities (related: 7 Testability, 12 Consistency)
**Location:** `RD-13:123-134` (FR-11), `RD-13:318-320` (AC-10), `RD-13:326-328` (AC-12)
**Codebase Evidence:** RD-11/exec-plan define specific summary and ledger formats (`_shared/ci-watch.md:230-253`; `_shared/issue-capture.md:389-399`); the adapter's `issue comment` dedupes exact body/marker (`scripts/codeops_repo.py:2288-2299`). RD-13 defines only the outcome line's shape and a 120-character reason limit.

**The Problem:** FR-11's report requires "issue-close readiness", a "PR-ready summary", and the base-moved note, but defines none of their content or format. The status comment requires branch, commit SHAs, verification pass/fail, and short reason, but not the exact serialization, how missing fields are shown for a stop before branch/commit, or its order relative to the report/outcome line. The allowed reason values/categories are not enumerated (only the dirty-tree example and "run setup-repo first" are given), so scripts/tests can assert the status word but not reason consistency or "never quoting issue text" across paths. On rerun, dedupe is exact-text; it is not stated whether changed non-status report details (for example a base-moved note) change the status body. It is also not stated whether a parked run prints a report (besides the questions comment) or only the outcome line.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Define minimal report/status templates (including empty-field forms for early stops), reason categories with the length/quoting rule, posting/dedupe order, and parked report contents | Testable output contract; prevents accidental finding/issue text in status comments | Adds explicit formatting text to FR-11 |
| B | Leave formatting to the skill and test only the outcome-line regex and presence of fields | Smaller requirement | AC-10/AC-12 cannot check exact status/report behavior; dedupe is ambiguous |

**Recommendation:** Option A, refined by the challenger — fix the exact status-comment v1 fields/order/`none` forms/length/sanitization; define outcome-line reason categories/enum and sanitization (≤120 chars, never issue/hook/finding text); define labelled report sections, early-stop placeholders, and parked report contents; define posting order relative to report/outcome line and when a changed status posts a new comment.

**Confidence:** High. **Hardening:** Challenger: converged — recommended A; raised severity to MAJOR because the status comment is a versioned v1 format.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-11 labelled report, status v1 fields/none forms/exceptions/dedupe/order, reason constraint; Technical Serialized formats; AC-10/AC-12.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-018; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

### PF-019: RD-13 omits layout-aware plan paths and feature resolution, so nested-layout parking/discovery is undefined 🟠 MAJOR

**Dimension:** 13 — Codebase Alignment (related: 4 Completeness)
**Location:** `RD-13:48-64` (FR-3/FR-4), `RD-13:76-88` (FR-7), `RD-13:117-122` (FR-10)
**Codebase Evidence:** `_shared/layout-convention.md` defines flat `plans/<feature>/` and nested `codeops/features/<f>/plans/<plan>/` layouts; `scripts/codeops_plan.py:466-475` discovers both. `skills/make-plan/SKILL.md:123-128` says a nested-layout plan must first confirm the target feature and may need to create the feature folder lazily. `skills/make-plan/SKILL.md:190-205` and `skills/exec-plan/SKILL.md:183-192` resolve plan paths layout-aware.

**The Problem:** RD-13 never mentions flat versus nested layout or `_shared/layout-convention.md`. "the plan's `00-ambiguity-register.md`" and "find the plan whose `Implements` includes `gh:N`" have no layout-qualified path or feature-resolution rule. In a nested repository, a parked question can occur before the target feature is known (the first question itself is the feature assignment), so there is no plan folder in which to write the open register row; FR-7 step 2 cannot be executed. An implementation that assumes flat `plans/` would fail or misplace artifacts in nested projects.

**Options:**

| Option | Description | Pros | Cons |
|--------|-------------|------|------|
| A | Require layout-aware path resolution via `_shared/layout-convention.md` for plan creation/discovery/parking/execution, and define how a feature-assignment question is parked without a known feature path (or ask/derive it first) | Keeps deliver consistent with both layouts and make-plan/exec-plan | Adds a nested-layout question-path rule |
| B | Explicitly restrict deliver to flat layout and stop with a clear reason in nested repositories | Smallest implementation | Leaves nested projects unsupported despite repository-wide layout support; must be stated as a limitation |

**Recommendation:** Option A, refined by the challenger — link `_shared/layout-convention.md` for all paths/skill arguments; resolve the feature from a linked plan/RD when present, otherwise ask the feature via the question tool; on non-interactive runs with no feature path, stop with a specific reason or define a sanctioned pre-plan parking path (never guess). Option B (flat-only) needs a user decision/AR.

**Confidence:** High. **Hardening:** Challenger: converged — recommended A; raised severity to MAJOR because flat-only would impose an unrecorded product restriction.

**Iteration 2 evidence:** Resolved in `requirements/RD-13-deliver.md` — FR-4/FR-10 layout rule, Technical Layout (flat/nested, feature resolution, non-interactive feature-required stop), Wiring, AC-18.

**User Decision:** Resolved — AI — delegated by `--auto-design` (PF-019; root `pf-rd13-20261221-01`; complete provenance in §Delegated authority record).

---

## Acceptance Criteria Testability Review (Iteration 2 — revised AC-1 … AC-18)

| AC | Verdict as written | Verification method / evidence |
|----|-------------------|--------------------------------|
| 1 | Testable | File/content assertion for both trigger phrases plus `install --dry-run --project` listing; skill link content tests. |
| 2 | Testable | Node `node:test` unit tests for `/deliver` parser, exact submissions, exact usage line, usage-only reply, host-without-API false return, and one content-free plugin warning. |
| 3 | Testable | Fake adapter/git fixtures for each intake stop; missing-login fixture; security-body check scoped to deliver-authored report/comments/outcome (raw tool transcript excluded per Technical Requirements). |
| 4 | Testable | Git/fake-adapter fixtures for base precedence, restore, local/remote reuse, divergence, missing base, base-moved note, merge-base author check, no-plan stop, and dirty-tree reasons. |
| 5 | Testable | Skill/adapter fixtures for trusted explicit baseline, untrusted/missing criteria scope question, linked-RD context pass, no RD creation, and `issue-N` folder naming. |
| 6 | Testable | Fake question-tool cancellation + fake adapter/git harness for marker, stable Q IDs, open rows on pushed branch, no status comment, outcome line; nested feature stop fixture. |
| 7 | Testable | Fake adapter comments/fixtures for trusted/untrusted/older/consumed/forged answers, invalid letter re-park, `other:` scrub/bounds, body-hash revalidation, tie-break/fence rules, parked-before-work and stopped-continue cases. |
| 8 | Testable | Fake visibility + question-tool fixture asserting `stopped`, zero tracker writes (including no status), private parking, security-marked intake suppression. |
| 9 | Testable | Preflight fixture with reserved finding stops and status contains no finding text; eligible CRITICAL fixture is auto-fixed instead of stopping. |
| 10 | Testable | Fake adapter/git done-delivery fixture asserting trailer `Refs:`, open issue, no unrequested PR, exact status v1 body, labelled report fields, rerun no-new-work/dedupe, changed status new comment. |
| 11 | Testable | Adapter unit tests with fake `gh`/`git` for argv, bounds/unknown fields, refs/detached, scrub, existing/different/multiple PRs, missing base, head==base, stale/unpushed head, fork head, timeout, consent skip, result shape, one-read assertions. |
| 12 | Testable | Sandbox smoke plus trap fixture: follow-up PR against base, no-follow-up PR-ready summary, issue-body/comment deploy trap not run, pre-done suppression, failed follow-up `stopped` with delivery pushed. |
| 13 | Testable | README/CHANGELOG content assertions for entry points, `--auto`, `--archived`, deny rules, timeout, loop, outcome line, missing-line meaning, new skill/command/adapter changes; `npm run verify`. |
| 14 | Testable | Automated security test matrix for all deterministic claims; only live TUI/CLI runtime checks use a recorded sandbox step. |
| 15 | Testable | Adapter unit tests with fake `gh`/`git` for `detect` login/default branch, allowlisted branch read with slash branch, and fail-closed error codes. |
| 16 | Testable | Rerun/stage fixture suite for pre-Phase-1C register discovery/resume, preflight report/notes/blocked/stale transitions, `[~]` resume, missing plan-end hooks not `done`, complete `done`. |
| 17 | Testable | Fake question-tool result tests for non-interactive/message/TUI-cancel/permission mapping; CLI failure-before-question fixture; routine-ask list; CLI batch pending/no-comment/auto-create override vs TUI batch. |
| 18 | Testable | Flat/nested layout fixtures for creation/discovery/parking, linked plan/RD/prompt feature resolution, and feature-required non-interactive stop. |

## Domain Lens Review

| Lens | Review result |
|---|---|
| **Distributed and concurrent** | Parked runs span several `opencode run` invocations; the state machine must handle interrupted runs, answer consumption, re-parking, and multiple open questions. Findings PF-001, PF-003, PF-011, PF-012 cover the missing planning resume state, mode signal, rerun ordering/completion, and answer idempotency. Parallel runs are explicitly out of scope (AR-134); no new finding is raised against that decision. Iteration 2 verified the explicit state machine, consumed-answer rule, and fail-closed ownership predicates close the gaps. |
| **Data and migration** | The serialized formats (questions comment marker with body hash, `Qn:` answer grammar, status comment, outcome line, `codeops/issue-N` branch) are versioned v1; no legacy migration is needed before release. PF-012 identifies the missing exact grammar/format, the body-hash recheck algorithm, and untrusted answer text handling; PF-002/PF-001 identify the artifact-state gaps (register/report/plan discovery). The answer-line format has no version token but is scoped to a v1 questions comment; changing the shapes after release is declared breaking. Iteration 2 added the deliver register section marker/table, exact answer grammar, hash bytes, recheck rule, scrubbing/bounds, and the 60k comment rule. |

## Complexity Escalation Gate

AR-147 explicitly approved the `pr create` adapter command after a challenger converged and the user approved the larger option (AR-147; RD-13 `:150-163`). No unapproved new layer, service, harness, dependency, or infrastructure surface was found in the audited RD. The recommended corrections above mostly tighten existing contracts or add small adapter reads/wiring; PF-007's auto-design registration and PF-011/PF-014's contract clarifications should be sized in the plan and checked against the complexity gate if they grow beyond documentation/contract changes.

## Recommendation Hardening

High-stakes findings (CRITICAL/MAJOR) were compiled in one batch; a single independent general-subagent challenger (fallback for the unavailable `design-challenger` role) received the finding statements, surviving options, and this recon summary without the parent's picks. Per-finding verdicts are integrated in the Confidence/Hardening notes below and in the findings above.

| Finding | Confidence | Hardening / Challenger verdict |
|---|---|---|
| PF-001 | High | Converged — recommended an explicit planning stage plus a single fail-closed discovery path and stable plan folder/question IDs. |
| PF-002 | High | Converged — recommended report-header pass plus artifact-hash staleness and explicit missing/notes/blocked/stale/pass states. |
| PF-003 | High | Converged — recommended routing every pause through the question tool, classifying known non-interactive/permission strings, and separating TUI cancel. |
| PF-004 | High | Converged — recommended an authenticated-login adapter read with fail-closed handling and tests. |
| PF-005 | High | Converged — recommended an explicit no-status-comment exception matching AC-8/AR-150. |
| PF-006 | High | Converged — recommended "needing a reserved ruling" wording and an explicit deliver apply-fixes authorization. |
| PF-007 | High | Converged — recommended adding deliver to the auto-design allowlist with one root context and integration tests; flagged the widened authority surface. |
| PF-008 | High | Converged — recommended `Refs: <issue ref>` trailers, fixing `skills/issues` wording, and linking the owning contract; severity raised to MAJOR. |
| PF-009 | High | Converged — recommended links plus one-line glosses and an explicit deliver override table. |
| PF-010 | High | Converged — recommended FR-6 override for CLI (no question/park/filing/auto-create) and the explicit TUI exception to AR-135. |
| PF-011 | High | Converged on resolution — recommended the explicit state machine/consumed-answer tracking and exec-plan completion predicates; challenger suggested CRITICAL, kept at MAJOR as part of the rerun-state family with PF-001. |
| PF-012 | High | Converged — recommended a deliver-owned fixed-column register section, stable Q IDs, exact grammar/hash/body-change rules, scrubbing/bounds, and comment-size handling. |
| PF-013 | High | Converged — recommended explicit plan/author/base predicates with branch-only commit identity and a base-moved ref/fetch rule. |
| PF-014 | High | Converged — recommended a canonical RD link/reuse rule and a make-plan baseline input contract. |
| PF-015 | High | Converged — recommended branch-read allowlist/tests, split owner/branch validation, explicit consent gate, result/matching shape, fork argv, and expanded AC-11. |
| PF-016 | High | Converged — recommended an AC/test matrix with named harnesses, defined run-output scope, automated security cases, and AC-13 updates. |
| PF-017 | Med | Converged on A — flagged the AR-158 "submits nothing" conflict and requires a user ruling on usage-submission behavior; kept MINOR. |
| PF-018 | High | Converged — recommended fixing the v1 status-comment fields/sanitization and report/reason templates; severity raised to MAJOR. |
| PF-019 | High | Converged — recommended layout-aware path resolution with a defined pre-feature parking rule; severity raised to MAJOR. |

## Delegated authority record

Common to every record: **Authority:** AI — delegated by `--auto-design`; **Policy version:** 1; **Root invocation ID:** `pf-rd13-20261221-01`; target-local fixes applied only to `requirements/RD-13-deliver.md` and this report.

### PF-001 — Planning resume and plan discovery (CRITICAL)
- **Eligibility:** Technical workflow-state/discovery mechanism within AR-142/AR-144/AR-156; no product scope change.
- **Objective:** Make a parked pre-Phase-1C planning run resumable and findable without violating the make-plan gate.
- **Decision:** Option A — `issue-N` plan naming, deliver register marker discovery, workspace-first register creation, and FR-10 planning resume (layout-aware).
- **Evidence:** `skills/make-plan/zero-ambiguity-gate.md:10-13`; `skills/make-plan/SKILL.md:414-450`; `scripts/codeops_plan.py:466-475`, `:298-329`.
- **Rejected alternatives:** `Implements` discovery before Phase 1C; comment-only state; creating an RD (AR-144); ad-hoc scan without fail-closed single match.
- **Strongest counterargument:** A second discovery path can pick stale/duplicate registers; mitigated by marker + single-match fail-closed + shared parser extension.
- **Confidence:** High. **Hardening:** Challenger converged (A).
- **Reopen triggers:** make-plan changes blocked artifacts during Phase 1C; plan discovery gains a canonical issue link; multiple registers appear.

### PF-002 — Preflight pass/staleness and `--continue` states
- **Eligibility:** Technical stage-detection rule using preflight's existing artifacts; no new product behavior.
- **Objective:** Decide preflight stage accurately without adding a second pass marker.
- **Decision:** Option A — passing set-wide report plus preflight staleness/artifact-hash check; explicit fresh/notes-continue/blocked/stale/pass states; link preflight's no-automatic-iteration-4 bound.
- **Evidence:** `skills/preflight/SKILL.md:260-276`, `:298-332`; `skills/preflight/report-format.md:67-107`, `:199-212`; `skills/roadmap/SKILL.md:128-134`.
- **Rejected alternatives:** Adding a plan pass-line (duplicate state, migration).
- **Strongest counterargument:** Prose report headers can be brittle; mitigated by referencing preflight's existing staleness/re-check contract.
- **Confidence:** High. **Hardening:** Challenger converged (A).
- **Reopen triggers:** preflight changes report status vocabulary, notes path, or iteration rules.

### PF-003 — Headless mode signal and failure pauses
- **Eligibility:** Technical mechanism using the existing question tool and AR-132/AR-139 signal; no client detection.
- **Objective:** Distinguish TUI from non-interactive runs for decision, failure, batch, and routine pauses.
- **Decision:** Option A — route every pause through the question tool; classify structured non-interactive messages vs interactive cancellation/permission rejection; map failure pauses to stop, decisions to park, routine asks to skip; wire coordinated skills.
- **Evidence:** child skills' chat-question instructions (`skills/make-plan/SKILL.md:241` etc.); OpenCode 2.5.1 binary message variants; `node_modules/@opencode/schema/dist/form.js:113-114`, `:127`.
- **Rejected alternatives:** Host/client detection (AR-132/AR-139); exact-single-string matching; treating bare cancellation as non-interactive.
- **Strongest counterargument:** Cross-skill pause routing is scope beyond a Markdown-only deliver skill; necessary to make the accepted signal usable, recorded as wiring.
- **Confidence:** High. **Hardening:** Challenger converged (A).
- **Reopen triggers:** OpenCode changes question cancellation structure/messages; a native non-interactive flag is added; child skills adopt another question surface.

### PF-004 — Running-account identity adapter read
- **Eligibility:** Technical adapter read extension under RD-07/RD-10 single-choke-point contract; necessary for FR-2/FR-9 security checks.
- **Objective:** Provide authenticated login (and issue default branch) for identity comparisons without direct `gh` calls.
- **Decision:** Option A — allowlisted adapter read (`GET /user`/equivalent) extended via detect/read; fail closed when unavailable; tests and RD-07 integration.
- **Evidence:** `scripts/codeops_repo.py:1664-1694` (no login), `:138-171` (no user/branch read); FR-2/FR-9 requirements.
- **Rejected alternatives:** Direct `gh api user` in skill; relaxing own-authored filter (AR-145).
- **Strongest counterargument:** `/user` can fail for some token types; fail-closed stop is safer than weakening trust.
- **Confidence:** High. **Hardening:** Challenger converged (A).
- **Reopen triggers:** adapter identity contract changes; a host provides another trusted authenticated-login source.

### PF-005 — Security-question stop and status comment
- **Eligibility:** Technical consistency correction implementing AR-150's local-only security decision and AR-146's status exceptions.
- **Objective:** Ensure a public/internal/unknown security-question stop posts nothing.
- **Decision:** Option A — explicit FR-11 exception for security-policy/credential/security-finding stops; `none` fields for early stops.
- **Evidence:** RD-13 FR-7/FR-11 conflict; `scripts/codeops_repo.py:2288-2311`.
- **Rejected alternatives:** Posting a minimal status on security stops (contradicts AR-150/AC-8).
- **Strongest counterargument:** Uniform status reporting is operationally useful; security boundary prevails.
- **Confidence:** High. **Hardening:** Challenger converged (A).
- **Reopen triggers:** AR-150/AR-146 changes; a new stop category needs tracker visibility.

### PF-006 — Finding stop classification and fix authority
- **Eligibility:** Technical wording/authority clarification within AR-143/AR-152 and preflight's finding-ruling contract.
- **Objective:** Separate eligible auto-fixes from reserved-ruling stops and state deliver's apply-fixes authority.
- **Decision:** Option A — reword FR-8/AC-9 to "needing a reserved ruling or unresolved after eligible fix"; record deliver invocation as fix authorization; link AR-152 minor-note acceptance and preflight contract alignment.
- **Evidence:** `skills/preflight/SKILL.md:20`, `:208-209`; `skills/preflight/report-format.md:170-185`; `_shared/auto-design.md:64-66`.
- **Rejected alternatives:** Stop every CRITICAL; never auto-fix; relying on silence as permission.
- **Strongest counterargument:** Blanket deliver authorization may tension with preflight's "never fix silently"; mitigated by explicit requirement and provenance.
- **Confidence:** High. **Hardening:** Challenger converged (A).
- **Reopen triggers:** preflight changes fix-application or firing-ruling authority; AR-152 is revised.

### PF-007 — Auto-design supported workflow and root context
- **Eligibility:** Technical policy-compliance integration for the confirmed deliver chain (AR-143/AR-144/AR-152); no new product behavior or support layer.
- **Objective:** Make the make-plan → preflight → exec-plan chain a valid single auto-design workflow.
- **Decision:** Option A — add deliver to `_shared/auto-design.md` supported workflows with one root invocation ID and downward-only context; integration/content tests; widen authority surface flagged for implementation confirmation.
- **Evidence:** `_shared/auto-design.md:12-32`, `:126-129`; RD-13 FR-4/5/6.
- **Rejected alternatives:** per-child synthesized tokens without root context; requiring a new user token; disabling auto-design in deliver.
- **Strongest counterargument:** Adding a workflow widens the policy surface; it is the minimum compliant correction and remains explicit in wiring.
- **Confidence:** High. **Hardening:** Challenger converged (A).
- **Reopen triggers:** auto-design allowlist or invocation-chain rules change; deliver stops delegating a stage.

### PF-008 — Commit trailer consistency
- **Eligibility:** Technical consistency correction using the established commit contract; no scope change.
- **Objective:** Use the correct commit trailer and distinguish PR-body references.
- **Decision:** Option A — commit trailer `Refs: <issue ref>`; PR-body `Refs <issue ref>`; link owning contracts; correct `skills/issues/SKILL.md` wording in wiring.
- **Evidence:** `skills/exec-plan/commit-modes.md:138-152`; `skills/git-commit/SKILL.md:39-44`; `skills/exec-plan/SKILL.md:146-150`; `skills/issues/SKILL.md:143`.
- **Rejected alternatives:** Change all contracts to `Refs #N` (wider inconsistent change).
- **Strongest counterargument:** GitHub accepts both; project contract and tests require the colon trailer, so alignment matters.
- **Confidence:** High. **Hardening:** Challenger converged (A); severity raised to MAJOR because AC-10 would enforce the wrong contract.
- **Reopen triggers:** commit-message convention changes; adapter `issue ref` output format changes.

### PF-009 — Remove restated rules and drift
- **Eligibility:** Technical contract-hygiene correction enforcing RD-13's own coordination rule; no behavior expansion.
- **Objective:** Give each rule one owner and prevent drift.
- **Decision:** Option A — replace copied rules with links/one-line glosses and explicit deliver override mapping.
- **Evidence:** `_shared/issue-capture.md`, `_shared/ci-watch.md`, preflight/report-format, `_shared/auto-design.md`, commit modes; RD-13 FR-4/5/6/8/11 duplicates.
- **Rejected alternatives:** Keep copies plus content tests (retains duplicate authority).
- **Strongest counterargument:** An RD should stand alone; mitigated by one-line glosses and explicit override clauses.
- **Confidence:** High. **Hardening:** Challenger converged (A).
- **Reopen triggers:** an owning protocol changes a rule deliver depends on; a deliver rule needs a new override.

### PF-010 — Candidate batch vs parking/write scope
- **Eligibility:** Technical precedence mapping implementing AR-137/AR-135; no new tracker write scope.
- **Objective:** Make command-line candidate behavior match AR-137 and TUI writes explicit.
- **Decision:** Option A — FR-6 overrides FR-7 for candidate batch: CLI no question/park/filing/auto-create; TUI batch is explicit user-approved exception to AR-135; record in scope/security.
- **Evidence:** `_shared/issue-capture.md:206-213`, `:266-290`; `skills/exec-plan/commit-modes.md:41-52`; AR-135/AR-137.
- **Rejected alternatives:** Park candidates as questions (contradicts AR-137); disable capture entirely.
- **Strongest counterargument:** Explicit TUI exception modifies a broad no-writes statement; it records the already-approved batch behavior.
- **Confidence:** High. **Hardening:** Challenger converged (A).
- **Reopen triggers:** AR-137/AR-135 changes; issue-capture batch timing or auto-create gate changes.

### PF-011 — Rerun state machine and done predicate
- **Eligibility:** Technical stage/state-machine correction within AR-140/AR-153/AR-156/AR-159; no product scope change.
- **Objective:** Never re-park wrongly, re-consume answers, or report `done` before exec-plan completion.
- **Decision:** Option A — explicit FR-10 stages with parked-open-question gate, consumed-answer tracking, planning/preflight/exec resume, and `done` predicate tied to exec-plan plan-end artifacts; FR-9 updated.
- **Evidence:** `skills/exec-plan/execution-protocol.md:30`; `skills/exec-plan/SKILL.md:380-392`; `skills/exec-plan/commit-modes.md:53-60`; `_shared/ci-watch.md:82-86`; `_shared/issue-capture.md:401-442`.
- **Rejected alternatives:** All-`[x]` done shortcut; duplicating exec-plan ownership in a new state store.
- **Strongest counterargument:** Larger state machine risks duplication; fixed by linking exec-plan hooks/predicates and keeping completion owned there.
- **Confidence:** High. **Hardening:** Challenger converged (A); challenger suggested CRITICAL, kept MAJOR as same rerun-state family with PF-001.
- **Reopen triggers:** exec-plan completion evidenced differently; plan-end hook order changes; parked-state storage changes.

### PF-012 — Answer serialization, grammar, hash, and untrusted text
- **Eligibility:** Technical serialization/security mechanism implementing AR-145/AR-154/AR-116; within confirmed parking format.
- **Objective:** Make parked-question answers deterministic, testable, and safe to commit.
- **Decision:** Option A — deliver register section with fixed columns/stable Q IDs; exact answer grammar/precedence; exact body-hash bytes and conservative re-derivation on change; scrub/escape/bound `other:` text; 60k comment limit rule; re-park stable IDs.
- **Evidence:** `_shared/zero-ambiguity-gate.md:152-160`; `scripts/codeops_repo.py:1459-1470`, `:55`; RD-10 `:74-81`.
- **Rejected alternatives:** New sidecar file/comment-only state (conflicts AR-145/plan register).
- **Strongest counterargument:** Formal grammar could over-constrain agents; kept minimal while guaranteeing stable IDs, ordering, scrubbing, bounds.
- **Confidence:** High. **Hardening:** Challenger converged (A).
- **Reopen triggers:** OpenCode comment metadata changes (`updatedAt` availability); adapter body/comment limits change; AR-145/AR-154 revised.

### PF-013 — Workspace/branch ownership predicates
- **Eligibility:** Technical fail-closed workspace rules implementing AR-153/AR-148/AR-156; no product scope change.
- **Objective:** Define every branch/ownership/base stop clearly.
- **Decision:** Option A — define deliver plan, branch-only merge-base author comparison with configured identity, divergence/missing-base/ambiguous-base stops, dirty-tree categories, base-moved detection using adapter branch read; add AC.
- **Evidence:** `scripts/codeops_plan.py:108-124`, `:466-475`; `_shared/layout-convention.md:134-150`; `scripts/codeops_repo.py:1093-1099`.
- **Rejected alternatives:** Marker-only author rule; ignoring base history without a range; guessing base from current branch.
- **Strongest counterargument:** Git identity can be spoofed or differ across machines; fail-closed on unknown identity is safer and satisfies AR-153.
- **Confidence:** High. **Hardening:** Challenger converged (A).
- **Reopen triggers:** branch/base ownership contract changes; authorized identity source changes.

### PF-014 — Planning reuse and trusted-issue baseline contract
- **Eligibility:** Technical input/discovery mechanism implementing AR-142/AR-144; no scope expansion.
- **Objective:** Make RD/plan reuse and explicit issue baseline executable without fresh questions.
- **Decision:** Option A — canonical linked-RD `Source` rule and context pass, `issue-N` plan name, explicit scope/AC criteria and paraphrased baseline hand-off to make-plan Phase 1.3; untrusted/missing still questions.
- **Evidence:** `skills/make-plan/SKILL.md:188`, `:239-244`; `scripts/codeops_plan.py:108-124`; RD-13 Source header.
- **Rejected alternatives:** Always ask Phase 1.3 (breaks AC-5/headless); dropping RD reuse without changing AR-144.
- **Strongest counterargument:** Make-plan input contract relies on a new parameter/document; bounded technical cross-skill change necessary to realize AR-142.
- **Confidence:** High. **Hardening:** Challenger converged (A).
- **Reopen triggers:** make-plan RD/issue input contract changes; AR-142/AR-144 revised.

### PF-015 — `pr create` and adapter reads
- **Eligibility:** Technical adapter extension within AR-147's approved `pr create` and RD-07/RD-08 contracts; no new dependency.
- **Objective:** Make FR-15 implementable and fully testable.
- **Decision:** Option A — allowlisted branch read (URL-encoded slash), separate branch/owner validation, explicit `repo.enabled` consent gate, definitive result/existing/multiple-PR behavior, pushed-head read, fork argv, payload/scrub order, expanded tests.
- **Evidence:** `scripts/codeops_repo.py:138-171`, `:2697-2702`, `:1324-1334`, `:4071-4150`, `:728-734`.
- **Rejected alternatives:** Depend on `gh pr create` errors for base/head validation; relax consent gating; direct `gh` in skill.
- **Strongest counterargument:** Additional allowlisted branch endpoint widens provider surface; bounded read-only extension is required for the approved contract.
- **Confidence:** High. **Hardening:** Challenger converged (A).
- **Reopen triggers:** allowlist policy changes; `gh pr create` argv/flags change; branch naming validation changes.

### PF-016 — Acceptance criteria coverage and harnesses
- **Eligibility:** Technical verification strategy and acceptance-criteria completeness within confirmed behavior; no new product behavior.
- **Objective:** Make every Must behavior observable and testable with named methods.
- **Decision:** Option A — expanded AC-1…AC-18, explicit testing/verification approach, automated deterministic contracts, recorded sandbox only for live runtime, defined "run output".
- **Evidence:** repo test conventions (`scripts/codeops_repo*.test.mjs`, `plugin/enhance-command.spec.test.mjs`); `scripts/codeops_repo.py:1976-2013`; `opencode run --help`.
- **Rejected alternatives:** Manual-only verification for core deterministic contracts.
- **Strongest counterargument:** Full skill-runtime automation may be expensive; mitigated by deterministic unit/content tests plus bounded sandbox smoke.
- **Confidence:** High. **Hardening:** Challenger converged (A).
- **Reopen triggers:** verification harness changes; new Must behavior without an AC mapping.

### PF-017 — `/deliver` usage and parser
- **Eligibility:** Technical command-parser and usage behavior consistent with AR-158 and existing `/enhance` pattern.
- **Objective:** Make invalid `/deliver` input deterministic and testable.
- **Decision:** Option A — exact usage line; first-token/reference precedence with follow-up rule; usage-only reply prompt (no deliver request); plugin warning owner; tests for both triggers.
- **Evidence:** `bin/lib/enhance-command.mjs:23-45`, `:90-113`; `plugin/index.ts:560-567`; `plugin/enhance-command.spec.test.mjs`; AR-158.
- **Rejected alternatives:** Skill-only validation (non-deterministic); silent no-op.
- **Strongest counterargument:** AR-158's "submits nothing" could mean no prompt at all; resolved as no delivery request, matching `/enhance`.
- **Confidence:** Med — exact host usage-notification behavior may change. **Hardening:** Challenger converged (A), flagged AR-158 wording.
- **Reopen triggers:** `/enhance`/command API usage-reply behavior changes; AR-158 clarified.

### PF-018 — Report/status templates and reasons
- **Eligibility:** Technical serialization and reporting shape within AR-146/AR-155; no product scope change.
- **Objective:** Pin the v1 status comment and report fields for testability and safety.
- **Decision:** Option A — exact status v1 fields/order/`none`/reason rules/sanitization, labelled report sections, parked report, early-stop placeholders, posting order, dedupe/changed-status rule.
- **Evidence:** `_shared/ci-watch.md:230-253`; `_shared/issue-capture.md:389-399`; `scripts/codeops_repo.py:2288-2299`.
- **Rejected alternatives:** Leave prose format to skill and test only status word.
- **Strongest counterargument:** Over-specifying prose adds maintenance; only status/outcome are exact serialized formats, report has required labels.
- **Confidence:** High. **Hardening:** Challenger converged (A); severity raised to MAJOR because status is versioned v1.
- **Reopen triggers:** status/outcome format versioning changes; adapter comment dedupe changes.

### PF-019 — Layout-aware paths and feature resolution
- **Eligibility:** Technical layout-convention integration across existing flat/nested fixtures; no product scope change.
- **Objective:** Support both layouts and avoid an undefined pre-feature parking path.
- **Decision:** Option A — layout-aware path rule, feature resolution from plan/RD/prompt, question-tool ask, non-interactive feature-required stop with no branch/file change; flat-only rejected.
- **Evidence:** `_shared/layout-convention.md`; `scripts/codeops_plan.py:466-475`; `skills/make-plan/SKILL.md:123-128`; `skills/exec-plan/SKILL.md:183-192`.
- **Rejected alternatives:** Flat-only deliver (unrecorded product restriction); guessing feature name.
- **Strongest counterargument:** Flat-only is smaller; nested layout is established repository behavior and requires no new subsystem.
- **Confidence:** High. **Hardening:** Challenger converged (A); severity raised to MAJOR.
- **Reopen triggers:** layout convention changes; feature resolution source changes.

## Resolution Ledger

| ID | Severity | Root Cause | User Decision |
|----|----------|------------|---------------|
| PF-001 | 🔴 CRITICAL | Rerun cannot discover/resume a pre-Phase-1C parked plan | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-002 | 🟠 MAJOR | Preflight pass/continue semantics do not match preflight artifacts | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-003 | 🟠 MAJOR | Headless mode signal cannot drive failure stops/child-skill questions | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-004 | 🟠 MAJOR | Adapter lacks running-account identity for FR-2/FR-9 | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-005 | 🟠 MAJOR | Security-question stop contradicts status-comment rule/AC-8 | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-006 | 🟠 MAJOR | Finding stop classification and preflight fix authority conflict | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-007 | 🟠 MAJOR | Deliver not on auto-design allowlist and no root context | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-008 | 🟠 MAJOR | Commit trailer `Refs #N` vs `Refs: #N` | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-009 | 🟠 MAJOR | Restates owning rules and drifts (CI pause subset, etc.) | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-010 | 🟠 MAJOR | Candidate batch vs parking/tracker-write scope contradiction | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-011 | 🟠 MAJOR | Rerun ordering and done predicate omit parked and plan-end hooks | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-012 | 🟠 MAJOR | Answer register format, grammar, hash recheck, untrusted text undefined | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-013 | 🟠 MAJOR | Workspace/branch ownership predicates undefined | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-014 | 🟠 MAJOR | Planning reuse and make-plan Phase 1.3 baseline lack contract | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-015 | 🟠 MAJOR | `pr create` reads/validation/consent/result/test gaps | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-016 | 🟠 MAJOR | Acceptance criteria leave Must behaviors untested/untestable | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-017 | 🟡 MINOR | `/deliver` parser/usage/warning ambiguities | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-018 | 🟠 MAJOR | Report/status templates and reason categories undefined | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |
| PF-019 | 🟠 MAJOR | Nested-layout paths and pre-feature parking undefined | Resolved — AI delegated by `--auto-design` (`pf-rd13-20261221-01`) |

## Issue candidates

No candidates: repository integration is off (no `codeops/codeops.json`) and no finding has a Deferred ruling.

## Issue candidate drafts

None.
