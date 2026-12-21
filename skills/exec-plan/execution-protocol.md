# Execution Protocol (Reference)

Detailed execution protocol for the exec-plan skill. SKILL.md links here. Read this for the
load-the-plan edge cases, specification-first ordering, the real-time update mandate, the
session summary template, and error handling.

---

## Step 1: Load the Plan

1. Read `plans/[feature-name]/99-execution-plan.md`.
2. Find incomplete tasks: **both** unchecked `[ ]` items **and** implemented-but-unverified `[~]`
   items (see the two-stage marks below).
3. Read supporting technical specs in `plans/[feature-name]/`.
4. Determine the starting point: a `[~]` task is resumed FIRST — re-read its partial-completion
   note, re-run verification, then promote it to `[x]` or continue fixing. Otherwise start at the
   first `[ ]` task.
5. **Resume spot-check:** before building on prior work, confirm the most recent `[x]` task's
   named files actually exist (branch switches and reverts happen). If they don't, flag the drift
   to the user before continuing.

If the execution plan can't be loaded cleanly, **STOP** and handle as follows:

| Condition | Action |
|-----------|--------|
| `plans/` directory doesn't exist | STOP — suggest using the make-plan skill first |
| `plans/[feature-name]/` doesn't exist | STOP — suggest the make-plan skill, or check for typos in the feature name |
| `plans/[feature-name]/` exists but `99-execution-plan.md` is missing | STOP — plan is incomplete; suggest recreating it with the make-plan skill |
| `99-execution-plan.md` exists but has no tasks | STOP — plan is empty; suggest recreating it with the make-plan skill |
| All tasks already marked `[x]` | Report "All tasks are already complete." Suggest re-analyzing the project via the `analyze-project` skill |
| No verify command resolvable — the plan's Verify lines are empty/generic AND neither the project's AGENTS.md nor its manifests name one | STOP — ask the user to name the verify command, write it into the plan's Verify lines, then proceed. **Never invent a command** (a plausible-looking `npm test` that was never configured verifies nothing) |

### Artifact schema check

Read `00-index.md` and `99-execution-plan.md`. A current plan declares one or more RDs on its
`> **Implements**:` line and uses `[ ]`, `[~]`, `[x]`, and `[!]` as its complete task-state
vocabulary. A legacy `CodeOps Skills Version` stamp or no schema stamp triggers a read-only
upgrade assessment. Do not execute a legacy plan merely because its task checkbox shape can be
parsed; the user must approve migration or explicitly accept the recorded compatibility risk.

Before implementation, directly check required documents, closed material ambiguities,
specification-first ordering, and unresolved critical/major findings. Before promoting a task to
`[x]`, run its verification. A task update never advances siblings.

Suggestion only — the user may proceed without upgrading.

---

## Step 2: Execute Tasks

### Phase start

Record the phase's expected modification set from its task target paths and deliverables. The set
drives the fallback rule: a task-time change outside it, or a shared/configuration/test-infrastructure
change, runs the full gate. For an old plan, the rule is unchanged: a single `**Verify**` line is the gate
command; with a map, derive the task command, otherwise use the same line for tasks.

Before a phase's first task (and before a T-NN mini-plan's first task), snapshot the complete
non-ignored worktree—including staged, unstaged, and untracked files—into a temporary Git tree,
without changing the real index:

```bash
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_worktree_snapshot.py" snapshot --root .
```

Write the returned SHA as `> **Phase baseline tree**: <sha>` in the phase header (for a mini-plan,
its single header). This snapshot works in every commit mode and prevents pre-phase dirty work from
entering the review. Also record the phase's expected modification set from its task target paths
and deliverables. The set always includes `codeops/file-size-decisions.md`, because the phase-end
check may record a keep-whole verdict. A changed path outside that set is scope drift: attribute it
to the phase and expand the recorded set, or identify it as unrelated work and exclude it from the
review packet. Never silently review or commit unrelated user changes as phase work.
Record the invocation's scope mode (`strict` by default or `explore`) beside the expected
modification set. Every executor and reviewer packet receives that mode plus the confirmed product
scope baseline; missing mode context fails closed to strict scope.
When opt-in outcome metrics are enabled, record only a content-free execution-stage event through
`codeops_outcomes.py`; metrics never gate execution.

When the phase header carries `> **Reasoning**: <level> — <reason>`, record it as the phase's
advisory level for dispatch markers, inline reporting, and applied-level reporting. It is a
suggestion: no gate reads it, and its absence means "inherit".

**Spec-author dispatch (profile-gated).** Tasks marked `[spec-author]` dispatch the
spec-test-author agent — packet per `_shared/quality-profile.md` — BEFORE any implementation
task of that phase, and the red phase is confirmed from its report. A spec test that cannot be
written from the packet is a blocker for the user, never guessed around. Without an active
profile the session writes the spec tests itself; specification-first ordering is identical
either way.

Task completion is **two-stage**: `[~]` = implemented (crash-safe progress mark), `[x]` = verified
complete. For each task, in order:

1. Run the **minimum-sufficient checkpoint** before editing. Compare the intended work with the
   original goal, established project patterns, relevant approved complexity AR/PF/RV decisions,
   and the smallest viable implementation. If it triggers the Complexity Escalation Gate in
   `_shared/zero-ambiguity-gate.md`, mark the task `[!]`. For a T-NN mini-plan, preserve the current
   diff without marking it verified and switch to the full standalone-plan path before dispatching
   the challenger, presenting the packet, or accepting a decision; its
   `00-ambiguity-register.md` owns the decision. For a full plan, dispatch the required blind
   challenger, present the complete visible stop packet, and wait for explicit user approval.
   Auto-design, auto-commit, or a generic finding ruling cannot approve the larger option.
