# Skill Wiring and Documentation: deliver — Take a Tracker Issue Through CodeOps

> **Document**: 03-05-skill-wiring-and-documentation.md
> **Parent**: [Index](00-index.md)

## Overview

Wire the coordinating skill into the owners of the gates it invokes, and update user/release docs.
Each change is a small link or clause; no owning rule is copied into `skills/deliver/SKILL.md`
(RD-13 "Coordination, not duplication"). All decisions are traced to AR-4, AR-5, AR-8, AR-10,
AR-11, AR-12, AR-16, AR-18, AR-19, AR-21, AR-22, AR-24, AR-25, AR-28, AR-29 with the
preflight clarifications in the register.

## Changes by owner

### `_shared/auto-design.md` (AR-4, AR-8)

- Add `deliver` to the closed supported-workflow list.
- Add one short clause: the deliver invocation itself is the root workflow activation (no token
  required on the deliver entry), assigns the root invocation ID, and propagates the downward-only
  context to make-plan, preflight, and exec-plan; child skills inherit that root context instead
  of minting a second root ID; deliver passes `--auto-design` to those explicitly invoked children;
  reserved categories and permission state remain unchanged.
- State that the context carries no interactivity/client field; mode is learned only from the
  question tool's classified result. Add a narrow non-reserved clause: under deliver + auto-design,
  acceptance of eligible minor (🟡) preflight plan-document notes with delegated provenance is a
  technical report-note class, not risk acceptance; amend the "never silently accept or waive
  risk" wording to name this deliver-specific minor-note rule while reserved/security/scope risks
  remain unchanged. Add a deterministic content/integration check asserting the allowlist, root
  propagation, minor-note clause, and that the other workflows' token-only rules remain intact.

### `_shared/layout-convention.md` (AR-5)

- Add `deliver` to the layout-aware skill list that links here (it resolves flat/nested plan
  folders, registers, and the nested feature before branch/file changes).

### `_shared/issue-capture.md` (AR-8)

- Add a short "Deliver override" subsection under the batch rules: in a command-line deliver run,
  the preflight/exec-plan candidate batch pause is routed through the question tool; a
  non-interactive cancellation means no batch question is presented, nothing is filed or
  auto-created, and candidates stay pending in the plan/report ledger and are listed in the run
  report. In the TUI the normal user-approved batch remains available and is the explicit
  exception to AR-135 for issue #N's run. Deliver-authored automatic comments (questions/status)
  pass `--capture` as the call-time `repo.enabled` gate. Owning rules for qualification, state,
  security, and summaries stay here.

### `_shared/ci-watch.md` (AR-12)

- Add a "Deliver integration" subsection that keeps the existing one-status-check plan-end rule and
  phrases for non-deliver workflows intact, and adds the explicit deliver-only override: a deliver
  run waits only for an already-running watcher from the current session within its existing
  30-minute deadline (never starts a second watcher); with no running watcher it status-checks
  once; `watching` after that check stops `ci-watch-active` for rerun status-check; unresolved red
  (ours)/uncertain/fix failure stops `ci-red`; green/timed-out/no-CI/not-triggered and red
  (unrelated)/red (infrastructure) are settled per the owner protocol. Do not restate the watch
  rules elsewhere.

### `skills/make-plan/SKILL.md` (AR-5, AR-19, AR-20)

- Add optional `--rd <path>` input alongside `--issues`: validated repo-relative RD path; when
  combined with `--issues`, read it as source context without the RD-selection question, keep
  `Implements` as the member issue(s), and never create an RD. A linked-RD path is used only when
  its header `Source` is exactly `gh:N` or the issue URL matching the issue repository (AR-19).
  When deliver invokes make-plan without `--rd`, make-plan skips the optional RD-selection
  question for that invocation; normal invocations keep today's RD question.
- Add optional `--plan-dir <path>` input (validated layout-aware repo-relative plan directory):
  deliver passes the resolved `plans/issue-N/` or nested feature path; make-plan names/creates or
  reuses that folder, including a marker-only register folder, and resumes the existing
  plan/register with recorded answers.
