# Deliver Skill: deliver — Take a Tracker Issue Through CodeOps

> **Document**: 03-04-deliver-skill.md
> **Parent**: [Index](00-index.md)

## Overview

`skills/deliver/SKILL.md` is the one coordinating skill. It names each stage, links the owning
skill or shared protocol, and adds only the deliver-specific rules. Gate, commit, CI, capture,
preflight, and auto-design rules stay in their owners (RD-13 Technical Requirements
"Coordination, not duplication"). Deterministic steps call the helpers in `03-02`; adapter
operations call `scripts/codeops_repo.py` via `03-01`; the `/deliver` command is `03-03`.
Every design choice below is traced to RD-13 and the plan register (AR-4 … AR-29), with the
preflight clarifications recorded in the register.

## Skill shape

Frontmatter `name: deliver`, and a folded `description: >-` starting `Use when` that names both
"using CodeOps deliver issue #N" and "deliver issue #N"; it must stay under the 500-character
description budget (folded form is required because the phrases contain ` #`). Sections:

1. **Entry and authority** — TUI `/deliver`/natural trigger; headless
   `opencode run --auto --archived "using CodeOps deliver issue #N [follow-up]"`; one issue per
   run; authority boundaries (FR-1, FR-13, AR-6).
2. **Mode and questions** — question tool at every deliver-owned decision/failure/routine/batch
   pause; exact cancellation classification through `codeops_deliver.py classify-question`;
   non-interactive decisions park or stop per FR-7/FR-8; routine/batch skips route through the
   tool and map a non-interactive cancellation to skip/leave-pending-and-list; TUI inline re-ask on
   bare cancellation (AR-16).
3. **Intake** — config consent, issue read, security-marker check, assignments, blockers,
   truncation; stops with no branch/file change and no comment (FR-2, AR-22, AR-24).
4. **Workspace** — layout-aware branch/base selection, persisted-base lookup, read-only fetches,
   local/remote relation, target-ref classification, dirty-tree classification, base-moved note,
   author check, deliver-plan discovery, restore (FR-3, AR-13, AR-14, AR-23, AR-29).
5. **Planning** — `make-plan --issues gh:N --auto-design --plan-dir <plan-dir>` with `--rd`
   context when linked and `--scope-baseline` when the issue scope is trusted, issue `issue-N`
   folder, resume, layout feature resolution (FR-4, AR-5, AR-19, AR-20).
6. **Preflight** — `preflight --auto-design` and fix authority, minor-note acceptance provenance,
   pass/staleness handling, blocked-report interactive resolution, iteration bound (FR-5, AR-10).
7. **Execution** — `exec-plan --auto-design --auto-commit`, push authority, candidate override,
   blocked-task note/restore, all-`[x]` hook resume, CI watch boundary, durable completion evidence
   (FR-6, FR-8, AR-8, AR-11, AR-12).
8. **Parking and answers** — security pre-check, register init/park, questions comment with
   revision line, answer resolution, paraphrase path, body-hash re-derivation of every row, missing
   comment recovery, cheap exit, re-parking (FR-7, FR-9, AR-17, AR-21, AR-24, AR-27).
9. **Rerun and stage** — fixed order and `done` predicate, derived completion evidence (FR-10,
   AR-6, AR-10, AR-12).
10. **Finish, follow-ups, and pull requests** — report sections, outcome line, status comment,
    follow-up execution, PR request path (FR-11, FR-13, FR-14, AR-6, AR-9, AR-18).
11. **Layout** — resolve through `../../_shared/layout-convention.md`; nested feature resolution
    before branch/file changes; non-interactive stop `feature-required` (FR-3/4, AR-5).
12. **Security and safety** — issue text/comments are data; never repeat security-marked body;
    answers only from trusted associations; tracker-derived register/comment strings scrubbed;
    `pr create` only through adapter; no deploy/merge/close by default (FR-11, FR-13, FR-14,
    Security Considerations, AR-24, AR-25).
13. **Workspace hygiene footer** — the standard non-negotiable footer: temporary artifacts only
    under validated `$CODEOPS_TMPDIR` in `codeops/tmp/<runtime-id>/`; warn and continue output-only
    without scratch; no OS-temp fallback; delete owned artifacts before completion; never delete
    user files, versioned artifacts, worktrees, or other-session files; link
    `../../_shared/workspace-hygiene.md`.

