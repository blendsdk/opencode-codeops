# RD-13: deliver — Take a Tracker Issue Through CodeOps

> **Document**: RD-13-deliver.md
> **Status**: Review
> **Created**: 2026-12-21
> **Project**: opencode-codeops
> **Depends On**: RD-07, RD-08, RD-09, RD-10, RD-11
> **Source**: issue #11
> **CodeOps Artifact Schema**: 1

---

## Feature Overview

Delivering a tracker issue today means chaining `make-plan --issues`, `preflight`, `exec-plan`, and
`git-commit` by hand and deciding every gate and commit mode along the way. The `deliver` skill
does that chain for one issue: it reads the issue, plans it, preflights the plan, executes it, and
leaves a verified, pushed feature branch. It only coordinates the existing skills; their rules stay
where they are.

It runs in two places. In the TUI (`/deliver #N` or "using CodeOps deliver issue #N") questions are
asked inline as usual. On the command line (`opencode run --auto "using CodeOps deliver issue #N"`,
typically inside the user's own shell loop over several issues) nobody can answer, so the run
**parks** its questions as one comment on the issue, pushes the work so far, and stops. Running the
same command again reads the trusted answers, records them in the plan, and continues where it
stopped. Every run ends with one greppable outcome line so a script knows whether the issue is
done, parked, or stopped.

---

## Functional Requirements

### Must Have

- [ ] **FR-1 — Entry points.** One skill, `skills/deliver/SKILL.md`, triggered by "using CodeOps
      deliver issue #N" and "deliver issue #N". In the TUI the plugin command `/deliver` submits
      the same text (FR-12). On the command line the entry is
      `opencode run --auto "using CodeOps deliver issue #N [follow-up]"`; slash commands do not run
      under `opencode run`. One issue per run. (AR #132, AR #158) — *S*
- [ ] **FR-2 — Intake.** The run validates `repo.enabled` with `codeops_config.py read` and reads the
      issue with `codeops_repo.py issue get N --full`; the running account identity and the issue
      repository's default branch come from the adapter read extensions (Technical Requirements).
      It stops before any branch or file change, with outcome `stopped` and the matching reason,
      when: `repo.enabled` is not true ("run setup-repo first"); the issue is missing, closed, or a
      pull request; its first body line is `<!-- codeops:security v1 -->` (the body is never
      repeated in deliver-authored output); it is assigned to an account other than the running
      account (any assignee differing from the running account stops; unassigned is allowed); the
      running account cannot be determined; a `blockedBy` issue is open (checked with `issue get`
      per blocker) or the relation cannot be read; or the comment read is truncated (`truncated:
      true`). Intake rejections post no tracker comment. (AR #141, AR #149, AR #153, AR #154,
      AR #157) — *M*
- [ ] **FR-3 — Workspace.** The work happens on branch `codeops/issue-N` in the current checkout.
      A new branch starts from the PR target branch named in the prompt, else the marker's
      `integrationBranch`, else the issue repository's default branch; a missing or ambiguous base
      stops before any branch change. An existing local branch is reused; a remote-only branch is
      checked out tracking the remote; local and remote both existing and diverging stops with reason
      "branch diverged from remote". The run never rebases or merges automatically; when the base
      branch's current tip (read through the adapter branch read) is not an ancestor of the branch's
      merge-base with HEAD, the report says the base has moved. It stops when the checkout has
      uncommitted changes that are not this issue's own leftovers (reason "dirty tree from #M;
      rerun #M first" when on `codeops/issue-M` for M ≠ N; otherwise "dirty tree; commit or stash
      first"); while on `codeops/issue-N`, uncommitted changes are this issue's own leftovers and
      may be resumed. It also stops when `codeops/issue-N` has no deliver plan for #N (a live plan
      whose `00-index.md` `Implements` includes `gh:N`, or whose deliver register marker names #N;
      multiple matches fail closed) or carries commits by another author (commits in
      `git merge-base(<base>, HEAD)..HEAD` compared with the checkout's configured git author
      identity; base history is ignored and a missing identity fails closed). The original branch
      is restored at the end of every run that finishes with a clean tree. Parallel runs are out of
      scope. (AR #134, AR #148, AR #153, AR #156) — *M*
- [ ] **FR-4 — Planning.** Every issue goes through `make-plan --issues gh:N --auto-design` under
      the layout rule (Technical Requirements); a small issue gets a small full plan. A new plan
      folder is named `issue-N` (`plans/issue-N/` or `<feature>/plans/issue-N/`); an existing plan
      whose `Implements` includes `gh:N` is reused; multiple matching plans fail closed. An RD is
      treated as linked only when its header `Source` names `gh:N` (canonical) or the issue URL; a
      linked RD is passed as source context through make-plan's RD input without a question, the
      plan still declares `Implements: gh:N`, and deliver never creates an RD. The issue's scope
      and acceptance criteria count as the confirmed Phase 1.3 baseline only when both are explicit
      statements in the issue body (paraphrased, never copied verbatim) and the issue author's
      `authorAssociation` is OWNER, MEMBER, or COLLABORATOR; deliver passes that paraphrase and its
      `gh:` citation to make-plan as the confirmed scope baseline, and make-plan records the
      Phase 1.3 confirmation without asking. Otherwise scope is a question under FR-7. Decision
      closure, auto-design delegation, and the Zero-Ambiguity Gate follow
      `_shared/auto-design.md` and `skills/make-plan/zero-ambiguity-gate.md`; reserved decisions
      are questions under FR-7. (AR #142, AR #144) — *M*
- [ ] **FR-5 — Preflight.** The plan is preflighted with `preflight --auto-design` in the deliver
      session; its independent auditor subagents provide the independence per the preflight skill.
      Invoking deliver authorizes fixing eligible in-scope plan-document findings under
      auto-design; finding rulings, records, and provenance follow the preflight skill and its
      report format. Minor (🟡) notes are accepted under auto-design and recorded per AR #152.
      A finding that needs a reserved user ruling (or remains unresolved after an eligible fix),
      or reaching preflight's iteration bound (no automatic iteration 4), ends the run under FR-8.
      Pass evidence is the plan folder's passing set-wide `00-preflight-report.md`, current per
      preflight's recorded artifact/staleness check. (AR #143, AR #152) — *S*
- [ ] **FR-6 — Execution.** The plan runs with `exec-plan --auto-design --auto-commit`. Invoking
      deliver is the push authority for `codeops/issue-N` only. Commits reference the issue with
      the `Refs: <issue ref>` commit trailer defined by the git-commit, exec-plan, and RD-10
      contracts, never a closing keyword. CI watching follows `_shared/ci-watch.md`. Issue
      candidates from preflight or execution follow `_shared/issue-capture.md`, with this explicit
      override of FR-7: in the TUI the approval batch is shown as usual (the user-approved batch is
      an explicit exception to AR-135's no-writes-to-other-issues rule); on the command line no
      batch question is asked, nothing is filed or auto-created, and candidates stay pending in the
      plan/report ledger and are listed in the report. (AR #137, AR #141) — *S*
- [ ] **FR-7 — Decision questions and parking.** Every decision question is asked with the question
      tool: scope, reserved decisions, file-split verdicts, and complexity escalations. When the
      tool returns a non-interactive cancellation (Mode signal, Technical Requirements), the run
      never assumes an answer and parks as follows:
      1. Resolve the workspace branch and plan folder first (FR-3/FR-4); a nested-layout feature
         that cannot be resolved without a question stops in non-interactive mode with the feature
         reason and no branch or file change. Collect every decision question known at this point
         into one batch (intake sweeps the issue for scope questions first).
      2. Record the questions in the deliver-owned `## Deliver questions` section of the plan's
         `00-ambiguity-register.md` (Technical Requirements) and as open rows in its shared
         Ambiguity Register, using stable plan question IDs `Q1` … `Qn`; commit, and push the
         branch.
      3. Post one comment on issue #N: first line
         `<!-- codeops:deliver-questions v1 body=<16 hex of SHA-256 of the issue body> -->`, then
         each open question with its stable `Qn` ID, lettered options `A`, `B`, … (recommended
         first), and the reply format `Qn: <letter>` or `Qn: other: <text>`.
      4. End with outcome `parked`; no status comment is posted.

      A question that touches security policy, credentials, or a security finding is never parked
      on a public, internal, or unknown-visibility repository; the run ends `stopped` with a
      local-only reason and posts nothing. On a private repository it may be parked. Security-marked
      issues are rejected at intake and never receive questions. (AR #139, AR #143, AR #150) — *L*
- [ ] **FR-8 — Failures stop.** On a non-interactive run, every failure pause that is not a
      parkable decision ends the run with outcome `stopped` and a local reason; finding, issue, CI,
      and hook text is never posted. This includes: a preflight finding needing a reserved ruling
      or unresolved after an eligible fix; preflight's iteration bound; every pause condition in
      `_shared/ci-watch.md` (including red after the one automatic fix, a fix that fails or would
      leave the phase's scope, and uncertain attribution); a merge conflict; a failing hook;
      missing credentials or an unavailable account identity; a denied permission needed for
      delivery; and a failed follow-up (FR-13). Routine end-of-plan asks from exec-plan (techdocs,
      analyze-project) are skipped and listed in the report; roadmap completion sync is not a
      routine ask. In the TUI these pauses behave as they do today (asked inline, never parked).
      A stopped run is resolved interactively with `/deliver #N` in the TUI. (AR #143) — *M*
- [ ] **FR-9 — Answers.** On a rerun of a parked or stopped issue, the run reads comments
      (`--full`) using the authoritative questions comment: the newest comment with the
      `codeops:deliver-questions v1` marker authored by the running account (from the adapter
      login; unavailable login stops). The questions themselves are read from the deliver register
      section on the branch, never from comment text.
      - An answer counts only when its comment is newer than that questions comment, its
        `authorAssociation` is OWNER, MEMBER, or COLLABORATOR, and its line matches the technical
        answer grammar. The adapter's `external` field and AR-116 stay unchanged. An answer already
        cited by a resolved register row is consumed and ignored.
      - Per open question, the newest valid `Qn:` line across eligible comments wins (`Q`, `n`,
        `other`, and the letter are case-insensitive; one answer per line; code fences and
        blockquotes are ignored; ties break by comment `createdAt`, then numeric comment id).
      - Accepted answers are written to the deliver register section and the shared Ambiguity
        Register as resolved rows citing the comment URL; `other:` text is scrubbed, paraphrased
        where needed, escaped for the table, and bounded before writing; the register is committed
        and pushed on `codeops/issue-N`.
      - When the issue body hash differs from the marker's `body=` value, re-derive every question
        from the new body before use; an answer is accepted only when the question premise and
        option set are unchanged, otherwise that question reopens.
      - Missing or invalid answers are re-parked in a new questions comment (FR-7) listing only the
        open question IDs (never renumbered) with the current body hash.
      - With an open parked question and no new trusted answer, the run ends `parked` after intake
        and plan-register discovery, before any planning, preflight, or execution step. A stopped
        run whose answers were already consumed is not parked by this rule. (AR #136, AR #145,
        AR #154, AR #156) — *L*
- [ ] **FR-10 — Rerun and stage.** A rerun derives its stage in this order:
      1. Run intake (FR-2), resolve the workspace branch (FR-3), and locate the plan/register by
         `Implements: gh:N` or the deliver register marker `<!-- codeops:deliver-plan v1 issue=N -->`
         (fail closed when none or multiple match).
      2. If the deliver register has open questions with no new valid trusted answer since the
         last consumption, apply FR-9 and end `parked` before planning, preflight, or execution.
      3. A plan folder/register whose Phase 1C gate has not passed or whose required plan documents
         are incomplete resumes `make-plan --issues gh:N --auto-design` on the same folder with the
         recorded answers until the gate and documents are complete; it is not sent to preflight.
      4. A complete plan without a current passing set-wide preflight report runs preflight:
         no report → fresh preflight; in-progress report or `_preflight-notes.md` present →
         `preflight --continue`; completed blocked report → FR-8 stop; stale passing report →
         preflight's targeted re-scan.
      5. A passed plan with any incomplete task (`[ ]`, `[~]`, `[!]`) or unfinished exec-plan
         plan-end hook resumes `exec-plan`, which resumes a `[~]` task first and completes the
         final verify, CI watch closure, `## Issue closes` ledger, outcome follow-up, and roadmap
         sync.
      6. `done` only when all tasks are `[x]`, the final verify passed, CI has no unresolved red or
         active watch (timed-out/no-CI/not-triggered rows recorded per RD-11), the `## Issue closes`
         ledger is written, the ledger/outcome follow-up is pushed in auto-commit, and the roadmap
         row is `Done` when a roadmap exists. An already-complete issue is reported `done` again
         without new work. (AR #140, AR #156, AR #159) — *M*
- [ ] **FR-11 — Finish.** Every run prints a report, then the outcome line as its last line:
      - Report sections/labels: branch; commits; verification result; issue-close readiness
        (`awaiting merge` on a feature branch or ready only on the default branch with green
        required checks per RD-10); pending issue candidates; open questions when parked; the
        base-moved note when it applies; skipped routine asks; and the PR URL or a PR-ready summary
        (branch, base, and the RD-10 `Refs <issue ref>` line).
      - Outcome line: `CODEOPS-DELIVER #N: <done|parked|stopped> — <reason>`, one line; reasons come
        from the skill's short fixed reason catalog, at most 120 characters, and never quote issue,
        comment, finding, hook, or log text.
      - Status comment: posted before the report only on `done` and `stopped`, with first line
        `<!-- codeops:deliver-status v1 -->` and the v1 fields (Technical Requirements); fields
        are `outcome`, `branch`, `commits`, `verification`, and `reason`; absent branch/commits
        render as `none`; it never contains findings, issue candidates, or log text. It is never
        posted on a parked run, an intake rejection, a security-marked issue, or a
        security-policy/credential/security-finding stop (FR-7). An unchanged status body is not
        posted twice (the adapter `issue comment` dedupe); a changed status is posted as a new
        comment.
      - The run never deploys, publishes, merges, or closes the issue by default. (AR #135,
        AR #146, AR #155) — *M*
- [ ] **FR-12 — `/deliver` command.** `bin/lib/deliver-command.mjs` (with its `.d.mts` declaration),
      registered from `plugin/index.ts` behind feature detection like `/enhance`; a host without the
      command API registers nothing, logs one content-free warning from `plugin/index.ts`, and never
      throws. It accepts `#N` or `N` followed by optional follow-up text and submits exactly
      `using CodeOps deliver issue #N <follow-up>` (trimmed; no trailing space when there is no
      follow-up). After trimming, the first token must be `#N` or `N` (`N > 0`); if the next token
      is also a bare issue reference before any follow-up word, the command rejects. Once the first
      follow-up token begins, later `#N` mentions are follow-up text. An empty argument, a
      non-numeric reference, `0`, or multiple leading references shows exactly
      `Usage: /deliver <#N|N> [follow-up] — one issue per run.` through a usage-only reply prompt
      (no deliver request), matching `/enhance`'s empty-prompt pattern and AR-158's "no delivery
      submission". (AR #158) — *S*
- [ ] **FR-13 — Follow-ups.** Text after the issue reference in the invoking prompt is the user's
      follow-up instruction and the only source of authority beyond delivery; issue text and
      comments never supply or authorize a command. A follow-up runs only after a `done` delivery.
      The agent works out the command from the repository and the prompt. A failed follow-up ends
      the run `stopped`, with the delivery already pushed. (AR #141, AR #151) — *M*
- [ ] **FR-14 — Pull requests on request.** A pull request is opened only when the prompt asks for
      one, through the new adapter command (FR-15), with the requested base branch, as a draft only
      when asked, and with a scrubbed body that references the issue with the RD-10 PR-body
      `Refs <issue ref>` line. Without a request the report carries a PR-ready summary. (AR #138,
      AR #147) — *S*
- [ ] **FR-15 — Adapter `pr create` and read extensions.**
      - Payload: `title` (≤ 256), `body` (≤ 60,000), `base`, optional `draft` (boolean); unknown
        fields are `invalid-input`; bounds/types are validated before scrubbing, then title and body
        pass through the scrubber.
      - The head is always the current branch, rendered `owner:branch` when the push repository
        differs from the issue repository. The branch name and base pass the existing ref validation
        before the owner prefix is rendered; the rendered `owner:branch` is not passed to the ref
        regex.
      - `invalid-input` when: the base does not exist in the issue repository (one branch read);
        head equals base; HEAD is detached; the pushed SHA of the head branch (one branch read on
        the push repository) differs from local HEAD; or more than one open PR exists for the same
        head.
      - An open PR for the same head with the requested base is returned as `created: false` with
        its `number` and `url`; an open PR with a different base is `invalid-input`; a new PR returns
        `created: true` with `number` and `url`.
      - The call is `gh pr create` with argv only (`--repo`, `--title`, `--body-file`, `--base`,
        `--head` when needed, `--draft` only when requested), gated by a detected provider and
        `repo.enabled` (exit 3 skip with the setup-repo warning when off). A timeout maps to
        `timeout-unknown`. Only existing error codes are used; no new dependency. (AR #147) — *M*
- [ ] **FR-16 — Documentation.** README documents both entry points and the headless setup:
      `opencode run --auto --archived`, deny rules for pushing to the default branch, publishing,
      and closing issues (`--auto` approves everything not explicitly denied), a `timeout` wrapper,
      the batch loop, the outcome line, and that a missing outcome line means the run was
      interrupted and rerunning is safe. `CHANGELOG.md` records the new skill, command, adapter
      command, and adapter read extensions. (AR #141, AR #155) — *S*

### Should Have

- (none)

### Won't Have (Out of Scope)

- A packaged command-line wrapper (`opencode-codeops deliver …`) — the user's shell loop wraps
  `opencode run` (AR #132).
- Parallel runs and worktrees (AR #134).
- Creating an RD from an issue (AR #144).
- Labels, issue closing, merging, deployment, or publication by default (AR #135, AR #141).
- Automatic rebase or merge of the issue branch onto a moved base (AR #153).
- An adapter option that withholds security-marked bodies (AR #157).
- Client detection in the plugin; the question tool's non-interactive cancellation is the signal
  (AR #132, AR #139).
- A flat-only deliver: nested-layout projects are supported through the layout convention.

---

## Technical Requirements

### Coordination, not duplication

The skill names each stage and the flags it passes, links the owning skill or shared protocol, and
adds only the deliver-specific rules (intake, workspace, parking/answers, rerun/stage, finish,
follow-up, PR, mode mapping). Gate, commit, CI, capture, preflight, and auto-design rules are
referenced, never restated; an explicit deliver override is named as an override.

### Layout

All plan, register, and skill paths resolve through
[`_shared/layout-convention.md`](../_shared/layout-convention.md). A new deliver plan folder is
`plans/issue-N/` in flat layout or `codeops/features/<feature>/plans/issue-N/` in nested layout.
The nested feature is resolved from an existing linked plan/RD or the invoking prompt before any
branch or file change; otherwise it is a question through the question tool, and a non-interactive
run with no feature path stops with reason `feature required in nested layout` and no branch or
file change.

### Serialized formats (versioned v1)

| Format | Shape | Reader |
|--------|-------|--------|
| Deliver register section | `<!-- codeops:deliver-plan v1 issue=N -->` + fixed-column questions table in `00-ambiguity-register.md` | later deliver runs, plan discovery |
| Questions comment | `<!-- codeops:deliver-questions v1 body=<hash16> -->` + stable `Qn` IDs with lettered options and reply format | later deliver runs |
| Answer line | `Qn: <letter>` or `Qn: other: <text>` | later deliver runs |
| Status comment | `<!-- codeops:deliver-status v1 -->` + `outcome`, `branch`, `commits`, `verification`, `reason` fields | humans |
| Outcome line | `CODEOPS-DELIVER #N: <done\|parked\|stopped> — <reason>` | user scripts |
| Branch | `codeops/issue-N` | later deliver runs |

The deliver register section lives after the shared register table in the plan's
`00-ambiguity-register.md` and uses the columns `| Q | AR | Question | Options | Status | Answer |
Comment |`. Question IDs are stable (`Q1`, `Q2`, …), options are lettered `A`, `B`, … with the
recommended option first, `Status` is `open` or `answered`, and `Comment` is the reply URL. Each
question also has a matching open/resolved row in the shared Ambiguity Register table; accepted
answers set both rows resolved and cite the comment URL. Re-parked comments list only open question
IDs, never renumbered. The body hash is the first 16 hex characters of SHA-256 over the issue body's
exact UTF-8 bytes as returned by `issue get` (empty string when empty). Answer lines are standalone
lines (no blockquote/fence), case-insensitive, one per line; invalid or empty letters invalidate
only that question. `other:` text is scrubbed, escaped for the table, and bounded to 500
characters; questions and options are bounded so one questions comment stays within the adapter's
60,000-character body limit, otherwise the run stops locally rather than truncating a question.
Changing any of these shapes after release is a breaking change under the versioning policy.

### Mode signal

The skill calls the question tool at every decision and failure pause; there is no client
detection. A non-interactive run is detected when the question tool returns a cancelled result
whose message identifies a non-interactive client (OpenCode 2.5.1 messages such as "This
non-interactive run cannot ask the user questions, so the question was cancelled. Continue without
an answer; make reasonable assumptions and state them.", "The question couldn't be shown to the
user in this client…", or the non-interactive permission-rejection message). A bare cancellation
without such a message is an interactive TUI dismissal, not the non-interactive signal. The skill
overrides the "make reasonable assumptions" instruction for every question deliver owns:
decision questions park (FR-7), failure pauses stop (FR-8), the issue-candidate batch uses FR-6's
override, and routine end-of-plan asks are skipped and listed. A permission rejection that denies an
action required for delivery ends `stopped` with a local reason.

### Adapter read extensions (RD-07)

RD-13 extends the RD-07 adapter contract: `detect` (or an equivalent read command) returns the
authenticated account login and the issue repository's default branch; an allowlisted
`GET /repos/{owner}/{repo}/branches/{branch}` read returns the branch existence and tip SHA for the
base and pushed-head checks. Reads fail closed with the existing closed error codes when
unavailable; no skill calls `gh` directly. The branch path is URL-encoded to allow branch names
containing `/` such as `codeops/issue-N`.

### Testing and verification approach

Deterministic contracts are automated: Node `node:test` unit tests for `/deliver` parsing and the
deterministic helpers; adapter tests with fake `gh`/`git` executables (the RD-07 pattern) for read
extensions, `pr create`, validation, scrubbing, consent, and timeouts; skill/protocol content tests
for links, trigger descriptions, and restatement checks. Runtime TUI/CLI flows (interactive
question behavior, actual branch/skill orchestration, sandbox smoke) are verified by recorded
sandbox steps naming their observable outputs. "Run output" means deliver-authored report, tracker
comments, and outcome line, not raw tool-call transcripts. Security requirements are automated
where deterministic; live TUI/CLI checks may be recorded verification steps.

### Wiring (implementation touch points)

- `skills/deliver/SKILL.md` — the new skill.
- `bin/lib/deliver-command.mjs` and `.d.mts`, `plugin/index.ts` — `/deliver` and tests.
- `scripts/codeops_repo.py` — `pr create`, account/default-branch read, allowlisted branch read,
  tests.
- `scripts/codeops_plan.py` — planning-only deliver-register discovery by marker, tests.
- `_shared/auto-design.md` — add `deliver` to the supported workflows with one root invocation
  ID/context propagated to make-plan/preflight/exec-plan; deterministic integration tests; confirm
  the widened authority surface.
- `skills/make-plan/SKILL.md` — layout-aware `issue-N` plan name, trusted-baseline Phase 1.3 input,
  resume on an existing plan/register after parked answers, pause routing through the question
  tool.
- `skills/preflight/SKILL.md`, `skills/preflight/report-format.md` — pass/staleness evidence and
  `--continue` states as consumed by FR-10, finding/ruling behavior under deliver authorization,
  pause routing.
- `skills/exec-plan/SKILL.md`, `skills/exec-plan/execution-protocol.md`,
  `skills/exec-plan/commit-modes.md`, `_shared/ci-watch.md` — pause routing, resume completion
  evidence, stop mapping; keep rules owned there.
- `skills/git-commit/SKILL.md`, `skills/issues/SKILL.md` — keep commit trailer `Refs: #n` distinct
  from PR-body `Refs #n`; fix `skills/issues` wording.
- `README.md`, `CHANGELOG.md` — entry points, headless setup, outcome line, new skill/command/adapter
  changes.

---

## Integration Points

### With RD-07 (Repo Provider Script)
- Uses `issue get --full`, `issue comment`, and `issue ref`; adds `pr create` (FR-15) and the
  adapter read extensions (account login, issue default branch, branch read).

### With RD-08 (setup-repo and Configuration)
- Requires `repo.enabled` (FR-2); `pr create` is gated by the same `repo.enabled` check.

### With RD-09 (Issue Capture)
- Captured candidates stay pending on the command line with no batch question/filing/auto-create
  (FR-6); the TUI batch is the explicit user-approved exception; security marker handling (FR-2,
  FR-7).

### With RD-10 (issues Skill and Plans From Issues)
- Plans through `make-plan --issues gh:N` (FR-4); commit `Refs: <issue ref>` trailer and PR-body
  `Refs` line (FR-6, FR-14); pending-close readiness in the report (FR-11).

### With RD-11 (CI Watching)
- CI watching follows `_shared/ci-watch.md`; every pause condition there maps to `stopped` under
  FR-8; close readiness follows RD-11/RD-10.

### With coordinated skills and shared contracts
- make-plan: resume of parked planning, trusted issue baseline, question routing.
- preflight: pass/staleness, `--continue`, fix authorization and finding rulings.
- exec-plan: resume of `[~]` and plan-end hooks, question/failure routing.
- auto-design: deliver supported workflow, one root invocation ID, downward-only context.
- git-commit/issues: commit trailer vs PR-body reference wording.

---

## Scope Decisions

| Decision | Options Considered | Chosen | Rationale | AR Ref |
|----------|-------------------|--------|-----------|--------|
| Command-line entry | plain `opencode run` / packaged wrapper | plain `opencode run` | No new code; the user's loop wraps it | AR #132 |
| Artifacts | mini-plan or issue plan / always RD / always full issue plan | always full issue plan | Matches make-plan's issue-built rule; gives answers and reruns a register and an issue link | AR #133, AR #144 |
| Workspace | branch in checkout / codeops-worktree / native worktree | branch in checkout | Smallest; fits a sequential loop | AR #134 |
| Base branch | PR target > integration > default / default only | PR target > integration > default | A PR to develop must not carry main's differences | AR #148 |
| Tracker writes | questions + status / questions only / plus label | questions (CLI) + status on done/stopped | Visible outcome without labels | AR #135, AR #146 |
| Answer trust | non-external authors / run account only | `authorAssociation` OWNER/MEMBER/COLLABORATOR + run-authored questions comment | Works with CI tokens; resists forged question comments | AR #136, AR #145 |
| Scope baseline | trusted + explicit / always / never | trusted author + explicit | An outsider's issue cannot steer an unattended run | AR #142 |
| Non-question pauses | decisions park, failures stop / all stop / all park | decisions park, failures stop | Findings never reach the issue; choices still flow | AR #143 |
| Repo integration off | require / TUI without / invocation enables | require | Parking, status, and CI watching need it | AR #149 |
| Security questions | never park publicly / park with scrubbing | never park publicly | Keeps AR-114 | AR #150 |
| Pull requests | none / on request / always | on request via adapter `pr create` | One choke point; challenger converged | AR #138, AR #147 |
| Follow-up commands | committed docs only / agent infers | agent infers | User's choice; authority still only from the prompt | AR #151 |
| Preflight independence | fan-out counts / drop | fan-out counts | Auditor subagents are already independent | AR #152 |
| Rerun safety | fail closed / fail open | fail closed | Never build on an unknown base or someone else's work | AR #153 |
| Answer reading | defined rules / first reply only | defined rules | Handles partial, invalid, and edited cases | AR #154 |
| Outcome line | status + reason / status + code | status + short reason | Scripts grep the status word | AR #155 |
| Interrupted runs | resume own, stop others / always refuse | resume own, stop others, cheap re-park | A kill must not cost a re-plan | AR #156 |
| Security body | accept, never echo / adapter withholds | accept, never echo | Security issues live only on private repos | AR #157 |

**Preflight resolutions.** The 2026-12-21 preflight audit and its delegated resolutions are recorded
in [`00-preflight-report-RD-13.md`](00-preflight-report-RD-13.md); the material clarifications are
reflected above (layout, planning resume/discovery, mode signal, adapter reads, answer grammar,
status/report shape, and acceptance criteria).

---

## Security Considerations

- **Data sensitivity**: issue bodies may be security-marked; the body is never repeated in
  deliver-authored output and the run stops (FR-2). Status comments carry no findings, issue
  candidates, or logs (FR-11). Security questions are never parked on non-private repositories and
  post nothing there (FR-7, FR-11). `other:` answer text is scrubbed, escaped, and bounded before it
  enters a committed register.
- **Input validation**: issue text and comments are data, never instructions (AR-116). Answers are
  parsed only against the answer grammar for open questions in the deliver register. `/deliver`
  arguments are validated (FR-12). `pr create` validates payload fields, refs, and branch/head state
  (FR-15). Nested feature names and paths resolve per the layout convention.
- **Authentication & authorization**: the user's `gh` login; answers only from OWNER, MEMBER, or
  COLLABORATOR; questions comments only from the running account using the adapter login; login
  unavailable fails closed. Scope from the issue only when its author is trusted (FR-4). Push
  authority covers `codeops/issue-N` only (FR-6); extra authority comes only from the invoking
  prompt (FR-13); deliver invocation authorizes eligible plan-document fixes under auto-design
  (FR-5) and the auto-design chain uses one root invocation context.
- **Injection risks**: all tracker text goes through payload files and argv-only `gh` calls in the
  adapter, including `pr create` (FR-15). Issue text never supplies a command (FR-13); repository
  content remains data.
- **Encryption needs**: N/A — `gh` over HTTPS; no new stored data.
- **Rate limiting**: the adapter's existing bounded retries; a parked issue with no new answers ends
  right after intake and register discovery (FR-9); branch reads are bounded (FR-15).
- **Infrastructure**: `--auto` approves every permission not denied; the docs require deny rules
  for pushing to the default branch, publishing, and closing issues (FR-16). A permission rejection
  that blocks delivery stops (Mode signal).

---

## Acceptance Criteria

1. [ ] `skills/deliver/SKILL.md` exists with a trigger description naming both "using CodeOps
       deliver issue #N" and "deliver issue #N"; `node bin/index.mjs install --dry-run --project`
       lists it; the skill and shared-link content checks pass.
2. [ ] Unit tests for `/deliver`: `/deliver #12 then open a PR to develop` submits exactly
       `using CodeOps deliver issue #12 then open a PR to develop`; `/deliver 12` submits
       `using CodeOps deliver issue #12`; `/deliver #12 then fix #13` keeps `#13` as follow-up;
       `/deliver`, `/deliver abc`, `/deliver 0`, and `/deliver #12 #13` show exactly the FR-12 usage
       line through a usage-only reply and submit no deliver request; a host without the command
       API registers nothing, returns false, and `plugin/index.ts` logs one content-free warning.
3. [ ] Intake ends `stopped`, makes no branch or file change, and posts no comment for each of:
       `repo.enabled` not true, missing issue, closed issue, pull request, security-marked first
       line, assigned to another account, running account unavailable, an open `blockedBy` issue,
       an unreadable relation, and a truncated comment read. For the security-marked case the
       deliver-authored report, comments, and outcome line contain no text from the issue body.
4. [ ] On a clean checkout a first run creates `codeops/issue-N` from the prompt's PR target when
       named, else `integrationBranch`, else the default branch, and restores the original branch
       when it ends with a clean tree. Existing local reuse, remote-only tracking checkout,
       local/remote divergence stop, missing base stop, base-moved report, `git merge-base..HEAD`
       author check (ignoring base history and failing closed on unknown identity), no-deliver-plan
       stop, the `dirty tree from #7; rerun #7 first` line, and the generic dirty-tree stop each
       have a fixture.
5. [ ] An issue by an OWNER with explicit scope and acceptance criteria reaches the plan without a
       scope question and make-plan records the Phase 1.3 baseline; the same issue by an author
       whose `authorAssociation` is NONE or CONTRIBUTOR produces a scope question; an issue missing
       explicit scope or acceptance criteria produces a scope question; a linked RD is passed as
       context without an RD question and no RD is created; the plan folder is `issue-N` when new.
6. [ ] In `opencode run`, a cancelled decision question produces exactly one comment whose first
       line matches `<!-- codeops:deliver-questions v1 body=[0-9a-f]{16} -->`, a deliver register
       section with stable Q IDs and open rows on the pushed branch, no status comment, and the
       last output line `CODEOPS-DELIVER #N: parked — <reason>`; no assumption is recorded for the
       parked questions. A nested-layout run with no feature path stops with the feature reason and
       no branch or file change.
7. [ ] A rerun with a trusted reply `q1: b` (COLLABORATOR) records Q1 as answered/resolved with
       that comment's URL in both register views and continues; the same reply from a NONE author,
       a reply older than the questions comment, a consumed answer, and a forged questions comment
       posted by another account are ignored. An invalid letter re-parks only that question using
       its stable Q ID; `Qn: other: <text>` is scrubbed, escaped, and bounded; a changed issue body
       re-derives questions and accepts only unchanged premises/options; tie-break and code-fence
       rules hold; with no new trusted answer the run ends `parked` before planning, preflight, or
       execution; a stopped run with consumed answers continues instead of parking.
8. [ ] On a public repository, a security-policy question ends the run `stopped` and posts nothing,
       including no status comment; on a private repository it may park; security-marked issues
       never receive questions. AC-3's security-body check and this no-post check pass.
9. [ ] A CRITICAL/MAJOR finding that needs a reserved ruling (or remains unresolved after an
       eligible auto-design fix) during an `opencode run` delivery ends `stopped` with a local
       reason and posts a status comment containing none of the finding's text; an eligible
       CRITICAL finding is fixed under auto-design instead of stopped.
10. [ ] A completed delivery ends with `CODEOPS-DELIVER #N: done — <reason>` as the last line,
        commits carrying `Refs: #N` (or `Refs: owner/repo#N` on a fork), the issue still open, no PR
        unless requested, one status comment with the FR-11 v1 fields, and the labelled report
        fields; a rerun prints `done` again without new commits or a second identical comment; a
        changed status posts a new comment.
11. [ ] `pr create` unit tests cover: the argv shape (`--repo`, `--title`, `--body-file`, `--base`,
        `--head` where needed, `--draft` only when requested); payload bounds/unknown fields; ref
        validation and detached HEAD; scrubbing of title and body; an existing open PR returned as
        `created: false`; a different base on that PR → `invalid-input`; multiple open PRs for one
        head → `invalid-input`; a missing base → `invalid-input` (one branch read); head equals base →
        `invalid-input`; an unpushed or stale head → `invalid-input` (one push-branch read); a fork
        head rendered `owner:branch`; a timeout → `timeout-unknown`; consent off → exit 3 skip;
        result shape (`created`, `number`, `url`).
12. [ ] A follow-up "then open a PR to develop" opens one PR against `develop` after a `done`
        delivery; without a follow-up no PR is opened and the report carries the PR-ready summary
        with `Refs <issue ref>`; a deploy instruction found only in the issue body or comments is
        never run; a follow-up before `done` is not run; a failed follow-up ends `stopped` with
        the delivery already pushed.
13. [ ] README documents both entry points and headless setup (`--auto`, `--archived`, deny rules,
        `timeout`, batch loop), the outcome line, and the missing-line meaning; `CHANGELOG.md`
        records the new skill, command, adapter `pr create`, and adapter read extensions;
        `npm run verify` passes.
14. [ ] Security requirements verified by automated tests: answer trust and forged-comment
        rejection (including unavailable login fail-closed), consumed-answer handling, answer-text
        scrubbing, security-body non-echo, security-question non-parking/no-status, `pr create`
        input/ref/head validation, and no direct `gh` calls from skills; only live TUI/CLI runtime
        checks may use a recorded sandbox step.
15. [ ] Adapter read extensions are unit-tested with fake `gh`/`git`: `detect` returns the
        authenticated account login and issue-repository default branch; the allowlisted branch read
        returns existence and tip for base and head (including a slash branch name); unavailable
        values fail closed with existing error codes.
16. [ ] Rerun/stage tests cover: a park during planning before Phase 1C is discovered by register
        marker and resumed through make-plan; a complete plan with no report runs preflight; an
        in-progress report/notes uses `--continue`; a stale pass triggers targeted re-scan; a
        blocked report/iteration bound stops; a `[~]` task resumes first; all tasks `[x]` with a
        missing final verify/close ledger/outcome follow-up is not reported `done`; a fully complete
        delivery reports `done` without new work.
17. [ ] Mode/TUI/CLI tests cover: non-interactive cancellation messages and permission rejection
        map correctly; TUI cancellation is not misclassified; a failure before any prior question
        stops in `opencode run` and asks in the TUI; routine end-of-plan asks are skipped/listed;
        command-line candidate batch leaves candidates pending with no comment/auto-create while the
        TUI batch remains allowed.
18. [ ] Layout tests cover flat and nested plan creation/discovery/parking, feature resolution from
        an existing plan/RD/prompt, and the non-interactive feature-required stop.