- Path validation for all new path inputs (`--rd`, `--plan-dir`, `--scope-baseline`): resolve
  against the repository root, reject absolute paths, `..` components, and symlink escapes, require
  `--rd` under the layout's requirements root, `--plan-dir` under the layout's plans root, and
  `--scope-baseline` under the validated repository scratch root `codeops/tmp/<runtime-id>/`
  (deliver converts the `$CODEOPS_TMPDIR` path to its repo-relative form); test traversal, absolute
  `$CODEOPS_TMPDIR` rejection, and symlink negative cases in ST-49.
- Add optional `--scope-baseline <path>` input: a validated JSON object
  `{issueRef, source, scope, acceptance, authorAssociation, external, bodyHash}` written by deliver
  under `$CODEOPS_TMPDIR` and passed as its repository-relative path. Make-plan re-reads the issue through `codeops_repo.py issue get N --full`
  and accepts the baseline only when the live author association is OWNER/MEMBER/COLLABORATOR,
  `source` matches the issue repository/ref, the body hash matches the current issue body, and
  scope/acceptance are non-empty bounded/scrubbed values; `issueRef` must equal the `--issues`
  member ref. When accepted, make-plan records the paraphrased scope/acceptance baseline and its
  citation as the confirmed Phase 1.3 baseline and does not ask the confirmation question; it
  never copies the issue body. A supplied baseline that is malformed, untrusted, mismatched, or
  stale is rejected as `invalid-input`; only when no baseline is supplied does normal Phase 1.3
  asks/park behavior remain.
- Add a short "Invoked by deliver" pause-routing note: decision questions go through the question
  tool and a non-interactive cancellation returns pending question records to deliver for parking;
  under active auto-design, detected verify commands are used without asking (none detectable
  asks through the question tool and a non-interactive result stops with `verify-unavailable`);
  a missing roadmap creation ask is **not** skipped by deliver and follows normal question-tool
  routing; resume on an existing
  plan/register with recorded answers; plan folder `issue-N` when new; fork-qualified `Implements`
  matching handled by the parser (`gh:N` or `gh:<issueRepository>#N`, AR-20).
- Post-plan roadmap ask and apply: when a deliver run creates a plan and the roadmap is missing,
  emit the canonical shared pending decision `{kind: "decision", key: "make-plan/roadmap",
  child: "make-plan", question: "Create a roadmap for this plan?", options: ["Create the roadmap",
  "Do not create a roadmap"], ...}` through the question tool; a non-interactive cancellation
  returns it to deliver for parking. On resume of the complete plan with recorded answers, match
  the resolved register row by canonical question text plus ordered options, apply the recorded
  choice through the roadmap skill (create the roadmap or record the no-roadmap choice), and
  return without re-planning or re-asking; unmatched/open records stay questions. Test in ST-49
  and ST-45.
- Preserve normal-mode chat question-round wording and existing content-test phrases; scope the
  new pause routing to the deliver invocation context.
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
  updated, phase baseline tree/expected-modification-set/scope-mode metadata, execution-appended
  `Fix CI:` tasks, ledger sections `05-findings.md`, runtime AR rows do not stale a passing report;
  substantive design changes do). Keep the existing compare-and-targeted-recheck rule as the
  general rule.
- `--continue` states: no report → fresh; `_preflight-notes.md` or `REVIEW IN PROGRESS` →
  `--continue`; completed blocked → stop (or interactive resolution); passing report stale by
  digest → targeted re-scan; passing current → consume. A completed report status/digest takes
  precedence over leftover `_preflight-notes.md`.
- Fix authority: invoking deliver + `--auto-design` authorizes fixing eligible in-scope
  plan-document findings; reserved rulings and iteration-bound handling follow the preflight skill.
  Under deliver + auto-design, eligible minor (🟡) notes are recorded as accepted notes with
  delegated provenance (deliver root ID/eligibility) without a user ruling; reserved, security, and
  scope decisions still stop/park. Explicitly amend the existing "never auto-waive risk" and
  "delegated resolution does not authorize waiving a finding" wording in `SKILL.md` and
  `report-format.md` with this narrow deliver-specific clause (minor plan-document note, not risk
  acceptance), and record the rule in the pass-tier/report sections so `PASSED WITH NOTES` has an
  authorized provenance path.
- Blocked-report recovery: an interactive `/deliver` rerun of a completed blocked report routes to
  preflight resolution/re-scan through the question tool (present the finding, collect the
  reserved ruling, apply an authorized fix, verify, write a new report); a non-interactive result
  stops. Add this route as an owner rule in the preflight skill/report format.