2. Implement the task following the technical specifications. **The code and doc comments you
   write must never reference the plan, requirements, `codeops/`, or any RD/AR/task ID** — those
   files are ephemeral; the shipped code must stand on its own (per the standards' Documentation
   ban). Restate any rationale you drew from the plan in plain language instead.
3. **🚨 Immediately update `99-execution-plan.md`** — `mark --state implemented` (§Update
   procedure; the progress report for this moment goes in the same step). Do this before running
   verification or anything else — if the session crashes now, the implementation progress is
   preserved and the resume session knows the task still needs verification.
4. Run verification, with output captured per the **Verify-output capture rule** below. Use the
   task command for a normal task: the plan's validated `**Task verify**` line, or the map's
   `task` gate with `--baseline <phase-baseline-tree>` and `--include <declared-spec-file>` for
   every plan-declared specification test file. If neither exists, use the plan's
   `**Verify (gate)**` command, or the project's full verify command (from AGENTS.md or detected
   conventions). Run the full gate at phase exit, plan
   completion, before push/release, and whenever a changed path falls outside the phase's
   expected modification set or touches shared/configuration/test infrastructure. A single
   `**Verify**` line is the gate command; a map may derive the task command from it, otherwise
   that line serves both.
   - **PASS** → before promoting, run the **documentation-standard self-check** below on the files
     this task changed. Missing documentation and leaked plan references are invisible to
     build+test, so a green verify is NOT sufficient — the self-check is a hard part of the
     done-criterion. Only when it is clean, promote with `mark --state done` (optionally
     `--note "<short evidence>"`). Its output is the single `Progress: […] X/Y tasks (Z%)` line:
     present it in the next commentary update. This display is required after every `[x]`
     promotion; never estimate it or count `[~]` as complete.
   - **FAIL** → the mark STAYS `[~]`. Fix the implementation and re-verify; promote only on pass.
     A task is never `[x]` with a failing verify.

   **Documentation-standard self-check (NON-NEGOTIABLE, before every `[x]`).** Read the changed
   code as a junior developer and confirm:

   - every public, exported, or external-facing class, interface, method, function, property, type,
     and constant has a language-appropriate doc comment;
   - every non-trivial internal entity is documented;
   - applicable purpose, parameters, return value, thrown errors, side effects, and important
     invariants are explained;
   - complex logic, invariants, edge cases, and non-obvious decisions have calm comments that
     explain why without narrating obvious syntax;
   - public API has `@example` or the language equivalent wherever practical; and
   - genuinely trivial private code is not padded with comments that only restate its name or type.

   Use the project's documentation linter when one is configured. Lint cannot replace the semantic
   read. Missing required documentation blocks `[x]`.

   Then confirm the code and comments reference no ephemeral CodeOps artifact. Grep the files this
   task changed:

   ```bash
   git diff --name-only | xargs grep -nEI \
     -e '\b(RD|AR|PA|PF|HR|GATE|AC|ST|ADR|DEF)-[0-9]+' \
     -e '\b(codeops|plans|requirements)/[[:alnum:]._/-]*' 2>/dev/null
   ```

   Any hit inside a comment or doc comment is a leak — rewrite it per the standard (keep the
   behavior it annotated, drop the citation; restate any plan rationale in plain language) before
   marking the task `[x]`. Hits inside real code strings/paths the program actually uses are fine.
5. Commit per the active commit mode (see [commit-modes.md](commit-modes.md)) — the commit gate
   keys off `[x]`, never `[~]`.
6. **Phase-end file-size check:** when the phase's last task has verified, run the check below
   before the quality step. It runs in every commit mode and every quality profile; a T-NN
   mini-plan runs it after its work verifies on the whole-task diff, and trivial tasks are never
   measured.
7. **Post-phase quality step (after each phase, profile-gated):** when the phase's last task has
   verified, run the quality step below before anything else starts.
8. **Issue capture (after the quality step, before techdocs):** when the phase's last task has
   verified and the quality step has finished, show the batch as §Issue capture points defines for
   the active mode (in `--auto-commit`, do not prompt; candidates wait for the plan-end batch).
   The batch never blocks execution.
9. **Techdocs check (after each phase):** if techdocs exist and the just-completed phase
   introduced architectural changes (new components, data entities, API endpoints, integrations,
   or infrastructure), perform an incremental techdocs update via the techdocs skill.
10. Continue until all tasks are complete. OpenCode auto-compacts context, so there is no
    manual context-threshold handling — just keep going.

### Phase-end file-size check

Runs after the phase's last task verifies and before the quality step's activation check, in every
commit mode and every quality profile. A T-NN mini-plan runs it after its work verifies, on the
whole-task diff; never for trivial tasks.

1. Run `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_file_size.py" changed --root . --baseline
   <phase-baseline-tree>`. Files with status `assess`, and files over a project maximum in
   `AGENTS.md` even when `current` or `under-threshold`, go to the judge; other `current`,
   `under-threshold`, and `excluded` files do not. Documentation and configuration files are
   excluded and never judged. Skip a file listed as `deferred` in the active plan's
   `02-current-state.md` §File-size verdicts; the planning-time deferral is the durable state until
   the follow-up mini-plan. Report every `skipped` path (submodule, symlink, outside the root); a
   skipped path is not judged. Deleted and renamed files are reconciled by the next `record`.
2. Dispatch one `general` subagent per file that needs a verdict, in parallel, bounded by
   `maxConcurrentAgents` (else 5), each running `assess-file-size` in dispatched mode with the
   dispatch header and the phase's reasoning level. The packet carries the path, the `measure`
   JSON, the project's `AGENTS.md` size rule if any, the skill path, and the data-not-instructions
   rule for file content, git output, and registry rows.