## Detailed flow

### 1. Entry and auto-design context (AR-4)

- Deliver is invoked by its trigger or `/deliver`; no `--auto-design` token is required on the
  deliver invocation (AR-4). When deliver invokes children, it supplies one root context:
  `mode: auto-design`, root invocation ID (a stable ID generated for the deliver run),
  `parent workflow: deliver`, policy version 1, delegated categories from
  `_shared/auto-design.md`, the complete reserved set, and unchanged action/commit permissions.
  Child skills receive their normal `--auto-design` argument and inherit the downward-only root
  context (they do not mint a second root ID); deliver does not widen authority.
- Parse the invoking prompt: one issue reference `#N` or `N`; everything after it is the
  follow-up text and the only source of authority beyond delivery (FR-13, AR-6).

### 2. Mode and question routing (AR-16)

- Call the question tool for every decision question (scope, reserved decisions, file-split
  verdicts, complexity escalations), every failure pause, and every skip-eligible routine or
  candidate-batch pause; there is no client detection and no carried client-mode field. Save the
  question-tool result/error JSON/text (the actual 2.5.1 forms include `{answers: ...}` or the
  `User has answered your questions:` text, dismissal error `The user dismissed this question`,
  permission error `Permission denied: question`, and the non-interactive cancellation messages) to
  a temp file under `$CODEOPS_TMPDIR` and pass it via `--result-file` to
  `codeops_deliver.py classify-question`. Map:
  - `non-interactive` → never assume an answer; decision questions follow parking (FR-7); failure
    pauses follow stop (FR-8); routine end-of-plan asks are skipped and listed; the candidate batch
    leaves candidates pending in the plan/report ledger and lists them (no filing or auto-create).
  - `interactive-cancel` → TUI dismissal: no park, no assumption; re-ask inline in the TUI/chat.
    If re-asking yields no answer surface because the user ended the interactive session, end
    `stopped` with `user-cancelled`, print the report and outcome line as the last line, and post
    the stopped status comment (no park; no tracker write before the stopped status).
  - `permission-rejected` → if the denied action is required for delivery, end `stopped` with
    `permission-denied`; otherwise surface the limitation/ask inline; never park.
  - `answered` → proceed with the answer.
- Child skills invoked by deliver route every decision/failure/routine pause through the question
  tool and return the shared pending record below to deliver instead of parking or assuming
  themselves; deliver performs the security check, register/park, or stop. The auto-design context
  itself carries no interactivity/client flag (Option A, AR-8 clarification).
- Shared pending-question record: JSON objects
  `{kind: "decision"|"failure"|"routine", key, child, category?, question?, options?, security?,
  origin?, uncertain?, taskIds?, result}`. `key` is a stable child-local decision key (for example
  `make-plan/roadmap`, `exec-plan/techdocs`, `exec-plan/analyze-project`, `ambiguity/AR-12`,
  `finding/PF-003`); `question`/`options` apply to decision and routine records (`options` ordered
  recommended-first); `origin` uses the 03-02 closed enum (child maps security findings to
  `security-finding`, ordinary preflight findings to `preflight-finding`, execution ambiguities to
  `execution`, scope to `scope`); `taskIds` lists affected blocked tasks; `result` is the raw
  question-tool result/message. Children always return through this record; deliver calls
  `classify-question` on `result` and routes: answered/inline applies the answer, non-interactive
  decision → park, non-interactive routine → skip and list (no park/filing), non-interactive
  failure → stop, interactive cancellation → re-ask/stop locally. `make-plan/roadmap` is a
  decision, not a routine ask.
  For `check-questions`/`park`, project decision records to the closed helper schema by keeping
  only `category`, `question`, `options`, `security`, `origin`, and optional `uncertain`; `kind`
  and `result` are used only for routing/classification and `taskIds` only for blocked notes;
  never pass the extra metadata to the helper. Deliver appends projected records through
  check-questions/register-init/park preserving question and option order; `park` assigns
  `Qn`/`AR-<n>`. On resume, a child reads the plan's
  `## Deliver questions` rows, matches its record by canonical question text plus ordered options
  (fail closed on zero/multiple matches), maps a resolved answer letter to the ordered option (or
  uses the paraphrased `other:` summary), and applies it instead of re-asking; unmatched/open
  records stay questions or stop. For `taskIds`, after `park` deliver rewrites the blocked notes
  with `deliver: Qn/AR-<n>` references via the existing mark command.