- Pause routing: all pauses use the question tool and return the shared pending-question record
  (03-04); deliver classifies the result and routes answered/inline, non-interactive decision →
  park, non-interactive routine → skip/list (no park), non-interactive failure → stop, interactive
  cancellation → re-ask/stop locally (AR-16).

### `skills/exec-plan/SKILL.md`, `execution-protocol.md`, `commit-modes.md` (AR-8, AR-11, AR-12, AR-16)

- Resume: extend the load path so an all-`[x]` plan invoked by deliver with missing plan-end
  completion evidence runs the idempotent plan-end hooks (final verify if not recorded for the
  verified head, CI closure/status, `## Issue closes`, candidate batch override, outcome follow-up,
  roadmap) instead of the "already complete" stop. Keep the normal all-`[x]` stop for non-deliver
  callers.
- Completion evidence: after the final verify and plan-end CI closure, exec-plan writes/updates a
  `## Delivery verification` section in `05-findings.md` with this exact grammar:
  ```markdown
  ## Delivery verification

  - final-verify: pass
  - verified-head: <40-64 lowercase hex>
  - verified-at: <YYYY-MM-DD HH:MM>
  - ci-closure: settled|active|red
  ```
  `final-verify` is `pass` or `fail`; `verified-head` is the full code commit SHA verified (ledger
  follow-up commits may descend from it); `ci-closure` is the owner protocol's settled/active/red
  result (settled includes green/timed-out/no-CI/not-triggered and red-unrelated/red-infrastructure,
  and correlates a fixed red-ours row with its later green row). No `outcome-pushed` flag is
  stored. `deliver`'s skill derives `--outcome-pushed` for `stage` by comparing the local
  `codeops/issue-N` HEAD with `codeops_repo.py branch get codeops/issue-N --repository push` (true
  only when the remote tip equals local HEAD, so the evidence/outcome commit is actually on the
  remote, and only after worktree/evidence cleanliness is established); a remote-read failure maps
  through the normal reason catalog. `stage` also receives the local `--current-head`,
  `--worktree-clean`, and `--evidence-committed` and considers verification current only when
  `verified-head` equals it or is an ancestor with only ledger-only commits between them
  (`05-findings.md` under the plan folder and the resolved plan/feature roadmap file
  `plans/00-roadmap.md` or `codeops/features/<feature>/00-roadmap.md`). Malformed/missing evidence
  is treated as final verify missing (`exec`), never guessed; all-`[x]` resume re-runs final verify
  unless the evidence is current and passing. The plan-end/roadmap update is committed and pushed
  before `stage` claims done so the tree is clean and evidence is at HEAD.
- Blocked tasks: when a deliver question blocks task(s), exec-plan marks them `[!]` with
  `Blocked: <short reason>` and reports their task IDs; deliver rewrites the note with
  `deliver: Q<n>/AR-<n>` references after `park` allocates IDs. Restoring a resolvable `[!]` task
  uses the existing sanctioned hand edit (`[ ]`, drop blocked suffix) — do not add a parser
  mutation state; restore only when every `deliver:` reference names a resolved deliver question/AR,
  otherwise leave `[!]` and stop `blocked-task`.
- Pause routing: pauses use the question tool and return the shared pending-question record to
  deliver (classify-question results route non-interactive decision → park, non-interactive
  routine → skip/list, non-interactive failure → stop, interactive cancellation → re-ask/stop
  locally); explicitly wire the existing techdocs and analyze-project post-completion hooks to
  return `kind: "routine"` records (`exec-plan/techdocs`, `exec-plan/analyze-project`) so
  non-interactive runs skip/list them while TUI asks them inline. Link, not restate. Keep the
  existing normal-mode chat wording intact.
- Spec-first red-phase contract: recognize a deliver plan Step with `**Red verify**` and tasks
  tagged `[spec-author]`/`[red-phase]`. `[spec-author]` tasks author the declared spec from ST-cases
  (verified by file/ST coverage); `[red-phase]` tasks are verified by observing the expected
  failures from `Red verify` only (a red-phase evidence pass, not a green test run) and record them.
  Both are evidence tasks marked complete without committing; the slice's green task runs
  `Task verify` green, promotes `[x]`, and commits the spec and implementation together so the
  full gate never sees a committed red spec. Record this rule in `execution-protocol.md` and
  `commit-modes.md` (with the deliver plan execution rule); ST-51 pins it.