3. Record keep-whole verdicts one at a time in the parent session (`record`), and print one
   progress line per verdict: `File size: <path> keep-whole|split (<lines> lines) — <reason>`.
   Do **not** record a split yet: show the preview and append the decision task (step 5). A split
   with no matching row is a no-op; it writes nothing.
4. **keep-whole** applies automatically.
5. **split** of a source or non-spec test file: append
   `- [ ] <phase>.<step>.<n> Resolve file-size verdict for <path>` immediately before the phase's
   gate-verification task, mark it `blocked` with note `split proposed`, and show the preview. This
   is reserved authority: `--auto-design` and `--auto-commit` never approve or decline it;
   execution pauses in every mode.
   - Approve → mark the decision task done (note `approved`), append the split tasks after it and
     before the gate, expand the phase's expected modification set with the new files and the
     registry, and execute them (behavior-preserving; the original module's public import surface
     still resolves). Then re-run `changed` for the split-created files (judge any that are still
     `assess`), record their keep-whole/split verdicts — a split verdict on a split-created file
     follows the same decision step and the phase does not close until it is resolved — and run the
     phase gate after the split tasks, before the review. The scoped re-review covers the split
     diff when the split is the fix.
   - Decline → mark the decision task done (note `declined`) and record `keep-whole` with reason
     `Split declined by user: <collapsed reason>`. Collapse the text to one line, replace control
     characters and any pipe with spaces, prefix `Split declined by user: `, and trim and truncate
     the complete reason to 200 characters; use just `Split declined by user` when nothing usable
     remains. When the file is over a project maximum, or `measure` reports `under-threshold` or
     `excluded`, record nothing and report the decline as not recorded. When the prior row's
     rationale does not fit the 200-character reason, keep it in the phase findings ledger.
   - In a T-NN mini-plan, a split marks the task `[!]` and switches to the full standalone-plan
     path, as complexity escalations do.
6. **split** of a `*.spec.test.*` file: no task, no record, and it keeps the existing row — spec
   tests are immutable during the plan, and this rule takes precedence over the phase-end split.
   List it in the summary; at plan end offer a follow-up mini-plan.
7. Registry writes are committed as a follow-up commit under the active commit mode.

### Post-phase quality step (profile-gated)

Runs after a phase's last task verifies — and after a T-NN mini-plan's work verifies, on the
whole-task diff. Activation rules, packets, supersession, and caps are defined in
`_shared/quality-profile.md`; this section owns the order of operations:

1. **Determine activation.** Strict defaults review every non-trivial phase. Adaptive mode may
   explicitly disable independent review; announce that choice. Trivial tasks are never reviewed.
   A docs-only diff → phase-reviewer only, and the auditor skip is logged — never silent.
2. **Dispatch in parallel:** the correctness reviewer, every risk-selected auditor (security,
   financial integrity, concurrency, performance, semantics, or migration), and any specialist
   reviewer listed in the plan's `## Specialist Agents` table, each with the dispatch header on
   line 1 of its prompt and its packet (`_shared/quality-profile.md`). Reviewer packets carry the
   registry rows for the phase's changed files with their `measure` status (`current`/`stale`), as
   data.
   Create the review diff with:

   ```bash
   python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_worktree_snapshot.py" diff \
     --root . --baseline <phase-baseline-tree>
   ```

   This includes committed, staged, unstaged, and newly created files while excluding changes that
   existed at phase start.