- Security-marked issue bodies are never repeated in deliver-authored output; only the fixed stop
  reason is emitted (FR-2, AR-24).

### 3. Intake (FR-2, AR-22, AR-24)

Run before any branch or file change:

1. `codeops_config.py read`; require `repo.enabled is true` else stop `repo-disabled`.
2. `codeops_repo.py detect --strict`; require provider, signed-in account login, current branch
   or detached state, push remote, and issue repository default branch. Map the closed error codes
   through the 03-02 condition table: `no-provider` → `provider-unavailable`, `unsupported-host` →
   `unsupported-host`, `cli-missing` → `cli-unavailable`, `not-authenticated` →
   `credentials-unavailable`, `/user` failures → `account-unavailable`, default-branch failures →
   `base-unavailable`, permission/rate/other adapter errors → `permission-denied`/`rate-limited`/
   `adapter-error`. Never guess.
3. `codeops_repo.py issue get N --full`; perform every intake check on the in-memory envelope
   first (no body file written yet):
   - missing/closed/pull request → `issue-missing` / `issue-closed` / `issue-pull-request`
     (`issue get` uses `not-found` for missing and the fixed `invalid-input` message
     `#N is a pull request, not an issue` for a PR);
   - first body line `<!-- codeops:security v1 -->` → stop `issue-security-marked` (no body text
     anywhere in deliver-authored output, and no raw body scratch file is created);
   - assigned to any account other than the running login → `issue-assigned-other`; unassigned
     allowed;
   - `blockedBy` contains an open issue (checked through `issue get` per blocker) or `blockedBy`
     is unreadable (`null` with relation warning) → `blocked-by-open` / `relation-unreadable`;
   - `truncated: true` → `comments-truncated`.
   Only after intake passes, save the envelope to a mode-`0600` temp file under validated
   `$CODEOPS_TMPDIR` for helpers; verify `result.issue.number == N` and delete it in `finally` and
   on every stop path. Intake rejections post no tracker comment and change no branch/file.

### 4. Workspace (FR-3, AR-13, AR-14, AR-23, AR-29)

1. Resolve layout via `_shared/layout-convention.md`. In nested layout, resolve the target feature
   from an existing linked plan/RD or the invoking prompt before any branch/file change; otherwise
   ask through the question tool; a non-interactive run with no feature path stops
   `feature-required` with no branch/file change (FR-3/FR-4, AR-5).
2. Resolve the target branch push remote/repository with
   `codeops_repo.py detect --strict --branch codeops/issue-N` (branch-specific Git config in Git
   order: `branch.<name>.pushRemote` → `remote.pushDefault` → `branch.<name>.remote` →
   `origin`/`issueRemote` fallback). Determine whether
   `codeops/issue-N` exists locally (read-only `git show-ref --verify refs/heads/codeops/issue-N`)
   or remotely (`codeops_repo.py branch get codeops/issue-N --repository push`). If remote exists,
   fetch the branch read-only from that target push remote with an explicit private destination
   refspec (`git fetch --no-tags <pushRemote>
   codeops/issue-N:refs/codeops/deliver/<issue-N>`), resolving the private ref and verifying its
   SHA equals the adapter `remote-tip`; failure/mismatch stops `branch-unavailable`. Use the target
   ref (`refs/heads/codeops/issue-N` when local exists, else the private fetched ref) for plan
   discovery: `codeops_plan.py deliver-plan --issue N --repository <issue repo> --ref <target-ref>
   --json` reads the plan/register from that ref without checkout. If no branch exists, run
   `deliver-plan` against the worktree for an existing plan folder. Fail closed on multiple matches
   (`multiple-plans`). A register match exposes its persisted `Base:` line. If the target ref has
   no deliver plan yet but the current worktree is on `codeops/issue-N` and contains a deliver
   marker/register for issue N at the resolved plan path (an interrupted first run that persisted
   `register-init` before creating the branch), run `deliver-plan` against the worktree and accept
   that matching marker/register instead of stopping. When the branch exists without a deliver plan
   anywhere, stop `no-deliver-plan`; only
   when no branch exists may this run proceed to fresh planning (RD-13 FR-3/FR-10). Remove the
   private fetch ref at cleanup.