- Candidate batch: note the deliver command-line override in commit-modes/issue capture points
  (AR-8); TUI batch unchanged.
- Plan-end/CI: state that deliver uses the bounded-watch override in `_shared/ci-watch.md` (wait
  only an already-running session watcher; otherwise one status check; `watching` stops
  `ci-watch-active`) and uses the existing plan-end hooks; no duplicated CI rules.
- Commit format: keep `Refs: #12` / `Refs: owner/repo#N` as the trailer; keep PR-body line
  `Refs <issue ref>` distinct; no closing keyword.
- Parking commit override: add an explicit deliver parking exception in `commit-modes.md` and the
  execution protocol: while a task is `[~]`/blocked or the worktree has uncommitted `[~]` leftovers,
  deliver may commit and push only deliver-owned plan/register/question artifacts; it must never
  stage implementation files or mark a task verified, must preserve hooks, and the pushed commit
  contains no code change. This is an explicit owner exception to "never commit while `[~]`";
  normal commit gating otherwise stays unchanged.

### `skills/git-commit/SKILL.md`, `skills/issues/SKILL.md` (RD-13 Wiring)

- `skills/git-commit/SKILL.md`: confirm/align the `Refs:` trailer wording; no behavior change to
  normal staging/commit flow. Add a narrow deliver parking rule: for a deliver parking push whose
  staged paths are only the deliver-owned plan/register/question artifacts (never implementation
  files), verify the staged allowlist and artifact-only scope, record that verification, and allow
  the push without running the working-tree code gate against uncommitted `[~]` leftovers; hooks
  still run, and a hook failure stops. Normal push commits keep the full-gate rule.
- `skills/issues/SKILL.md:143`: correct the one line that says `Refs #n` in commits to the commit
  trailer `Refs: #n` while keeping `Refs #n` for the PR-body line. Update
  `scripts/issues-skill-content.spec.test.mjs` in the spec step to pin both forms; security/
  data-not-instructions text stays unchanged.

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
- Add a "Recorded sandbox checklist" subsection under that README section with concrete steps,
  prerequisites, fixtures, commands, observable outputs, pass criteria, and the evidence location
  for every runtime-only acceptance flow: (1) TUI `/deliver #N` asks decisions inline and completes
  (AC-1/2/10); (2) headless `opencode run --auto --archived "using CodeOps deliver issue #N"` with a
  decision question posts one `<!-- codeops:deliver-questions v1 body=<16 hex> -->` comment, no
  status comment, and last line `CODEOPS-DELIVER #N: parked — questions parked on the issue`
  (AC-6); (3) trusted reply rerun updates both register views and continues (AC-7); (4) completed
  delivery prints `done — delivery verified and pushed`, one status comment with marker/fields,
  report fields, and `Refs: #N` commits (AC-10/11); (5) each intake rejection set stops with no
  branch/file/comment and a security-marked body is not echoed (AC-3); (6) trusted explicit-scope
  issue skips the scope question and linked-RD context creates no RD (AC-5); (7) a public
  security-question stop posts nothing and a private one may park (AC-8); (8) a reserved preflight
  finding stops without finding text and an interactive rerun resolves it (AC-9); (9) follow-up
  `then open a PR to develop` opens one PR, no request opens none and reports PR-ready, a failed
  follow-up stops with delivery pushed, and an issue-body deploy instruction never runs (AC-12);
  (10) command-line candidate batch leaves candidates pending/listed with no filing while TUI batch
  remains allowed, routine asks are skipped/listed on non-interactive runs and asked inline in TUI,
  and a failure before any question stops headless or asks in TUI (AC-17); (11) flat and nested
  layout creation/discovery/parking and the non-interactive feature-required stop (AC-18). Record each outcome or N/A in the plan's
  `05-findings.md`; the automated ST-47/ST-53 content assertions verify the checklist covers these
  acceptance labels, outputs, and evidence location.
- CHANGELOG "Unreleased" (or the next version section per repository release convention — do not
  hand-edit `package.json`) records: new `deliver` skill, `/deliver` command, adapter `pr create`
  and read extensions, own-account comment dedupe, helper scripts, preflight digest, and docs.