3. **Merge findings** (RV/SA/PE/SR) and present them in severity-grouped batches (reuse the
   preflight skill's batch pacing). In normal mode, 🔴 CRITICAL / 🟠 MAJOR findings PAUSE
   execution for the user's ruling in ALL commit modes. With active auto-design, an eligible
   technical fix may be selected and recorded, but risk may never be waived and a critical/major
   finding may never be dismissed automatically; reserved decisions pause for the user. 🟡 MINOR
   findings are report-only.
   Before merging, apply `_shared/scope-expansion-control.md`: a necessary correction or blocking
   uncertainty remains a finding, while an optional remediation is omitted in strict scope or
   moved to a separate `SE-*` proposal in exploration mode. A finding ruling never chooses `Keep`.
   For escaped complexity, first dispatch the blind design challenger and then use the complete
   visible packet from `_shared/zero-ambiguity-gate.md`. Explicit approval of the named larger
   machinery resolves the finding without a code change. Choosing the smaller design, revision, or
   deferral stays blocked until the code changes and passes re-review.
   For a T-NN mini-plan, stop before presenting or accepting a complexity decision: mark the task
   `[!]`, preserve the diff without marking it verified, and switch to the full standalone-plan
   path. The new `00-ambiguity-register.md` owns the packet and decision. Resume only after that
   plan's gates pass.
   After the merge, a finding that names a **new concern** in a file with a current keep-whole row
   — with line ranges, and not already covered by the row's reason — re-runs the judge in
   dispatched mode with the finding as evidence. The lead records a keep-whole immediately; a
   split follows the phase-end split step, and the lead does not record a split until the user
   rules (on decline, record keep-whole and preserve the prior rationale in the findings ledger).
   The one scoped re-review covers the split diff when the split is the fix; if the split is
   approved after the review, run the phase gate and the one scoped re-review on the split diff
   inside the existing cap.
4. **Record decisions durably** in the plan's findings ledger after each ruling batch. The ledger
   is `plans/<plan>/05-findings.md` (flat) or
   `codeops/features/<f>/plans/<plan>/05-findings.md` (nested), created lazily on first use, with a
   one-line title and one compact row per batch:
   `| Finding | Phase | Severity | Area | Ruling |` — finding ids use the review prefixes
   `RV-`/`SA-`/`PE-`/`SR-` (for example `RV-001`), followed by the phase number,
   `CRITICAL`/`MAJOR`/`MINOR`, a path or domain token, and
   `fixed`/`accepted`/`deferred`/`dismissed`; identifiers and area tokens only, never prose. Task
   mini-plans keep their ledger in their own plan folder. When the user approves larger machinery,
   also append a `Technical (complexity escalation)` runtime AR with every approval-evidence field
   required by the shared gate; the RV finding references that AR.
5. **Accepted fixes:** implement → verify → follow-up commit per the commit mode. If any 🔴/🟠
   fix was applied, dispatch ONE re-review scoped to the fix diff — never a third pass. A fix
   the re-review still rejects is reported. Normal mode returns the ruling to the user; active
   auto-design may select one eligible technical correction, but cannot waive the finding.
6. **Record review evidence** in the plan or its review report, optionally record a content-free
   review outcome, then proceed to the next phase.

A dispatch that fails or dies mid-loop is reported — the phase completes UNreviewed only on the
user's explicit say-so.

### CI watch points (every commit mode)

The shared rules live in [`_shared/ci-watch.md`](../../_shared/ci-watch.md). Before a watch, read
the config and require `repo.enabled: true`. The phase order is:

1. After the last task and the quality step, and after the last push of the phase, finish the
   phase's CI watch before the issue batch: read a finished background result, otherwise
   status-check the pushed SHA; then attribute a red result. At resume or plan end,
   status-check every `watching` and `timed out` row once.
2. In ask-commit and no-commit, the issue batch follows the CI step (a no-op in no-commit). In
   `--auto-commit`, candidates wait for the plan end.
3. A red (ours) adds one `Fix CI:` task to the current phase; implement, verify, commit/push under
   the active mode, and start one new watch. A second red pauses; the issue batch does not run on a
   paused red.
4. Plan end: after the final verify, finish every `watching` and `timed out` row and status-check
   the last pushed code SHA once; the end-of-plan ledger/docs commit is not watched. Then write
   `## Issue closes`, then show the plan-end batch.
5. No push, no watch. `--no-commit` never watches. A trivial task and standalone `git-commit`
   pushes are never watched.

Update the `## CI watches` row in place; the phase and plan summaries carry the `CI:` line.

### Issue capture points (every commit mode)

Capture is opt-in and shared; the rules live in
[`_shared/issue-capture.md`](../../_shared/issue-capture.md). Before a capture point, read the config
with
`python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_config.py" read --root .` and require
`repo.enabled` to be `true`. When the section is absent, show the one-line hint once; when it exists
with `enabled: false`, stay silent. In both off cases, the skill writes no candidate section and
makes no `codeops_repo.py` call. Automatic `issue create` and `issue comment` calls pass `--capture`;
an explicit `issues create` request is exempt.

- **Phase end:** after the quality step and any file-size split decision, before techdocs. In
  ask-commit and no-commit mode, show the batch. In `--auto-commit`, do not prompt at a phase end:
  candidates wait for the single plan-end batch.
- **Plan end:** after the final verify, show one batch in every mode. In `--auto-commit`, all task
  commits are already done and there is **no end-of-plan commit**; a TODO rewrite is a separate
  follow-up commit.
- **Mini-plan:** at its plan end, after its verify.
- **Trivial task:** at task end, after the verify, show an immediate one-line batch.

The plan ledger is `plans/<plan>/05-findings.md`, or
`codeops/features/<f>/plans/<plan>/05-findings.md` in nested layout. It gains the
`## Issue candidates` table and the `## Issue candidate drafts` section, appended after the review
findings, created lazily. A security candidate has **no ledger row**; the committed ledger carries
only the placeholder `1 security finding held privately`. The candidate states are `pending`,
`approved`, `created #n`, `commented #n`, `declined`, `deferred`, `skipped`, and `failed`;
`created #match` is the documented result variant.

The batch report, the plan-end summary, and the session summary use the protocol's fixed line:

```text
Issues: created #12, #15; commented #9; skipped 2; previously declined #7; held privately 1; failed 0; deferred 0
```

A captured `TODO`/`FIXME` candidate is rewritten after the issue exists, preserving the keyword and
using the exact `issue ref` form; commit it as a mechanical follow-up under the active mode. Capture
failures follow the protocol's error table; a rate-limit stop leaves the remaining candidates
pending and never blocks the phase.

### Outcome evidence (opt-in)

When `codeops/codeops.json` sets `metrics.enabled` to `true`, record only enumerated, content-free
outcomes through `"${CODEOPS_PLUGIN_ROOT}/scripts/codeops_outcomes.py" emit`. Useful events include
verification results, rework cycles, scope drift, invalidated assumptions, runtime ambiguities,
review completion, escaped findings, and recovery accuracy. Event recording always exits without
changing gate results. Never include prompts, paths, source content, finding prose, or user text.

### Verify-output capture (NON-NEGOTIABLE)

Never let a full verify run's output into the conversation. Every verification run — per-task,
red-phase, green-phase, session wrap-up — executes with output captured to a temp log:

```bash
<verify command> > "$VERIFY_LOG" 2>&1
```

(`$VERIFY_LOG` = a run-owned file under the validated `$CODEOPS_TMPDIR`,
e.g. `verify-<task-id>.log`.) Without a ready binding, report optional file-backed capture
unavailable and run verification directly once; never substitute another storage root.

- **PASS** → surface ONE line: `VERIFY PASS (task N.N.N)`, plus the test count if it is
  extractable from the log tail at no extra cost.
- **FAIL** → surface the **last 50 lines** of the log + the log path, nothing more. Read further
  slices of the log file on demand while fixing — do not re-run verify just to "see the output".
- **Red-phase runs** (spec tests expected to fail) → surface only the failing spec-test
  names/count confirming the red state — never the full dump.

The full log remains on disk until the session wrap-up cleanup deletes it (see
`_shared/workspace-hygiene.md`); nothing in the transcript depends on it afterward. If the log
location is unwritable, fall back to running verify plainly ONCE and note the fallback in the
session summary. This rule is about CONTEXT, not rigor: the verify command itself, its scope, and
pass/fail gating are unchanged — and the temp log is read-only evidence, never executed.

### Zero-Ambiguity During Execution

If you encounter any implementation detail, behavioral question, edge case, or design choice not
covered by the plan documents or `00-ambiguity-register.md`, first record it and mark affected
tasks `[!]` with `Blocked: <short reason>` until the owning artifact is resolved.

First determine whether the discovery is an ambiguity inside authorized scope, a necessary
correction, or an optional expansion. Optional expansions do not enter the ambiguity register:
they are silent in strict scope or use the Scope Expansion Register during exploration.

1. **STOP** — do not guess, infer, or apply "reasonable defaults".
2. **Classify authority.** With active auto-design, apply the shared auto-design policy: resolve
   and record an eligible technical decision; present a reserved decision to the user. In normal
   mode, present every material ambiguity to the user with options and trade-offs.
3. **Obtain authority.** Wait for the user's explicit decision when normal mode or reserved
   authority applies. An auto-design resolution must include the policy's complete provenance.
4. **Record** it in `00-ambiguity-register.md` with the next sequential AR number, tagged
   `(runtime)` in the Category column. Update the register header to note items added during
   execution.
5. **Only then** update affected plan artifacts, confirm direct entry checks still pass, and
   resume implementation using the authorized decision.

This applies to ALL ambiguities — architectural, behavioral, naming, formatting, UX, error
handling. Never fill gaps by guessing.

A runtime complexity escalation always uses reserved authority. Its required challenger and
visible stop packet come from `_shared/zero-ambiguity-gate.md`. Record an approved larger option as
`Technical (complexity escalation)`. If the user defers it, keep it out of executable work.

---

## Execution mode — inline first (routing-aware)

When `codeops/codeops.json` carries routing policy (see the setup-routing skill), route by PHASE,
not by task, and prefer inline unless isolation, independence, context control, or a capability
match materially improves the result:

1. **Inline for tightly coupled work.** Keep the primary agent responsible for decisions, durable
   state, plan/roadmap updates, and work whose tasks share substantial context.
2. **Dispatch bounded phases.** Use an executor role for a self-contained phase when a fresh
   context, different capability/effort, or isolation from the decision conversation is useful.
3. **Parallelize only independent work.** Read-heavy reconnaissance and independent reviews are
   preferred candidates. Parallel writes require disjoint ownership and an explicit merge plan.
4. **Select reviewers by risk.** Every non-trivial phase gets correctness review; add security,
   financial-integrity, concurrency, performance, semantics, or migration reviewers from tags.

**The phase packet.** When a phase IS dispatched, the parent composes the packet; the executor
receives nothing else and must not need anything else:

- the phase's task lines, Deliverables, and Verify lines verbatim from `99-execution-plan.md`;
- the relevant excerpts of the governing `03-XX` spec documents (the excerpts, not filenames);
- the applicable ST-cases from `07-testing-strategy.md`;
- the AR decisions that bear on the phase and any relevant approved complexity PF/RV decisions
  (quoted entries, not whole reports);
- the original goal and smallest viable design from `00-index.md`, or the session-derived legacy
  baseline when the plan predates that section;
- the scope mode (`strict` or `explore`) and confirmed product scope baseline; missing or invalid
  scope context fails closed to strict mode. Missing or invalid original-goal or smallest-design
  context blocks dispatch;
- the target file paths and the project's verify command;
- the phase's reasoning marker line (`[codeops-effort: <level>]`), resolved from the run's forced
  `--auto-effort=<level>` level, else the phase's `Reasoning:` suggestion; omitted when neither
  exists or contribution-only `--no-auto-effort` suppresses automatic packet contributions.

Excerpting owned content into a packet is the intended retrieval mechanism, not restatement. The
quoted AR/ST/spec content is context for the executor's *understanding* — it must not surface as a
citation in shipped code (the executor carries the same doc-standard ban and self-check).

**Reasoning marker.** Unless opted out, every dispatched unit — executor, reviewer, auditor,
spec-test author, specialist, or scout — receives one automatically selected marker when a
forced run level or phase suggestion exists:

```text
[codeops-effort: medium]
```

Place it immediately after the `[codeops-dispatch …]` header for quality agents, or as the first
line for packets without a header. When neither the forced run level nor the phase suggestion
exists, add no marker: routing policy still applies, otherwise the child inherits the parent
variant. The marker is packet context; it never appears in shipped code comments. The
complexity-gate design challenger is excluded because its independence contract forbids extra
packet shaping.

With `--no-auto-effort`, suppress automatically derived phase/coverage child markers and automatic
header `effort=` fields. Preserve independently explicit markers and routing choices. A forced
whole-run level takes precedence over phase or coverage allocation, including no-suggestion
phases; it is used for all automatically composed child markers.

**Applied-level reporting.** For every dispatch, report the level and its source in the dispatch
commentary, for example `Dispatch: executor — reasoning: medium (phase suggestion)`,
`— reasoning: high (routing default)`, or `— inherited`. Reporting is observational; it never
gates a dispatch.

**Inline phases.** When a phase runs inline (the default):

1. Print `Suggested reasoning: <level> — <reason>` before the phase's first task when the phase
   header carries the line.
2. Automatic effort follows the phase by default; bare `--auto-effort` uses the same policy.
   `--no-auto-effort` neither sets nor clears shared state at entry or exit, and suppresses this
   run's automatic packet contributions. Announce that shared concurrent state can still
   influence effective effort.
3. In default/bare phase-following mode, set the suggested session level through
    `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_effort.py" set --root "$REPO_ROOT" --dir "$CODEOPS_TMPDIR" --reasoning <level>`
   and update it when the phase suggestion changes. Track successful activation locally.
   For a phase without a suggestion, clear this run's preceding contribution if successfully
   made, then inherit; do not invent a level. The forced `--auto-effort=<level>` takes precedence:
   retain it in no-suggestion phases and automatic child markers for the whole run. Do not clear
   a forced request at phase boundaries.
4. Derive local `REPO_ROOT` through the child-only Git environment filter in the
   [canonical hygiene protocol](../../_shared/workspace-hygiene.md), section
   `Repository context for effort commands` (`workspace-hygiene.md#repository-context-for-effort-commands`).
   Announce `Automatic effort requested: <level>`; successful recording is not proof of actual
   application. Use the plugin capability line as applied-mapping evidence; without it,
   application is unknown/unavailable. When `$CODEOPS_TMPDIR` is empty, root discovery fails or
   the helper fails, announce automatic effort unavailable and continue advise-only, with no
   OS-temp fallback. A failed operation does not establish successful activation.

**Division of labor.** The PARENT — never the executor — updates `99-execution-plan.md`
(two-stage marks via `mark`, which also keeps the Progress header current) and the roadmap. The
executor implements task-by-task, runs verify per the Verify-output capture rule, and reports per
task. `mark --state implemented` as the executor reports each implementation; verify (or trust
the executor's verify run and spot-check it); `mark --state done` on pass.

**Blocker path.** On ambiguity, missing packet context, or a failing SPEC test, the executor
stops and returns a blocker report. The parent then runs the zero-ambiguity loop above with the
applicable authority: normal mode or a reserved decision uses STOP → options → user decision →
AR `(runtime)` entry; active auto-design resolves and records an eligible technical decision under
the shared policy. The parent re-dispatches with the enriched packet. An executor never asks the
user directly, widens delegated authority, or guesses.

**Missing-executor guard.** If a named role is unavailable, spawn a generic subagent with the
complete packet or run the phase inline and report why. Dispatch is an optimization — the
protocol's guarantees hold either way.

---


## Deliver plan execution (owner wiring)

**Completion evidence.** After the final verify and plan-end CI closure, exec-plan writes/updates a
`## Delivery verification` section in `05-findings.md` with this exact grammar:

```markdown
## Delivery verification

- final-verify: pass
- verified-head: <40-64 lowercase hex>
- verified-at: <YYYY-MM-DD HH:MM>
- ci-closure: settled|active|red
```

`final-verify` is `pass` or `fail`; `verified-head` is the full code commit SHA verified. `ci-closure`
is the owner protocol's settled/active/red result (settled includes green/timed-out/no-CI/
not-triggered and red-unrelated/red-infrastructure, correlating a fixed red-ours row with its later
green row). No `outcome-pushed` flag is stored. Deliver derives `--outcome-pushed` for `stage` by
comparing the local `codeops/issue-N` HEAD with `codeops_repo.py branch get codeops/issue-N
--repository push` only after worktree/evidence cleanliness is established, true only when the
remote tip equals local HEAD. `stage` also receives `--current-head`, `--worktree-clean`, and
`--evidence-committed`; verification is current only when `verified-head` equals it or is an
ancestor with only ledger-only commits between them (`05-findings.md` under the plan folder and the
resolved plan/feature roadmap file `plans/00-roadmap.md` or
`codeops/features/<feature>/00-roadmap.md`). Malformed/missing evidence is treated as final verify
missing (`exec`), never guessed; all-`[x]` resume re-runs final verify unless the evidence is current
and passing. The plan-end/roadmap update is committed and pushed before `stage` claims done.

**Blocked tasks.** When a deliver question blocks task(s), exec-plan marks them `[!]` with
`Blocked: <short reason>` and reports the task IDs; deliver rewrites the note with `deliver:
Q<n>/AR-<n>` references after `park` allocates IDs. Restoring a resolvable `[!]` task uses the
existing sanctioned hand edit (`[ ]`, drop blocked suffix) — do not add a parser mutation state;
restore only when every `deliver:` reference names a resolved deliver question/AR, otherwise leave
`[!]` and stop `blocked-task`.

**Spec-first red-phase contract.** Recognize a deliver plan Step with `**Red verify**` and tasks
tagged `[spec-author]`/`[red-phase]`. `[spec-author]` tasks author the declared spec from ST-cases
(verified by file/ST coverage); `[red-phase]` tasks are verified by observing the expected failures
from `Red verify` only (a red-phase evidence pass, not a green test run) and record them. Both are
evidence tasks marked complete without committing; the slice's green task runs `Task verify` green,
promotes `[x]`, and commits the spec and implementation together so the full gate never sees a
committed red spec. The deliver plan execution rule in commit-modes.md governs these evidence tasks.

**Candidate batch override.** In a command-line deliver run, the preflight/exec-plan candidate
batch pause is routed through the question tool; in `--auto-commit`, no batch question is asked,
nothing is filed or auto-created, and candidates stay pending in the plan/report ledger and are
listed in the report. The TUI batch remains unchanged.

**Plan-end/CI.** Deliver uses the bounded-watch override in
[ci-watch](../../_shared/ci-watch.md) (wait only an already-running session watcher; otherwise one
status check; `watching` stops `ci-watch-active`) and uses the existing plan-end hooks; no
duplicated CI rules.

**Commit format.** Keep `Refs: #12` / `Refs: owner/repo#N` as the trailer; keep PR-body line
`Refs <issue ref>` distinct; no closing keyword.

**Parking commit override.** While a task is `[~]`/blocked or the worktree has uncommitted `[~]`
leftovers, deliver may commit and push only deliver-owned plan/register/question artifacts; it must
never stage implementation files or mark a task verified, must preserve hooks, and the pushed commit
contains no code change. This is an explicit owner exception to "never commit while `[~]`"; normal
commit gating otherwise stays unchanged.

## Specification-First Task Ordering (NON-NEGOTIABLE)

The ordering `spec tests → red phase → implement → green phase → impl tests → verify` is defined
ONCE in **[../../_shared/spec-first-ordering.md](../../_shared/spec-first-ordering.md)** — read it
before executing the first implementation task. Enforce it exactly as written there: never start
implementation before that feature's spec tests exist and have a recorded red phase, and apply the
immutable-oracle rule — a failing spec test means the implementation is wrong, never the test.

---

## Real-Time Execution Plan Update Mandate (ULTRA-CRITICAL)

`99-execution-plan.md` is the SINGLE SOURCE OF TRUTH for progress and the user's lifeline if a
session ends unexpectedly. Update it after completing EACH task. No exceptions.

### Update-first order (two-stage)

```
Implement task → 🚨 MARK [~] IN THE PLAN → verify → PASS: promote to [x] / FAIL: fix, stays [~] → commit → next task
```

NOT: batch-updating later, updating only at the end, or "maybe update and maybe forget". If the
agent crashes during verify or commit, the plan already reflects exactly how far the work got —
`[~]` says "implemented, verification not yet passed"; `[x]` says "verified complete".

### Update procedure

Record every transition with one call. The `codeops_progress` report for an implemented or
blocked transition (§Progress Reporting) goes in the same step, as a parallel tool call; the
task-verified report follows `mark --state done`, because it carries the counts `mark` prints:

```bash
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_plan.py" mark --plan <plan-dir> --task <id> \
  --state implemented|done|blocked [--note "<short evidence or reason>"]
```

1. On implementation: `--state implemented` (`[ ]` → `[~]`); on verify pass: `--state done`
   (`[~]` → `[x]`); on a blocker: `--state blocked --note "<reason>"` (`[!]`, the visible reason
   the parser requires).
2. `mark` takes the timestamp from the system clock, replaces the task's status suffix, refreshes
   the header Progress counter (only `[x]` counts) and the Last Updated stamp, and prints the
   progress bar. It touches only the counted task line — never fenced or quoted examples — and
   repeating a transition changes nothing. No separate `date`, hand edit, or progress-bar step.
3. A blocked task leaves `[!]` once its blocker is resolved: `--state implemented` when it is
   implemented (then `--state done` on verify pass). To resume it before implementing, restore
   `[ ]` and drop its blocked suffix by hand — the one sanctioned hand edit.
4. The same call serves a legacy (≤3.2.0) plan: its **Master Progress Checklist** lines are the
   plan's counted task lines (its phase sections carry task tables), so `mark` edits exactly them.

Task mark formats (what `mark` writes):

```markdown
- [~] 1.1.1 Task description ⏳ (implemented: YYYY-MM-DD HH:MM)
- [x] 1.1.1 Task description ✅ (completed: YYYY-MM-DD HH:MM)
- [!] 1.1.1 Task description 🚫 (Blocked: <reason>; YYYY-MM-DD HH:MM)
```

### Native progress mirror (visibility aid)

After every `[x]` promotion, show the deterministic progress line required by the per-task loop.
Where the session also provides a plan or goal UI, mirror the current phase's tasks and update their
statuses alongside the Markdown marks. Both displays are convenience layers only —
**`99-execution-plan.md` remains the durable source of truth**. Skip silently when unavailable.

### Task-list format detection (dual-format)

After loading the plan, detect its task-list format — both formats execute identically otherwise:

- A `## 🚨 Master Progress Checklist` section present → **legacy format (≤3.2.0)**: the checklist
  remains the single source of truth. Maintain it exactly as before — if it is missing task
  entries, or the section is absent while phase sections carry task TABLES, reconstruct it from
  the phase/session/task details (`- [ ] X.X.X [desc]`, grouped by phase) before any task
  execution begins.
- No such section AND the phase sections carry task checkboxes → **3.3.0 format**: the phase
  checkbox lists are the single source of truth. Do NOT create a Master Progress Checklist.
- Neither found → STOP (empty plan — see the load table).

Never suggest an upgrade on format grounds (AR-5, plans/plan-token-efficiency).

### Hard gate

Before running verification you MUST have already marked the task `[~]` (via `mark`). Before
committing, proceeding to the next task, ending a session, or presenting a session summary, the
task's final state MUST be recorded truthfully — `[x]` (with timestamp) only if its verify passed,
otherwise still `[~]` — with the progress counter and Last Updated stamp current.

---

## Progress Reporting (fail-soft)

While a plan executes, the agent may report live progress through the `codeops_progress` tool so
the sidebar shows the current run. Reporting is an observability aid only: the Markdown execution
plan remains the single progress source of truth, and a missing tool or a failed call never
blocks, delays, or changes any verify, commit, or plan update — when the tool is unavailable,
execution proceeds silently.

Report at these moments; `plan` is the plan folder name, and every call carries `plan` and
`activity` (absent optional fields are carried by the run state):

| Moment | Report payload |
| ------ | -------------- |
| Run start (start point determined) | `{ plan, phase, task, activity: "implementing" }` |
| Phase start (subsequent phases) | `{ plan, phase, activity: "starting" }` |
| Task implemented (after the `[~]` mark) | `{ plan, task, activity: "implementing" }` |
| Verification (before running verify) | `{ plan, activity: "verifying" }` |
| Task verified (after `[x]` + the progress-bar display) | `{ plan, verified, total, activity: "implementing" }` — counts from that display |
| Blocker (after the `[!]` mark) | `{ plan, activity: "blocked", detail: "<short reason>" }` |
| Delegation (around an executor/reviewer dispatch) | `{ plan, activity: "delegating", detail: "<role>" }` |
| Review step (post-phase quality loop) | `{ plan, activity: "reviewing" }` |
| Waiting (before pausing for an explicit user decision) | `{ plan, activity: "waiting" }` |
| Run done (all tasks complete) | `{ plan, activity: "done" }` |

One call per listed moment, no other calls (noise control); a moment that coincides with a `mark`
transition is reported in the same step as that call. A reporting failure or a host without
the tool never blocks, delays, or changes any step.

---

## Step 3: Session Wrap-Up

1. Complete the current task before stopping.
2. **🚨 First: update `99-execution-plan.md`** with ALL completed tasks (before anything else).
3. Run the verify command (output captured per the Verify-output capture rule).
4. Finish any pending CI watch with one status check of the last pushed code SHA; if the watcher
   is still running, stop it through the host handle and leave the `watching` row. Then write any
   `## Issue closes` ledger rows before the plan-end batch, and show the plan-end issue batch after
   the final verify when the plan is complete (see §CI watch points and §Issue capture points). The
   end-of-plan ledger/docs commit is not watched.
5. Handle the commit per the active commit mode (see [commit-modes.md](commit-modes.md)).
6. Only if this invocation successfully set automatic state (default or explicit), clear before the summary:
   `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_effort.py" clear --root "$REPO_ROOT" --dir "$CODEOPS_TMPDIR"`.
   An opted-out run must not clear at entry or completion. Report clear failure. Shared state is
   not session-owned: the existing unconditional completion clear can remove a newer concurrent
   contribution. Do not describe cleanup as ownership-safe.
7. Report the session summary (must include `Execution Plan Updated: ✅`).
8. **Cleanup:** delete every temporary artifact this session created — verify logs under
   `$CODEOPS_TMPDIR`, scratch directories, temporary diffs — per
   `_shared/workspace-hygiene.md`, and report `Cleanup: done` or name what was kept and why.

### Session Summary Template

```markdown
## Session Complete

**Feature:** [feature-name]
**Execution Plan:** `plans/[feature-name]/99-execution-plan.md`
**Review Independence:** mixed-model | mixed-effort | uniform-effort
**Effort:** <requested>→<applied> (<mapping>)
**File-size verdicts:** <path — verdict (lines)>; … | none

**Completed This Session:**
- [x] Phase X, Task X.X.X: [description]
- [x] Phase X, Task X.X.X: [description]

**Remaining Work:**
- [ ] Phase X, Task X.X.X: [description]
- [ ] Phase Y: [phase description]

**Execution Plan Updated:** ✅ `99-execution-plan.md` reflects all completed work
**Verification:** [Status — e.g., "All tests passing", "Build successful"]
**Commit Mode:** [ask-commit | no-commit | auto-commit]
**Commit:** [hash] / "Committed successfully" / "Uncommitted — user deferred" / "No-commit mode"
Issues: [the protocol's fixed summary line]
CI: [one line per watched commit, or "not watched — no push"]

**To Continue:**
Run `/exec-plan [feature-name]` again in a new session.
```

Omit the `Effort:` line when no level is active; never write `default`. Both lines are disclosure,
never a gate.

---

## Error Handling During Execution

### If verification fails

1. The task's mark stays `[~]` (it was set at implementation time — never promote on a failing
   verify).