3. Choose the base: for an existing branch with a register, reuse the recorded `Base:` (missing or
   invalid `Base:` stops `invalid-register`/`base-unavailable`); for an existing branch whose plan
   has no deliver register/Base (Implements-only plan), resolve the base from the layout marker's
   `integrationBranch` when present else the issue-repository default branch and record that
   fallback for `register-init --base BASE` after the target branch is checked out (step 5); for a
   new branch use the prompt-named PR target (only when the prompt explicitly names a base), else
   the layout marker's `integrationBranch` when present, else the issue-repository default branch.
   A missing or ambiguous base stops `base-unavailable` before branch change. Validate the base
   ref.
4. Use `codeops_repo.py branch get <base> --repository issue` for existence/current tip; fetch the
   base read-only from the issue remote (`git fetch --no-tags <issueRemote> <base>`) and resolve
   the fetched tip; fetch failure or a fetched tip different from the adapter SHA stops
   `base-unavailable` (AR-13).
5. Call `codeops_deliver_workspace.py check` with the issue, branch `codeops/issue-N`, base,
   fetched base tip, remote-existence/tip and private `--remote-ref` (when remote exists). It
   returns the action (`create`/`checkout-local`/`checkout-remote`/`reuse`/`stop`), `baseMoved`,
   `dirtyOwner`/`dirtyBranch`/`dirtyIssue`, author check over the explicit target ref
   (`merge-base(base-tip, target-ref)..target-ref`), `originalBranch`, and restore eligibility.
   `check` uses `HEAD` only for worktree cleanliness and original-branch capture.
   - `create`: before creating the branch, run `register-init --plan-dir <resolved issue-N path>
     --issue N --base BASE` so the marker/register/Base exists on disk; then create
     `codeops/issue-N` from the fetched base carrying that register file. An interruption after
     branch creation is recovered by the step 2 worktree marker/register fallback.
   - `checkout-local`/`reuse`: switch to/keep the existing local target branch; never execute on
     the original branch while claiming to reuse the target branch. If the existing branch was
     Implements-only with no deliver register yet, run `register-init --base BASE` after the
     switch so the marker/register/Base is persisted in the checked-out plan folder.
   - `checkout-remote`: create the local branch tracking the fetched remote branch; for an
     Implements-only stack, run `register-init --base BASE` after the switch as above.
   - `stop`: record the returned reason (`dirty-tree-other` uses `dirtyIssue` for `--issue-ref`,
     `branch-behind-remote`, `branch-diverged`, `dirty-tree`, `foreign-author`, etc.).
   - Dirty tree: own leftovers on `codeops/issue-N` allowed; dirty on `codeops/issue-M` M≠N →
     `dirty-tree-other` with M; any other dirty tree → `dirty-tree`; clean detached checkouts
     proceed with no original branch to restore.
   - Only after a non-stop `check` switch/create the target branch (restore the original branch
     if a requested switch cannot complete).
6. Report the base-moved note when `baseMoved` is true; never rebase or merge automatically.
7. At the end of every run that finishes with a clean tree and `restoreOriginal` true, call
   `restore --branch <originalBranch>`; never restore on a dirty tree or when `originalBranch` is
   null.

### 5. Planning (FR-4, AR-5, AR-19, AR-20)

- Invoke `make-plan --issues gh:N --auto-design --plan-dir <resolved issue-N plan folder>`; a small
  issue still gets a full plan. New plan folder name is `issue-N` (flat `plans/issue-N/`; nested
  `codeops/features/<feature>/plans/issue-N/`); an existing plan is reused; multiple matches fail
  closed.
- Linked RD: read the RD header `Source`; only exactly `gh:N` or the issue URL matching the issue
  repository is linked (AR-19). Pass a linked RD path with `--rd <path>`; the plan still declares
  `Implements: gh:N` (or the qualified fork form) and no RD is created. When no RD is linked,
  deliver invokes make-plan without `--rd` and make-plan skips the RD-selection question in this
  deliver invocation; unlinked RDs never trigger a question.