- Task verification for Step 4.7 runs `node --test scripts/deliver-docs-content.spec.test.mjs`
  directly: the task creates a new `scripts/**` spec, so the selector sees `scripts.tooling` (and
  would run the whole group there), while README/CHANGELOG themselves are in the map's
  `ignorePaths`; the scoped direct command remains the task verify and its evidence is recorded.

### `codeops/test-map/content.json` and existing content tests (AR-29)

- Append each new content spec/impl test file path as a literal argument to
  `content.guidance.run.command` (matching existing entries; the group has no `tests` key) only when
  each file exists and is green: `scripts/deliver-skill-entry-content.spec.test.mjs`,
  `scripts/deliver-skill-execution-content.spec.test.mjs`,
  `scripts/deliver-skill-finish-content.spec.test.mjs`,
  `scripts/deliver-skill-content.impl.test.mjs`,
  `scripts/deliver-auto-design-layout-content.spec.test.mjs`,
  `scripts/deliver-make-plan-content.spec.test.mjs`,
  `scripts/deliver-preflight-content.spec.test.mjs`,
  `scripts/deliver-exec-plan-content.spec.test.mjs`,
  `scripts/deliver-shared-contracts-content.spec.test.mjs`,
  `scripts/deliver-docs-content.spec.test.mjs`,
  `scripts/deliver-wiring-content.impl.test.mjs`. Changing this map is a `fullOnPaths` change, so
  the map task falls back to the full verify (record that evidence). Do not register an
  expected-red content spec in the map.
- After the deliver skill exists, add `deliver` to `HYGIENE_SKILLS` in
  `scripts/hygiene-content.spec.test.mjs` so the new skill's footer is checked with every other
  skill.
- Scripts/plugin tests under `scripts/**/*.test.mjs` and `plugin/**/*.test.mjs` are picked up by
  their existing group globs and need no map edit. Keep existing pinned `_shared/ci-watch.md`,
  `commit-modes.md`, `issues`, and make-plan content-test phrases valid; update
  `scripts/issues-skill-content.spec.test.mjs` in the spec-first step as noted above.

## Error Handling

| Error Case | Handling Strategy | AR Ref |
|---|---|---|
| A child skill is invoked by deliver without the root context | Child uses normal `--auto-design` token rules; deliver supplies the context in its invocation | AR-4 |
| Preflight report lacks digest/status | Deliver treats it as stale and runs a targeted re-scan | AR-10 |
| Resolved `[!]` task has no matching Q/AR note | Leave blocked and stop; never guess | AR-11 |
| Report digest algorithm changes | Update helper, report-format, and AC-16 tests together | AR-10 |
| Content test file missing from map | Map task appends each green content spec/impl file to `content.guidance.run.command`; red-phase slices run their declared `node --test <spec>` directly outside the map, and the map-change task runs the full task gate | AR-29 |
| Completed preflight report has leftover notes | Completed status/digest wins; notes only for no-report/in-progress | AR-10 |
| Deliver parking with uncommitted `[~]` work | Artifact-only parking exception; never stage implementation files; hooks run | AR-15 |
| Cross-repository PR creation failure (including gh org-head limitation) | Adapter propagates its closed error; follow-up ends `stopped` `follow-up-failed` with delivery pushed; no local owner-type restriction | FR-15, AR-6 |

## Testing Requirements

The owner content oracles are split so each implementation task has its own green slice:
`scripts/deliver-auto-design-layout-content.spec.test.mjs` (ST-48),
`scripts/deliver-make-plan-content.spec.test.mjs` (ST-49),
`scripts/deliver-preflight-content.spec.test.mjs` (ST-50),
`scripts/deliver-exec-plan-content.spec.test.mjs` (ST-51),
`scripts/deliver-shared-contracts-content.spec.test.mjs` (ST-52),
`scripts/deliver-docs-content.spec.test.mjs` (ST-53…54), and
`scripts/deliver-wiring-content.impl.test.mjs` (ST-55). The orchestrator updates
`scripts/issues-skill-content.spec.test.mjs` in the spec step. The impl suite checks link targets
resolve, no `${PLUGIN_ROOT}`/`.codex/` leaks, no direct `gh` invocations in skills, and no
conflicting restatement of owned rules. The task map update is verified by
`node bin/codeops-test.mjs check --strict`.