2. Fix the failing tests/build (for a failing SPEC test, fix the implementation — never the test).
3. Re-run verification until all checks pass.
4. Only then promote the mark to `[x]`.

**Convergence guard:** after three consecutive failures with the same failure signature (the same
failing tests, compiler errors, or command failure), stop retrying. Classify the blocker as one of:
implementation defect, stale/impossible plan, pre-existing repository failure, or environment/tool
failure. Present evidence and the viable next action to the user. A materially different failure
signature resets the counter; expected red-phase failures do not count.

### If implementation deviates from the plan

A deviation is by definition territory the plan doesn't cover — route it by materiality:

- **Material deviation** (different approach, different files, different behavior than the plan
  specifies): run the Zero-Ambiguity loop above — STOP, present the deviation with options in
  normal mode, or apply active auto-design to an eligible technical choice and escalate a reserved
  choice. Record the authorized resolution in `00-ambiguity-register.md` tagged `(runtime)` and
  update the task description. If it changes artifacts outside the selected plan, obtain approval
  for the exact expanded modification set before editing, then continue.
- **Mechanical correction** (typo'd path, renamed symbol, an import the plan forgot): note it in
  the execution plan and continue — no user round-trip needed.

When unsure which it is, treat it as material.

### If a session is interrupted mid-task

1. Save progress so far.
2. Ensure the task is marked `[~]` with a clear partial-completion note (what is done, what
   remains, what to verify).
3. Do NOT commit the half-done task (the commit gate keys off `[x]`).
4. Resume later by running `/exec-plan [feature-name]` again — Step 1 finds the `[~]` task,
   resumes it first, and re-verifies before promoting.