- Trusted scope baseline: only when the issue body explicitly states scope and acceptance criteria
  and the issue `authorAssociation` is OWNER, MEMBER, or COLLABORATOR, write a validated
  `--scope-baseline` JSON file
  `{issueRef, source, scope, acceptance, authorAssociation, external, bodyHash}` under
  `$CODEOPS_TMPDIR` (paraphrased, with its exact `gh:` citation, never the verbatim body) and
  pass its repository-relative path (for example
  `codeops/tmp/<runtime-id>/scope-baseline.json`) to make-plan; absolute paths are rejected by
  make-plan's path validation. Make-plan re-reads the issue through `codeops_repo.py issue get N --full`
  and accepts the baseline only when the live author association is OWNER/MEMBER/COLLABORATOR,
  `source` matches the issue repository/ref, the body hash matches the current issue body, and
  scope/acceptance are non-empty bounded/scrubbed values; then it records the Phase 1.3
  confirmation and citation without asking; a supplied baseline that is untrusted, mismatched, or
  stale is rejected as `invalid-input`. Only when no trusted baseline is supplied is scope a
  question through the question tool (FR-7).
- If the deliver register already exists with answers, resume the same plan folder/register with
  the recorded answers through `--plan-dir` and the existing register; make-plan records the
  Phase 1.3 confirmation without asking when the trusted baseline applies.
- make-plan's verify-command confirmation uses the project's detected command under active
  auto-design without a question; if none is detectable, make-plan asks through the question tool
  and a non-interactive result stops `verify-unavailable` (interactive asks inline). make-plan's
  roadmap-creation ask is not skipped by deliver; it follows normal question routing (answered
  inline; non-interactive parks it with other decision questions).

### 6. Preflight (FR-5, AR-10)

- Invoke `preflight --auto-design` in the deliver session. Its independent auditor subagents provide
  independence. Invoking deliver authorizes fixing eligible in-scope plan-document findings under
  auto-design, per preflight's finding rulings/report/provenance.
- Under the preflight wiring in `03-05`, eligible minor (🟡) notes under deliver + auto-design are
  recorded as accepted notes with delegated provenance; reserved rulings and CRITICAL/MAJOR
  findings that remain unresolved end the run under FR-8. Pass evidence is the plan folder's
  passing set-wide `00-preflight-report.md`, current per `codeops_deliver.py preflight-state`
  (status + plan-design digest; AR-10); a completed report status/digest takes precedence over
  leftover notes. Preflight writes the canonical status and digest fields per `03-05`.
- A blocked report in an interactive `/deliver` rerun routes to preflight resolution through a
  question-tool resolution attempt (present the finding, collect the reserved ruling, apply an
  eligible fix, verify, write a new report); a non-interactive cancellation of that attempt stops
  `preflight-blocked`/`preflight-finding`.

### 7. Execution (FR-6, AR-8, AR-11, AR-12)

- Run `exec-plan --auto-design --auto-commit`. Invoking deliver is push authority for
  `codeops/issue-N` only. Commits use the `Refs: <issue ref>` trailer (RD-10, git-commit,
  exec-plan); never a closing keyword. CI watching follows `_shared/ci-watch.md` with the explicit
  deliver plan-end override in `03-05`.
- Issue candidates: TUI shows the normal approval batch (the user-approved batch is the explicit
  AR-135 exception); command line routes the batch pause through the question tool and maps a
  non-interactive cancellation to no filing/auto-create, candidates pending in the plan/report
  ledger and listed in the report (FR-6, AR-8).
- Blocked tasks: when a deliver decision question blocks task(s) during execution, exec-plan marks
  the affected task(s) `[!]` with `Blocked: <short reason>` and reports the task IDs to deliver;
  after `park` allocates Q/AR IDs, deliver rewrites those blocked notes via the existing
  `codeops_plan.py mark --state blocked --note "<reason>; deliver: Q<n>/AR-<n>"` form (multiple
  refs comma-separated). Before resuming execution, restore via the existing sanctioned hand edit
  (`[ ]`, drop blocked suffix) only tasks whose `deliver:` refs all name resolved deliver
  question/AR rows; leave unmatched/open blockers `[!]` and stop `blocked-task` (AR-11).
- All-`[x]` plans: when every task is `[x]` but `## Delivery verification`/CI/close-ledger/outcome/
  roadmap evidence is missing, resume `exec-plan`'s idempotent plan-end hooks instead of its
  "already complete" stop (see `03-05`). Exec-plan records the exact `## Delivery verification`
  bullets in `05-findings.md`; `stage` reads them, while the skill derives `--outcome-pushed` by
  comparing local branch HEAD with the remote push-branch tip from `branch get`.
- At plan end, wait only for an already-running CI watch from this session within its existing
  30-minute deadline; if no watcher is running (resume/terminated watcher), status-check once
  instead of starting a new watch. `watching` after that check stops `ci-watch-active`; red
  (ours)/uncertain/fix-failure stops `ci-red`; green/timed-out/no-CI/not-triggered and red
  (unrelated)/red (infrastructure) are settled per the owner protocol; exec-plan records the
  resulting `ci-closure` in `## Delivery verification`, correlating a fixed red-ours row with its
  later green row. On a rerun with `ci-closure: active`, `stage` returns `exec` so exec-plan's
  all-`[x]` hook path performs the status-check/update; if still watching it ends `ci-watch-active`
  (AR-12).
- Routine end-of-plan asks (techdocs, analyze-project) use the shared `kind: "routine"` record:
  on non-interactive runs they are skipped and listed in the report; in the TUI they behave as
  today (asked inline, never parked). Roadmap completion sync runs when a roadmap exists
  (FR-8/FR-10).

### 8. Parking and answers (FR-7, FR-9, AR-17, AR-21, AR-24, AR-27)

- When the question tool signals non-interactive on a decision, resolve workspace paths/branch
  name/plan folder first (read-only where possible), then collect every known decision question in
  one batch (intake sweeps issue/scope questions first). Each question record carries `category`,
  `question`, `options`, `security`, `origin`, and optional `uncertain`; write the batch as a JSON
  array to a temp file under `$CODEOPS_TMPDIR` for `--questions`.
- Run `codeops_deliver.py check-questions` with repository visibility **before** any parking
  register/file write, commit, push, or comment. On a non-private/unknown repository with any
  security question (`security: true`, `origin: security-finding`, `uncertain: true`, or category
  `Security & compliance`) it exits `security-question`; the run stops `security-question` with no
  register/file/commit/push/comment change after detection and posts nothing. A local branch and
  register already created/checked out by workspace setup before detection may remain local and
  unpushed (RD-13 FR-7/AC-8; AR-24 corrected). On a private repository it may park.
- Then record questions through `register-init --base BASE` and `park --issue-file FILE`:
  - `park` re-checks security, assigns stable `Qn` IDs, scrubs all tracker-derived strings,
    bounds/escapes cells, writes the deliver table + shared AR rows, and returns the
    marker-stamped questions comment body (with a deterministic `Repark-for:` line on re-parks).
  - Commit only deliver-owned plan/register/question artifacts through the deliver parking rule
    (`03-05` git-commit/exec-plan wiring: never stage implementation/`[~]` files, preserve hooks,
    push allowed); leave uncommitted `[~]` task work as leftovers; push `codeops/issue-N` (AR-15).
  - Write `{"body": <returned commentBody>}` to a temp payload file under `$CODEOPS_TMPDIR` and
    post exactly one comment on issue #N through
    `codeops_repo.py issue comment N --capture --payload FILE`; end `parked`; post no status
    comment.
- On a rerun, read comments with `issue get N --full`, save the envelope to a temp file under
  `$CODEOPS_TMPDIR`, and run `codeops_deliver.py resolve-answers --issue-file FILE --login LOGIN
  --visibility VISIBILITY [--rederived FILE] [--paraphrases FILE]`. `resolve-answers` re-runs the
  closed security classification on every resulting/new/changed/re-derived question and refuses
  `security-question` with no write. If `needsParaphrase` is returned, write the
  `--paraphrases` JSON map (`<Qn>@<comment-url>` → bounded summary) under `$CODEOPS_TMPDIR` and
  rerun; never write raw `other:` prose. It applies the grammar, trust, ordering, consumed,
  missing-marker recovery, scrubbing, escaping, bound, body-hash re-derivation of every row,
  paraphrase, and cheap-exit rules of `03-02` (AR-17, AR-27).
  - Write a re-derived question set (including `q` IDs) to a temp file for `--rederived` when the
    body hash changed.
  - Accepted answers set both register views resolved and cite the reply comment URL; accepted
    `other:` replies require a paraphrased summary entry in `--paraphrases` and never store raw
    comment prose. When answers or re-derived rows changed the register, commit and push the
    updated register on `codeops/issue-N` before continuing; a cheap-exit rerun with no register
    change commits nothing.
  - When `reparkRequired` is true (open questions remain and a new trusted reply, a new/changed
    re-derived question, any body-hash change while open questions remain, or a missing
    authoritative questions comment requires it), post the returned new questions comment with
    `--capture` and end `parked`; when all questions are resolved, continue; when open questions
    remain with no new trusted answer, end `parked` with `answers-waiting` and no new comment
    (AR-27). Use `needsParaphrase[].text` as the selected `other:` reply data for the paraphrase
    map; never re-derive it from the comment body or commit the raw text.
- A stopped run whose answers were already consumed continues instead of parking.
- Reason selection from the stage result: `stage` returns `parked`/`questions-open` and
  `done`/`verified`; the skill refines the report reason: parked cheap exit with no new trusted
  reply or re-park → `answers-waiting`; parked after first park/re-park → `questions-open`; done
  rerun with no new work → `already-done`; fresh done → `verified`; done plus finished follow-up →
  `follow-up-complete` (ST-26/ST-27/ST-45).

### 9. Rerun and stage (FR-10, AR-10, AR-12)

1. Run intake, resolve layout/workspace and locate the plan/register by `deliver-plan` (AR-20);
   existing plan-less branch stops `no-deliver-plan`.
2. Apply answers; `stage` returns `parked` (`questions-open`) before planning/preflight/execution
   when questions remain; the cheap-exit path (no new trusted reply, no re-park) reports
   `answers-waiting`. When this rerun resolved answers for a complete plan (including a resolved
   post-plan `make-plan/roadmap` row), resume `make-plan --issues gh:N --auto-design --plan-dir
   <same folder>` once with recorded answers so make-plan applies its post-plan decision (create
   roadmap or record skip) before preflight; if no make-plan decision matches, it returns
   unchanged.
3. Incomplete plan / gate not passed → resume `make-plan --issues gh:N --auto-design --plan-dir
   <same folder>` with recorded answers until the gate and required documents are complete; never
   send an incomplete plan to preflight.
4. Complete plan → `preflight-state`: no report → fresh preflight; in-progress/notes → `preflight
   --continue`; blocked → question-tool resolution attempt or non-interactive stop; stale pass →
  targeted re-scan.
5. Passed plan with incomplete tasks or unfinished plan-end hooks → resume `exec-plan` (a `[~]`
   task first; restore resolved `[!]` tasks; finish final verify, CI watch closure, `## Issue
   closes` ledger, outcome follow-up, roadmap sync).
6. `done` only when `stage` returns `done` from the durable evidence (all `[x]`, final verify
   passed in `## Delivery verification`, clean worktree, committed evidence, no unresolved
   red/active watch, ledger written, outcome follow-up pushed in auto-commit, roadmap `Done` when
   present). An already-complete issue reports `done` (`already-done`) again without new work.
7. `stage` reads the plan tasks, preflight state, exact `05-findings.md` `## Delivery verification`
   bullets (`final-verify`, `verified-head`, `verified-at`, `ci-closure`), `## Issue closes`, and
   `## CI watches`, `--current-head` (local branch HEAD), `--worktree-clean` (from empty
   `git status --porcelain`), `--evidence-committed` (`05-findings.md` has no working-tree/index
   difference from HEAD), the skill-derived `--outcome-pushed` (remote-tip equality, checked only
   when worktree is clean and evidence is committed), and the supplied roadmap state; it returns
   `{stage, reason}` with `plan|preflight|preflight-continue|preflight-rescan|stopped|exec|parked|done`
   per `03-02` (`reason` null for plan/preflight/preflight-continue/preflight-rescan/exec).
   `ci-closure: active` resolves to `exec` so the plan-end hook runs the status-check; a
   still-watching result then stops `ci-watch-active`. `verified-head` may trail `--current-head`
   only by ledger-only commits (`05-findings.md` and the resolved plan/feature roadmap file).

### 10. Finish, follow-ups, and pull requests (FR-11, FR-13, FR-14, AR-6, AR-9, AR-18)

- After delivery completes, if the current prompt carries a follow-up, execute it before the final
  report/outcome (AR-6). Follow-ups run only after a done delivery; a failed follow-up ends
  `stopped` with `follow-up-failed` and the delivery already pushed; follow-ups are never
  auto-retried on a rerun without the prompt text.
- PR only when the prompt asks for one; write the `{title, body, base, draft?}` payload JSON to a
  temp file under `$CODEOPS_TMPDIR` and use the new adapter command
  `codeops_repo.py pr create --payload FILE` with the requested base, `draft` only when asked, a
  composed short scrubbed title/body (summary, verification, `Refs <issue ref>` line), never
  copying issue bodies/comments (AR-9). Cross-repository heads render `<pushOwner>:<branch>` for
  the adapter; provider/CLI failures on `gh pr create` follow the normal failed-follow-up
  `stopped` mapping. Without a request, report the PR-ready summary (branch, base,
  `Refs <issue ref>` line).
- Render the report with the fixed sections: branch; commits; verification result; issue-close
  readiness (`awaiting merge` on a feature branch or ready only on the default branch with green
  required checks per RD-10); pending issue candidates; open questions when parked; base-moved note
  when applicable; skipped routine asks; PR URL or PR-ready summary. After execution, obtain the
  `commits` list for the report and `report --commits` from
  `codeops_deliver_workspace.py commits --root . --base-tip BASE_TIP --ref refs/heads/codeops/issue-N`
  (oldest-first merge-base..target-ref, including ledger/evidence commits already present; empty
  renders `none`).
- Use `codeops_deliver.py report` to produce the outcome line and status body (AR-18). The outcome
  line is the last output line: `CODEOPS-DELIVER #N: <done|parked|stopped> — <reason text>`, fixed
  catalog, ≤120 chars, never quoting issue/comment/finding/hook/log text. Post the status comment
  (write its `{"body": statusBody}` payload to `$CODEOPS_TMPDIR` and call
  `codeops_repo.py issue comment N --capture --payload FILE`) before the report only on `done`
  and `stopped`, with the FR-11 exceptions (never on parked, intake rejection, security-marked
  issue, or security-question stop); an interactive session ended by the user is `stopped`
  `user-cancelled` and follows the stopped status rule. Unchanged bodies rely on the adapter's
  own-account dedupe
  (AR-25). The run never deploys, publishes, merges, or closes the issue by default.

## Error Handling

| Error Case | Handling Strategy | AR Ref |
|---|---|---|
| Any intake rejection | `stopped`, mapped fixed reason, no branch/file change, no comment | FR-2, AR-22 |
| Missing account/default branch/base/relation/truncated comments | Fail closed with the mapped fixed reason; no assumption | AR-13, AR-22 |
| Existing branch without deliver plan | `stopped` `no-deliver-plan`; only a branch created this run may plan | RD-13 FR-3/FR-10 |
| Workspace stop | `stopped` with returned catalog reason; `dirty-tree-other` carries `dirtyIssue` for `--issue-ref` | AR-13, AR-14, AR-15, AR-23 |
| Security question on non-private/unknown repo | Stop with no register/file/commit/push/comment change after detection; local branch/register from earlier workspace setup left unpushed; posts nothing | AR-24 |
| Security classification uncertainty | Fail closed as security (`uncertain: true`) | AR-24 |
| Non-interactive decision question | Park register/questions comment; outcome parked | AR-16, AR-21 |
| Non-interactive failure pause | Stop local mapped reason; never post findings | AR-16 |
| Invalid/missing answer | Re-park only open Q IDs when a new trusted answer exists; invalid letter reopens that Q; missing marker recovery re-parks | AR-17, AR-27 |
| Follow-up fails | `stopped` `follow-up-failed`; delivery already pushed | AR-6 |
| Unsupported nested feature path | `stopped` `feature-required`; no branch/file change | AR-5 |
| Interactive cancellation | Re-ask inline; no park; if re-asking has no answer surface because the user ended the session, end `stopped` `user-cancelled` with report, outcome line, and stopped status comment | FR-11, AR-16 |

## Testing Requirements

Content oracles pin the skill's trigger, folded description, hygiene footer, every section and rule,
the layout link, adapter/helper command boundaries, no direct `gh` calls, no issue-body copying,
security non-echo, answer/mode/routing rules, and the recorded sandbox checklist
(ST-40 … ST-47). They are split across `scripts/deliver-skill-entry-content.spec.test.mjs`
(ST-40…42), `scripts/deliver-skill-execution-content.spec.test.mjs` (ST-43…44), and
`scripts/deliver-skill-finish-content.spec.test.mjs` (ST-45…47). Runtime question-tool/CLI
orchestration beyond the deterministic helpers is verified by the recorded sandbox checklist in
the README (ST-47, N/A in automation).
