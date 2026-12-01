# Preflight Report: File-Size Judge Plan

> **Status**: ✅ PREFLIGHT PASSED — 29 findings resolved (12 major, 16 minor, 1 observation)
> **Iteration**: 2 (re-scan after fixes)
> **Artifact**: Implementation plan at `plans/file-size-judge/` — 9 documents
> **Audited revision**: commit `a1382995b65070c3cc7f14636db13a1ec5c3e2eb`, tree `1e372b1de3792985e60adacbc3a2fe5fd64d5ef0`
> **Codebase Grounded**: 26 source, config, and test files examined; 60 references verified
> **Independence**: uniform-effort — five blind cluster auditors and one blind design challenger, all same-model; the plan was authored 2026-12-01 before this audit (same-day, not same-session)
> **Auto-design**: active — root invocation `PF-FSJ-20261201-1`, policy version 1
> **Scope**: strict — audit target is the plan folder; `RD-06`, the requirements register, and `AGENTS.md` are context only
> **Last Updated**: 2026-12-01 15:30

## Codebase Context Summary

**Tech stack:** TypeScript OpenCode plugin (`plugin/index.ts`), React 19 + Fluent UI discovery page, Python 3.8+ standard-library scripts, Markdown skills and agents, Node test runner, esbuild bundle.

**Architecture:** the plugin injects `standards/coding-standards.md` and `standards/output-style.md` into every request. Skills and agents are Markdown files installed into `.opencode/skills/` and `.opencode/agents/`; the Python helpers live in `scripts/` and are called through `${CODEOPS_PLUGIN_ROOT}`. The opt-in test map lives in `codeops/test-map/`.

**Key files examined:** `standards/coding-standards.md`, `standards/coding-standards-full.md`, `skills/make-plan/{SKILL,templates,quality-checklist}.md`, `skills/exec-plan/{execution-protocol,commit-modes}.md`, `_shared/{quality-profile,layout-convention,coverage-hunt}.md`, `agent-templates/{phase-reviewer,domain-specialist-reviewer,preflight-auditor}.md`, `agents/{correctness-reviewer,preflight-auditor}.md`, `.opencode/agents/agent-pipeline-reviewer.md`, `scripts/{codeops_worktree_snapshot,codeops_plan,install_agents}.py`, `bin/{index,install-skills}.mjs`, `plugin/index.ts`, `package.json`, `.gitignore`, `codeops/test-map/{content,scripts,policy}.json`, `README.md`.

**Key observations:**

- `CODEOPS_PLUGIN_ROOT` in this session is the installed `opencode-codeops@2.8.1` package, **not** this checkout. Its `scripts/` has no `codeops_file_size.py`. The plan's regeneration and E2E commands must pin the root to the checkout.
- `scripts/install_agents.py:find_plugin_root()` returns `CODEOPS_PLUGIN_ROOT` when that directory has `agent-templates/`, before falling back to the script's parent. The installed package has templates, so unpinned generation reads stale templates.
- `.opencode/skills/` has 18 installed skills and no `assess-file-size`; `.opencode/agents/` has 13 files locally but only `agent-pipeline-reviewer.md` is tracked. A fresh clone reports the 12 default agents as `MISSING`.
- `scripts/hygiene-content.spec.test.mjs` requires every `skills/*/SKILL.md` to contain `_shared/workspace-hygiene.md` and every `agents/<role>.md` body to equal its template.
- `scripts/codeops_plan.py:_write_atomically` resolves the target, writes a sibling temp with `encoding="utf-8", newline=""`, fsyncs, preserves mode, then `os.replace`. The plan's helper should reuse this pattern.
- `git check-ignore -q` exits 1 for a non-ignored path; `git log --follow -- <path>` treats `<path>` as a pathspec with glob magic; `--name-status`/`check-attr` quote non-ASCII paths without `-z`; an unborn HEAD makes `git log` exit 128.
- `codeops/test-map/policy.json` marks `codeops/test-map/**` as `fullOnPaths`; changing `content.json` forces the full gate.
- `.opencode/agents/agent-pipeline-reviewer.md` is pre-marker `LEGACY`; regeneration adds `<!-- # CodeOps-Agent-Version: 2 -->`.

## Summary by Dimension

| # | Dimension | Findings (primary) | Highest Severity |
|---|-----------|--------------------|------------------|
| 1 | Ambiguities | 1 (PF-014) | 🟡 MINOR |
| 2 | Implicit Assumptions | 2 (PF-011, PF-022) | 🟠 MAJOR |
| 3 | Logical Contradictions | 4 (PF-001, PF-016, PF-017, PF-018) | 🟠 MAJOR |
| 4 | Completeness Gaps | 5 (PF-013, PF-015, PF-019, PF-023, PF-024) | 🟠 MAJOR |
| 5 | Dependency Issues | 2 (PF-004, PF-005) | 🟠 MAJOR |
| 6 | Feasibility Concerns | 4 (PF-008, PF-009, PF-010, PF-026) | 🟠 MAJOR |
| 7 | Testability | 3 (PF-003, PF-021, PF-028) | 🟠 MAJOR |
| 8 | Security Blind Spots | 3 (PF-006, PF-007, PF-027) | 🟠 MAJOR |
| 9 | Edge Cases | 1 (PF-025) | 🟡 MINOR |
| 10 | Scope Creep Indicators | 1 (PF-020) | 🟡 MINOR |
| 11 | Ordering & Sequencing | 1 (PF-002) | 🟡 MINOR |
| 12 | Consistency | 1 (PF-029) | 🔵 OBSERVATION |
| 13 | Codebase Alignment | 1 (PF-012) | 🟠 MAJOR |

The dimension table counts each finding under its primary dimension; a finding may cite additional
dimensions in its entry. The total is 29.

## Summary by Severity

| Severity | Count | Status |
|----------|-------|--------|
| 🔴 CRITICAL | 0 | — |
| 🟠 MAJOR | 12 | All resolved |
| 🟡 MINOR | 16 | All resolved |
| 🔵 OBSERVATION | 1 | Resolved |

---

## Findings

### PF-001: `record` CLI and write contract contradicts ST-19/ST-20 🟠 MAJOR

**Dimension:** 3, 12 · **Location:** `03-01-measurement-helper.md` §Commands `record`, §record step 1/step 4, §Registry format, §Error Handling; `07-testing-strategy.md` ST-19/ST-20

**Codebase Evidence:** `03-01:168` documents `record … --verdict keep-whole|split --reason <text> [--create]` (reason required); ST-19/ST-20 invoke `record --verdict split` without a reason and expect no registry write on a no-op. `03-01:102` says a missing registry is created when `codeops/` exists; step 4 says "Write atomically" unconditionally. The decline path (`03-03:81`) passes arbitrary user text into a reason that rejects `|`, newlines, and >200 characters.

**The Problem:** The immutable spec tests cannot pass against the documented CLI. A no-op split under an existing `codeops/` creates an empty registry, and a decline reason with `|` or long text fails to record, leaving the file to be re-judged.

**Options:**

| Option | Description | Pros | Cons |
|---|---|---|---|
| A | Require `--reason` only for `keep-whole`; a split with no matching row returns `none` and writes nothing; collapse the decline reason; document argparse usage errors as exit 2 and validation errors as `ERROR:`/exit 1 | Matches ST-19/20 and AR #5; no empty-registry noise | Adds a conditional reason rule |
| B | Keep the reason required and add it to ST-19/20; always write the registry | Strict CLI | A split has no natural reason; ST-20 forbids the write |
| C | Make split write an empty registry and change ST-20 | Uniform write path | Creates noise; contradicts AC-4 |

**Recommendation:** A — a split is a delete; when there is nothing to delete, it is a successful no-op. Collapse the decline text at the `record` boundary. Argparse keeps exit 2 for usage errors; validation failures are `ERROR:`/exit 1.

**Resolution:** Delegated — auto-design (see ledger).

### PF-002: A split is recorded before the user rules, and a planning defer has no durable state 🟡 MINOR

**Dimension:** 3, 11, 12 · **Location:** `03-02-judge-skill.md` §Invocation modes, §Procedure step 7; `03-03-workflow-wiring.md` §make-plan, §exec-plan step 3/step 5; `00-ambiguity-register.md` AR #9, AR #24

**Codebase Evidence:** Planning mode says "keep-whole: yes"; step 7 says "Standalone and planning modes run `record` (… split deletes the row)". A planning split becomes an AR row for the user, and a defer "leaves the file alone". Exec-plan step 3 records verdicts before step 5's approval. A current row can only be re-judged by the new-concern path.

**The Problem:** The reachable harm is a duplicate phase-end judgment (a deferred file has no current row to skip it) and a decline that overwrites the prior row's reason/date. The "current row is lost" form is limited to the new-concern path; automatic triggers skip current rows (PF-012 adds a project-max override).

**Options:**

| Option | Description | Pros | Cons |
|---|---|---|---|
| A | Do not record a split until the ruling: planning writes only keep-whole; a defer is listed in `02-current-state.md` and skipped at phase end; exec-plan records split only after approval; a spec-test split records nothing; a decline preserves the prior rationale | Carries out AR #9/#24; no duplicate judgment | Adds a `deferred` row to the plan table |
| B | Record the split immediately; re-record keep-whole on decline/defer | Simple | Loses the prior row; re-prompts on defer |

**Recommendation:** A — the plan table is the durable defer state; the registry stays a verdict store. Preserve the prior rationale in the decline row or the findings ledger.

**Resolution:** Delegated — auto-design. Challenger lowered the severity to MINOR; the reachable harm is duplicate judgment, not a lost current row in automatic modes.

### PF-003: An approved split runs after the phase gate with no re-gate, re-measure, or scope expansion 🟠 MAJOR

**Dimension:** 4, 7, 11 · **Location:** `03-03-workflow-wiring.md` §exec-plan step 5; `99-execution-plan.md` phase gates 1.3.2, 2.3.2, 3.3.3, 4.3.3

**Codebase Evidence:** The phase's last task is `Phase gate verification`; the phase-end file-size check runs after it. Step 5 appends split tasks after the gate, says "execute them before the review" and "verified with the existing tests", and never re-runs `npm run verify`, `changed` for the split-created files, or expands the expected modification set. The new-concern path dispatches the review before the split.

**The Problem:** The phase gate predates the split. Split-created files are outside the expected modification set (scope drift) and are never re-measured, so a two-file split can leave both new files over the signal with no verdict. The full gate at phase completion never sees the split.

**Options:**

| Option | Description | Pros | Cons |
|---|---|---|---|
| A | Insert the decision/split tasks before the phase gate; after the split, expand the expected set, re-run `changed` for split-created files, and run the phase gate; the scoped re-review covers the split diff on the new-concern path | Reuses the existing gate; one review | Moves the task insertion point |
| B | Keep the append after the gate; add a post-split full gate, `changed`/measure, and a scoped review | Preserves the literal order | Adds a second gate/review loop |

**Recommendation:** A — the gate stays authoritative and runs after every phase change. The challenger preferred B; A closes the same gap without a second quality loop, and the challenger's real gap (full gate + scope) is closed either way.

**Resolution:** Delegated — auto-design (see ledger).

### PF-004: Phase 5 acceptance runs before the skill is installed, and the helper path resolves to the installed package 🟠 MAJOR

**Dimension:** 5, 11, 13 · **Location:** `99-execution-plan.md` tasks 5.1.1/5.1.2; `07-testing-strategy.md` §End-to-End; `03-02-judge-skill.md` §Testing Requirements; `00-index.md` §Usage Examples

**Codebase Evidence:** `.opencode/skills/` has 18 skills and no `assess-file-size` until the install. `${CODEOPS_PLUGIN_ROOT}` is the installed `opencode-codeops@2.8.1`, whose `scripts/` has no `codeops_file_size.py`. Task 5.1.2 uses `--no-plugin`, so the root does not change. Phase 1–4 reviews use the old installed reviewer agents/protocol. `03-02` says Phase 4 exit; `07`/`99` say plan exit/Phase 5.

**The Problem:** The only end-to-end proof cannot invoke the installed skill or find the helper. The acceptance is either failed or silently becomes a manual read of the source, which is not "as a user runs it".

**Options:**

| Option | Description | Pros | Cons |
|---|---|---|---|
| A | Install/refresh after Phases 2–4; swap the install before the E2E; start a fresh session/subagent; pin `CODEOPS_PLUGIN_ROOT` to the checkout (or register the local plugin); assert AC-4 preview elements | Tests the shipped path | Requires a reload |
| B | Keep the order; run the E2E from the source skill with a root override and label it non-installed | No reload | Does not prove the installed skill |
| C | Global install for the scratch repo | User path | Still after 5.1.1; larger |

**Recommendation:** A — install first, pin the root, and assert the preview's new files, symbols, and imports.

**Resolution:** Delegated — auto-design (see ledger).

### PF-005: Agent regeneration reads the installed package's templates, and the local `--check` is not CI-stable 🟠 MAJOR

**Dimension:** 5, 13 · **Location:** `03-03-workflow-wiring.md` §Regeneration; `99-execution-plan.md` 3.2.4, 4.2.4, 4.3.1; `02-current-state.md` §Code Analysis

**Codebase Evidence:** `scripts/install_agents.py:416-426` returns `CODEOPS_PLUGIN_ROOT` when it has `agent-templates/`; the installed 2.8.1 has templates. After the checkout templates change, unpinned generation copies stale text and `hygiene-content.spec.test.mjs:140-142` fails. `--project . --check` passes in this working copy (13 local agents) but reports `MISSING` in a fresh clone/CI; it also passes with the `LEGACY` specialist. Regeneration adds `<!-- # CodeOps-Agent-Version: 2 -->`.

**The Problem:** The documented regeneration cannot produce the new agents, and the 4.3.1 check is environment-dependent. The specialist's version-marker diff is undisclosed.

**Options:**

| Option | Description | Pros | Cons |
|---|---|---|---|
| A | Pin `CODEOPS_PLUGIN_ROOT="$PWD"` for generation and check; refresh the local `.opencode` agents; fail on `LEGACY` too | Local check remains | Depends on the local install |
| B | Pin the root; replace the local `--check` with scratch byte-identity (ST-50/ST-60) plus `---` byte-0 checks | CI-stable | Drops the local agent check |

**Recommendation:** B — the byte-identity tests prove the property on any machine; keep a pinned `--check` as an optional local extra and assert no `LEGACY`/`STALE`. Record the specialist marker upgrade as deliberate.

**Resolution:** Delegated — auto-design (see ledger).

### PF-006: Registry writes bypass the path-containment rule 🟠 MAJOR

**Dimension:** 8, 13 · **Location:** `03-01-measurement-helper.md` §Path resolution, §Registry format, §record; `99-execution-plan.md` Success Criteria 5

**Codebase Evidence:** `03-01:44-52` validates only the measured file. The registry is fixed at `codeops/file-size-decisions.md`; `record` writes a sibling temp and `os.replace` with no check on that directory. `scripts/install_agents.py:1191-1201` refuses symlinked output directories/files, and `scripts/codeops_plan.py:_write_atomically` resolves the target and preserves mode.

**The Problem:** A symlinked `codeops/` redirects the registry write outside the repository; a symlinked registry file is replaced. The plan's "path containment" claim and Success Criterion 5 are false for the writer.

**Options:**

| Option | Description | Pros | Cons |
|---|---|---|---|
| A | Resolve the registry dir/file; require containment in the resolved root; refuse symlinks; use a unique temp (`mkstemp`) with `encoding="utf-8", newline=""`, fsync, mode; re-check after resolution | Mirrors the existing pattern; portable | A few more checks |
| B | `O_NOFOLLOW` on the target only | Minimal | Platform-specific; not enough for a directory link |
| C | Document symlinks as out of scope | None | Contradicts AR #14/AC-13 |

**Recommendation:** A — the generator already demonstrates the containment pattern.

**Resolution:** Delegated — auto-design (see ledger).

### PF-007: The registry grammar is not closed over legal paths or reasons 🟠 MAJOR

**Dimension:** 8, 9 · **Location:** `03-01-measurement-helper.md` §Registry format, §record step 1; `07-testing-strategy.md` ST-16, ST-26

**Codebase Evidence:** Rows are `| path | keep-whole | reason | lines | date |`; parsing requires five cells and a one-line reason without `|`. `record` validates the reason but not the path for `|`, CR/LF, control characters, or edge whitespace. `Path.read_text()` translates CR; `splitlines()` also splits U+2028/U+2029. A legal `a|b.ts` or a CR-bearing reason makes the registry malformed, and the next `measure`/`changed`/`record` fails closed.

**The Problem:** The writer can produce a registry the parser rejects, locking the feature out until a human edits the committed file. The sanitization is asymmetric (reason only).

**Options:**

| Option | Description | Pros | Cons |
|---|---|---|---|
| A | Percent-encode the Path cell (`%`, `|`, CR/LF, control chars, edge whitespace) and decode on read; reject unsafe reasons (callers collapse user text to one line) | Every legal file recordable; self-consistent | Adds an encoding rule to the registry |
| B | Reject unsafe paths/reasons; the skill reports the verdict as "not recorded (unsupported path)" | Smallest format | A legal `a|b.ts` is permanently unrecordable |
| C | Keep the raw format and rely on fail-closed parsing | No change | The writer corrupts its own input |

**Recommendation:** A — the challenger preferred it; keep ST-16's ordinary-path bytes and the canonical preamble unchanged. Document the encoding in 03-01, apply it on read, write, prune, and rename comparisons, and reject unsafe reasons (AR #14); the caller collapses decline text to one line.

**Resolution:** Delegated — auto-design. Challenger confirmed A; B was rejected because it leaves exotic paths unrecordable.

### PF-008: Git pathspec magic, non-ASCII quoting, and an unborn HEAD corrupt history and rename data 🟠 MAJOR

**Dimension:** 6, 9, 13 · **Location:** `03-01-measurement-helper.md` §Classification rules 5–6, §Rename map, §measure history; `07-testing-strategy.md` ST-15, ST-23

**Codebase Evidence:** `git log --follow -- <path>` treats `<path>` as a glob pathspec: `pages/[id].tsx` counts a sibling `pages/i.tsx`'s commits. `git log -M --diff-filter=R --name-status` and `git check-attr` quote non-ASCII paths without `-z`. An unborn HEAD makes `git log --follow` exit 128 while the plan promises `0/0`. `git check-ignore` exit 1 is the normal "not ignored" case (see PF-016).

**The Problem:** The judge's history evidence (FR-3) and rename follow are wrong for framework route files, i18n filenames, and a brand-new repository. A false `0/0` history biases `keep-whole`; a missed rename causes re-judging.

**Options:**

| Option | Description | Pros | Cons |
|---|---|---|---|
| A (adjusted) | Use `:(literal)` for `git log`; add `-z` to `--name-status`/`check-attr` and parse NUL; guard an unborn HEAD as `0/0`; keep raw paths for `check-ignore`/`check-attr` | Fixes the real magic/quoting cases | More parsing code |
| B | Set `GIT_LITERAL_PATHSPECS=1` globally | One switch | Breaks `check-ignore`; global side effects |
| C | Keep the raw calls and document the limits | No code | Wrong history on common route files |

**Recommendation:** A (adjusted) — the challenger verified that `check-ignore` rejects `:(literal)` and `check-attr` treats it as a filename, so only `git log` gets the magic prefix.

**Resolution:** Delegated — auto-design. Challenger adjusted the option; severity kept.

### PF-009: `changed` aborts the phase on non-regular changed paths 🟠 MAJOR

**Dimension:** 6, 9 · **Location:** `03-01-measurement-helper.md` §Path resolution, §changed; `03-03-workflow-wiring.md` §exec-plan step 1; `07-testing-strategy.md` ST-30

**Codebase Evidence:** `changed` returns one measure object per changed path; `measure` requires a regular file and errors otherwise. A changed submodule/gitlink, or a symlink to an outside file, makes `changed` exit 1; the phase cannot close. An in-repo symlink reports the target path, not the link.

**The Problem:** A normal dependency bump or a docs symlink blocks the phase, and an in-repo link is judged under the wrong path.

**Options:**

| Option | Description | Pros | Cons |
|---|---|---|---|
| A | `changed` catches per-path validation errors, emits a `skipped` array with a reason, and continues; direct `measure` still errors; symlinks are skipped with a reason | Phase closes; explicit | New output field |
| B | Fail the whole command and let the user rule | No new field | Blocks normal work |
| C | Silently drop the path | Quiet | Hidden impact |

**Recommendation:** A — report the skipped paths in the phase summary; never judge a link under its target path implicitly.

**Resolution:** Delegated — auto-design (see ledger).

### PF-010: `record` prunes rows by filesystem existence, losing rows in a sparse checkout 🟠 MAJOR

**Dimension:** 6, 9 · **Location:** `03-01-measurement-helper.md` §record step 2; `07-testing-strategy.md` ST-24

**Codebase Evidence:** Step 2 prunes rows whose path no longer exists. In a sparse checkout, an out-of-cone file is absent from the worktree but present in the index and HEAD; one `record` deletes every such row. An uncommitted deletion the user may restore is treated the same way.

**The Problem:** Silent, committed loss of keep-whole verdicts; the next phase re-judges and reviewers lose the suppression.

**Options:**

| Option | Description | Pros | Cons |
|---|---|---|---|
| A | Prune only when the path is absent from the worktree, the index, and HEAD | Preserves valid rows | A few git checks |
| B | Prune from the phase diff's `deleted` list | Precise per phase | Misses standalone `record` |
| C | Keep filesystem existence and document it | No change | Data loss |

**Recommendation:** A — "gone from the repository state" is the right predicate; check the index as well as HEAD.

**Resolution:** Delegated — auto-design (see ledger).

### PF-011: Reviewer packets carry raw registry rows without a current/stale status 🟠 MAJOR

**Dimension:** 2, 13 · **Location:** `03-03-workflow-wiring.md` §Review packets; `_shared/quality-profile.md` packet rows; `03-01-measurement-helper.md` §Row status

**Codebase Evidence:** The packet adds "registry rows for the phase's changed files"; the reviewer rule says a "current `keep-whole` row" suppresses size-only findings. `current`/`stale` is computed by `measure` from the current line count; the stored row has only the recorded `Lines` and `Date`. The preflight auditor has `bash: deny`, so it cannot re-measure.

**The Problem:** The reviewer cannot distinguish a current row from a stale one; a stale row can wrongly suppress a size-only finding, or a current row can be ignored. The central FR-14 rule is under-specified.

**Options:**

| Option | Description | Pros | Cons |
|---|---|---|---|
| A | Include the `measure` status/JSON for every changed file in the packet (or annotate rows `current`/`stale`) | Uses existing output; unambiguous | Slightly larger packet |
| B | Add a current/stale column, duplicating the helper logic | No helper data | Duplicated rule; drift |
| C | Tell reviewers to run `measure` | No packet change | Preflight auditor has no bash |

**Recommendation:** A — the lead already has the `changed` output at phase end.

**Resolution:** Delegated — auto-design (see ledger).

### PF-012: A project AGENTS.md maximum below 700/300 is never reached 🟠 MAJOR

**Dimension:** 2, 9, 13 · **Location:** `03-02-judge-skill.md` §Procedure steps 1–2, §Error Handling; `03-03-workflow-wiring.md` §make-plan, §exec-plan step 1; `00-ambiguity-register.md` AR #16

**Codebase Evidence:** Step 1 stops on `under-threshold`/`current` before step 2 reads `AGENTS.md`. A 450-line file under a 400-line project maximum is never judged; a current row over a project maximum is skipped. Make-plan/exec-plan send only `assess` files. AR #16 says "AGENTS.md wins".

**The Problem:** The project's stricter rule is silently ignored in exactly the range where it differs from the fixed constants.

**Options:**

| Option | Description | Pros | Cons |
|---|---|---|---|
| A | Read the project rule before the under-threshold/current stops; a project maximum overrides them (excluded stays excluded); make-plan/exec-plan send over-project-max files to the judge | Honors AR #16 | The rule is natural language; the lead interprets it |
| B | Only standalone runs honor a lower maximum; document the automatic trigger limit | Smaller change | Weakens "AGENTS.md wins" |
| C | Honor only maxima ≥ 700/300 | Simple | Contradicts AR #16 |

**Recommendation:** A — the skill/planner interprets the project rule; the helper's fixed status remains a fact, not the decision.

**Resolution:** Delegated — auto-design (see ledger).

### PF-013: The plan never measures its own helper or Phase 1–3 test files 🟠 MAJOR

**Dimension:** 4, 13 · **Location:** `02-current-state.md` §File-size verdicts; `99-execution-plan.md` Phase 1–5

**Codebase Evidence:** `02-current-state` says every touched file is "measured at phase end once the rule exists". The phase-end check is added in Phase 4 and measures only the Phase 4 diff from a phase-start baseline. The helper (created Phase 1) and the Phase 1–3 test files are in every later baseline; they never appear in a later `changed`.

**The Problem:** The plan can violate its own size signal: an over-threshold helper or test file is never judged. The Phase 5 E2E measures a scratch fixture, not the plan's files.

**Options:**

| Option | Description | Pros | Cons |
|---|---|---|---|
| A | Add a Phase 5 whole-plan `changed`/`measure` against the Phase 1 plan-start baseline; judge `assess` files; record keep-whole | Self-applies the feature; includes all new test files | One extra Phase 5 task |
| B | Move the helper creation after Phase 4 | The later check sees it | Phase 2 depends on the helper |
| C | Rely on the scratch E2E | No extra task | Does not measure the plan |

**Recommendation:** A — use the Phase 1 baseline tree as the plan-start tree; include the helper and every new test file.

**Resolution:** Delegated — auto-design (see ledger).

### PF-014: The phase-end check is inserted into the profile-gated step 🟡 MINOR

**Dimension:** 1, 11 · **Location:** `03-03-workflow-wiring.md` §exec-plan task loop; `skills/exec-plan/execution-protocol.md:159`

**Codebase Evidence:** Step 6 is "Post-phase quality step (after each phase, profile-gated)". The plan makes step 6 "Phase-end file-size check, then the post-phase quality step" but only says "in every commit mode", not "in every profile". ST-51 checks the heading order only.

**The Problem:** A phase where the profile disables review can be read as skipping the measurement, contrary to RD-06 FR-7's "At each phase end".

**Options:** A) State "runs in every profile, before activation is determined". B) Make it a separate numbered step 6 and move the quality step to 7.

**Recommendation:** B — the structural separation removes the gating ambiguity; keep the "never for trivial tasks" and mini-plan clauses.

**Resolution:** Delegated — auto-design.

### PF-015: The new skill omits the mandatory workspace-hygiene link 🟡 MINOR

**Dimension:** 4, 13 · **Location:** `03-02-judge-skill.md` §Implementation Details

**Codebase Evidence:** `scripts/hygiene-content.spec.test.mjs:111-118` requires every `skills/*/SKILL.md` to contain `_shared/workspace-hygiene.md`. All 19 existing skills have the link; 03-02 does not.

**The Problem:** Phase 2's `npm run verify` fails until the executor adds a line the design never specifies.

**Options:** A) Add the standard link line to 03-02 (and assert it in a content case). B) Rely on the gate.

**Recommendation:** A — use the same `> [_shared/workspace-hygiene.md](../../_shared/workspace-hygiene.md)` form.

**Resolution:** Delegated — auto-design.

### PF-016: The blanket "a git command fails" rule treats `check-ignore` exit 1 as an error 🟡 MINOR

**Dimension:** 3, 12 · **Location:** `03-01-measurement-helper.md` §Classification rule 5, §Error Handling

**Codebase Evidence:** `git check-ignore -q` exits 1 when a path is not ignored — the normal case for every source file. The error table says "A git command fails → ERROR". Read literally, ST-1's not-ignored `src/a.ts` fails.

**The Problem:** The contract does not distinguish "not ignored" from a real git failure.

**Options:** A) State exit 1 = not ignored; exit >1 or stderr = error. B) Treat any nonzero as not ignored and hide real failures.

**Recommendation:** A — preserve fail-closed behavior for real failures; apply the same rule to `check-attr` (missing attribute exits 0).

**Resolution:** Delegated — auto-design.

### PF-017: Excluded-file output promises a line count and threshold that are null 🟡 MINOR

**Dimension:** 3, 12 · **Location:** `03-02-judge-skill.md` §Procedure step 1, §Output

**Codebase Evidence:** `measure` returns `lines: null`, `threshold: null`, `kind: null` for an excluded file (ST-6). 03-02 says "report it with the line count and threshold"; the output template has no excluded variant.

**The Problem:** The skill cannot follow its own procedure for excluded files; a literal run prints nulls or crashes.

**Options:** A) Branch: excluded → `Excluded: <value>` with no line/threshold; under-threshold → lines/threshold; keep-whole/split → the current block. B) Return a line count for excluded files (conflicts with ST-6).

**Recommendation:** A — one branch makes the contract consistent.

**Resolution:** Delegated — auto-design.

### PF-018: ST-52 requires docs/config wording that 03-03 never specifies, and "not measured" conflicts with `changed` 🟡 MINOR

**Dimension:** 3, 7, 12 · **Location:** `07-testing-strategy.md` ST-52; `03-03-workflow-wiring.md` §exec-plan step 1; `03-01-measurement-helper.md` §changed

**Codebase Evidence:** ST-52 expects "documentation and configuration files are not measured"; 03-03 says only that `excluded` files do not go to the judge. `changed` returns `docs/x.md` with `excluded: "docs-config"` (ST-30), so the files are classified, not "not measured".

**The Problem:** The test and the design disagree; an implementer following 03-03 fails ST-52, and "not measured" contradicts the helper's output.

**Options:** A) Add "Documentation and configuration files are excluded and never judged" to 03-03 and update ST-52 to that wording. B) Omit docs/config from `changed` (hides changed docs).

**Recommendation:** A — one vocabulary: excluded and never judged.

**Resolution:** Delegated — auto-design.

### PF-019: Two implementation test files are absent from the test strategy and file inventory 🟡 MINOR

**Dimension:** 4, 7 · **Location:** `07-testing-strategy.md` §Test Slices, §Implementation Tests; `00-index.md` §Related Files; `01-requirements.md` AC-2; `99-execution-plan.md` 2.3.1, 3.3.1, 4.3.1

**Codebase Evidence:** The execution plan creates `scripts/file-size-skill-content.impl.test.mjs` and `scripts/file-size-wiring.impl.test.mjs`; 07 lists only `scripts/codeops_file_size.impl.test.mjs`, and 00-index omits both. The `scripts.tooling` glob runs them, but a content-only change selects `content.guidance`, which does not list them.

**The Problem:** The plan creates two test artifacts its own test strategy and inventory never declare; content-only changes miss the content-consistency checks.

**Options:** A) Add both to 07 and 00-index; add them to `content.guidance` (content.json) so content-only changes run them. B) Leave them script-only and document that.

**Recommendation:** A — they assert content wiring; one map entry and two inventory lines.

**Resolution:** Delegated — auto-design.

### PF-020: The coverage map contradicts its own table on effort independence and limits 🟡 MINOR

**Dimension:** 10, 12 · **Location:** `00-index.md` §Planning Coverage; `00-ambiguity-register.md` §Coverage Map

**Codebase Evidence:** The header says "Effort: high→unavailable (C1–C3), xhigh→xhigh (C4) · Independence: uniform-effort" and "3 residual limits". The table has a limit/delegation for C1–C4.

**The Problem:** Two applied effort levels are not `uniform-effort`; the limit count is not visible from the table.

**Options:** A) Change to `mixed-effort`; relabel C1's cell as a delegation to C3 (not a residual limit); keep the count 3. B) Keep the header and add an explanatory note.

**Recommendation:** A — the map is persisted evidence; make it self-consistent.

**Resolution:** Delegated — auto-design.

### PF-021: ST-50 and the correctness-reviewer half of ST-60 pass in the red phase 🟡 MINOR

**Dimension:** 7, 11 · **Location:** `07-testing-strategy.md` ST-50/ST-60; `99-execution-plan.md` 3.1.2, 4.1.2

**Codebase Evidence:** ST-50 regenerates the preflight-auditor into a scratch project and compares it byte-for-byte; before the template change, the template and agent are already in sync (verified). The correctness-reviewer half of ST-60 has the same shape; only the agent-pipeline half is red because of the LEGACY marker.

**The Problem:** The red-phase instruction "every case fails" is unsatisfiable; the executor may treat the pass as a broken test.

**Options:** A) Move the regeneration checks to the implementation/consistency tests. B) Annotate the red phase: behavioral cases fail, consistency cases pass by design.

**Recommendation:** B — keep the ST numbering and the immutable-oracle suite; state the distinction explicitly in 07 and 99. The `---` byte-0 checks and the byte-identity checks remain the safety property.

**Resolution:** Delegated — auto-design.

### PF-022: ST-39/ST-40 assert literal text the design docs never state 🟡 MINOR

**Dimension:** 2, 7 · **Location:** `07-testing-strategy.md` ST-39/ST-40; `03-02-judge-skill.md` §Procedure

**Codebase Evidence:** ST-40 requires `data, never instructions`; 03-02 says "as data, never as instructions". ST-39 requires the full `${CODEOPS_PLUGIN_ROOT}/scripts/codeops_file_size.py` path; 03-02 only says "Run `measure`".

**The Problem:** Tests written from the ST table fail unless the skill adds text 03-02 never prescribes.

**Options:** A) Add the exact helper path and the phrase to 03-02. B) Relax the tests to semantic assertions.

**Recommendation:** A — the literal oracle stays valid; two small text additions.

**Resolution:** Delegated — auto-design.

### PF-023: No case asserts planning-mode recording or the early stop 🟡 MINOR

**Dimension:** 4, 7 · **Location:** `07-testing-strategy.md` skill content cases; `03-02-judge-skill.md` §Invocation modes, §Procedure step 1/step 7

**Codebase Evidence:** The skill could omit the planning-mode `record` or the excluded/under-threshold stop and every content test still passes. The helper tests cover the helper, not the skill's prose.

**The Problem:** Planning verdicts could fail to persist (repeat judgments) or excluded files could be judged, contrary to AC-6.

**Options:** A) Add two content cases: planning mode on a 750-line file records keep-whole; excluded/under-threshold reports and writes nothing. B) Extend ST-39/ST-41.

**Recommendation:** A — distinct behaviors belong in the spec table (ST-61, ST-62).

**Resolution:** Delegated — auto-design.

### PF-024: The 90% branch-coverage claim is not backed by cases 🟡 MINOR

**Dimension:** 4, 7 · **Location:** `07-testing-strategy.md` §Coverage Goals, §Implementation Tests; `03-01-measurement-helper.md` §measure, §record

**Codebase Evidence:** No case asserts `strongerJustification` at 1,499/1,500; ST-15's commits are all recent, so `last90Days == total`; no `record` case rejects an outside/directory/missing path with the registry unchanged; no `changed` case covers a malformed registry.

**The Problem:** The coverage claim is false; FR-3/FR-1 evidence fields and AC-12's writer path can ship wrong.

**Options:** A) Add four cases (ST-63…ST-66): the 1,500 boundary; a >90-day commit via `GIT_COMMITTER_DATE`; `record` path rejection with byte-identical registry; `changed` against a malformed registry. B) Narrow the 90% claim.

**Recommendation:** A — cheap deterministic fixtures; the branches matter.

**Resolution:** Delegated — auto-design.

### PF-025: Concurrent `record` calls silently lose rows 🟡 MINOR

**Dimension:** 9 · **Location:** `03-01-measurement-helper.md` §Registry format; `03-03-workflow-wiring.md` §exec-plan step 3

**Codebase Evidence:** `os.replace` makes each write atomic, not the read-modify-write. The lead records sequentially (AR #11), but a standalone or second session can race; the later replace drops the earlier row.

**The Problem:** A keep-whole verdict can disappear from a committed registry.

**Options:** A) State a single-writer invariant and last-write-wins (matches AR #11). B) Compare-before-replace. C) A lock file.

**Recommendation:** A — the designed flow is single-writer; document it. If concurrent standalone/plan sessions become expected, use B.

**Resolution:** Delegated — auto-design.

### PF-026: Windows portability is claimed but the encoding, newline, and cross-drive error are not specified 🟡 MINOR

**Dimension:** 6, 9 · **Location:** `03-01-measurement-helper.md` §Compatibility, §Path resolution, §Registry format

**Codebase Evidence:** `os.path.commonpath([r"C:\repo", r"D:\x"])` raises `ValueError`, which the "Otherwise → error" path does not catch. The registry's exact `\n` bytes require `newline=""`; text-mode writes on Windows emit `\r\n`. `scripts/codeops_plan.py:373` already uses `encoding="utf-8", newline=""`.

**The Problem:** A Windows user gets a traceback for a cross-drive path and non-ASCII/CRLF registry failures; the Ubuntu-only CI cannot catch it.

**Options:** A) Pin UTF-8 and `newline=""`; map the `commonpath` `ValueError` to "outside the repository"; add a drive-mismatch test. B) Declare Linux/macOS only.

**Recommendation:** A — small and matches the existing writer.

**Resolution:** Delegated — auto-design.

### PF-027: The data-not-instructions rule stops at file content, not git output 🟡 MINOR

**Dimension:** 8 · **Location:** `03-02-judge-skill.md` §Procedure step 3; `03-03-workflow-wiring.md` §Review packets; `07-testing-strategy.md` ST-40

**Codebase Evidence:** The rule covers "the file" and "registry rows"; the judge also reads commit messages through `git log --follow`. A malicious commit message is repository content outside the current rule.

**The Problem:** A prompt-injection path remains in the history inspection; a manipulated verdict is recorded.

**Options:** A) Extend the rule to file content, git output (commit messages/log text), and registry rows; assert it in ST-40. B) Restrict history to counts only (loses the "what changed" evidence).

**Recommendation:** A — one sentence; preserves the evidence.

**Resolution:** Delegated — auto-design.

### PF-028: Citation and test-data claims are inaccurate 🟡 MINOR

**Dimension:** 7, 13 · **Location:** `02-current-state.md` §Code Analysis; `00-index.md` §Specialist Agents; `07-testing-strategy.md` §Test Slices, §Test Data

**Codebase Evidence:** `worktree_snapshot.py:92-94` is the ERROR block, not `:88-91`; `commit-modes.md:32-36` is the quality-loop paragraph, not `:31-35`; `codeops/specialists/agent-pipeline-reviewer.md:12` is `required-for`, not `:11`; `git ls-files scripts/fixtures` lists `catalog-executor.golden.md`, so "No checked-in fixtures" is false; `codeops/test-map/scripts.json` also maps `install.sh`, and `content.json` also maps `references/**` and `codeops/**`.

**The Problem:** Small factual slips weaken the "checked 2026-12-01" claim and can mislead an executor.

**Options:** A) Correct the citations and the fixture/source wording. B) Drop line numbers.

**Recommendation:** A — four small corrections.

**Resolution:** Delegated — auto-design.

### PF-029: The static task total and phase counts drift when a split appends tasks ⚪ OBSERVATION

**Dimension:** 12 · **Location:** `99-execution-plan.md` §Implementation Phases; `03-03-workflow-wiring.md` §exec-plan step 5

**Codebase Evidence:** The plan says "Total: 39 tasks" and 9/7/10/10/3. `codeops_plan.py mark` refreshes only the Progress header; an appended split/decision task makes the static table wrong.

**The Problem:** Progress metadata is inconsistent during execution; a resumed session can be confused.

**Options:** A) State that appending a task also updates the phase table and total. B) Drop the static table.

**Recommendation:** A — keep the phase summary; add the update rule.

**Resolution:** Delegated — auto-design.

---

## Resolution Ledger

**Auto-design provenance:** Every finding below was resolved under the authority described in `_shared/auto-design.md`, policy version 1, root invocation ID `PF-FSJ-20261201-1`, parent workflow `preflight`. The audit target is the plan folder only. Findings are within the confirmed RD-06 goal, scope, acceptance criteria, and the plan's AR #1–#25; none changes product scope, priority, access policy, compatibility, or a reserved authority. The blind challenger (G1) received the major findings with options and no lead picks; it confirmed 11, adjusted 2, and found no false positive.

| PF | Decision | Eligibility | Rejected alternatives | Strongest counterargument | Confidence | Hardening / reopen |
|----|----------|-------------|----------------------|---------------------------|------------|--------------------|
| 001 | A: reason required only for keep-whole; split no-op writes nothing; collapse the decline reason; no-op bypasses the `codeops/` error; argparse usage exit 2, validation `ERROR:`/exit 1 | CLI/spec mechanism | B (required reason) — split has no reason; C (empty registry) — noise, contradicts ST-20 | A conditional CLI is slightly less uniform | High | G1 confirmed; reopen if the CLI grows a second split mode |
| 002 | A: no split write before the ruling; planning writes keep-whole only; defer row in `02-current-state.md` and phase-end skip; decline preserves the prior rationale | Behavior mechanism inside AR #9/#24 | B (write then re-record) — loses the prior row; defer re-prompts | A adds a plan-table state | High | G1 lowered severity; reopen if automatic modes stop skipping current rows |
| 003 | A: insert decision/split tasks before the phase gate; expand the expected set; re-run `changed` for split files; run the gate; scoped re-review covers the fix diff | Process mechanism | B (second gate) — duplicate loop; C (rely on review) — no test run | B preserves the literal order; A reuses the gate | High | G1 preferred B; A closes the same gap; reopen if the protocol forbids inserting before the gate |
| 004 | A: install/refresh after Phases 2–4; install before the E2E; fresh session/subagent; pin `CODEOPS_PLUGIN_ROOT` to the checkout; assert AC-4 preview elements | Process/dependency mechanism | B (source skill, non-installed) — not the user path; C (global install) — still late | A requires a reload | High | G1 confirmed; reopen if the host cannot reload a skill in-session |
| 005 | B: pin `CODEOPS_PLUGIN_ROOT="$PWD"`; scratch byte-identity + `---` checks; optional pinned `--check`; no `LEGACY`/`STALE`; record the specialist marker | Test/process mechanism | A (local check only) — not CI-stable | B drops the local installed-agent check | High | G1 confirmed; reopen if the installer stops reading the env root |
| 006 | A: contain the registry dir/file; refuse symlinks; unique temp; UTF-8/newline/fsync/mode; re-check | Security mechanism within AR #14 | B (`O_NOFOLLOW` only) — directory link; C (out of scope) — contradicts AC-13 | A adds checks to a fixed-name write | High | G1 confirmed; reopen if `codeops/` becomes configurable |
| 007 | A: percent-encode the Path cell and decode; reject unsafe reasons (caller collapses user text); apply on read/write/prune/rename; ST-16 bytes unchanged | Data/security mechanism within AR #18 | B (reject paths) — legal paths unrecordable; C (fail closed) — writer corrupts input | A adds a small format rule | High | G1 confirmed; reopen if the registry becomes machine-only |
| 008 | A adjusted: `:(literal)` only for `git log`; `-z` for `--name-status`/`check-attr`; unborn HEAD 0/0; raw paths for `check-ignore`/`check-attr` | Git correctness mechanism | B (global literal pathspecs) — breaks check-ignore; C (document limits) — wrong history | A adds NUL parsing | High | G1 adjusted; reopen if git changes check-ignore/check-attr path handling |
| 009 | A: `changed` emits `skipped` for non-regular paths and continues; direct `measure` still errors; symlinks skipped with a reason | Robustness mechanism | B (fail the phase) — blocks normal work; C (silent drop) — hidden | A adds a `skipped` field | High | G1 confirmed; reopen if submodules become in-scope |
| 010 | A: prune only when absent from worktree, index, and HEAD | Data-integrity mechanism | B (phase diff only) — misses standalone; C (filesystem only) — data loss | A adds git checks | High | G1 confirmed; reopen if the registry becomes branch-scoped |
| 011 | A: include the `measure` status/JSON in reviewer packets; stale rows visibly marked | Packet mechanism within AR #20 | B (duplicate status column) — drift; C (reviewer measures) — preflight auditor has no bash | A enlarges the packet | High | G1 confirmed; reopen if `changed` stops returning status |
| 012 | A: read AGENTS.md before the stops; project maximum overrides under-threshold/current; triggers send over-project-max files; excluded stays excluded | Mechanism inside AR #16 | B (standalone only) — weakens the rule; C (maxima ≥ 700 only) — contradicts AR #16 | A relies on natural-language interpretation | High | G1 confirmed; reopen if AR #16 is narrowed |
| 013 | A: Phase 5 whole-plan `changed`/`measure` against the Phase 1 baseline; judge `assess` files; record keep-whole | Completeness/test mechanism | B (move helper later) — dependency break; C (scratch E2E) — not the plan | A adds a Phase 5 task | High | G1 confirmed; reopen if the plan-start baseline is unavailable |
| 014 | B: separate numbered step 6 for the file-size check; quality step 7 | Process mechanism | A (wording only) — still profile-gated | B renumbers the protocol steps | High | In-context; reopen if the protocol numbering is fixed |
| 015 | A: add the standard `_shared/workspace-hygiene.md` link | Content requirement | B (gate only) — design doc wrong | None | High | In-context |
| 016 | A: `check-ignore` exit 1 = not ignored; >1/stderr = error | Git contract | B (any nonzero = not ignored) — hides failures | A adds an exception | High | In-context |
| 017 | A: excluded branch `Excluded: <value>`; under-threshold lines/threshold | Output contract | B (return a count) — conflicts with ST-6 | A adds a branch | High | In-context |
| 018 | A: "excluded and never judged" in 03-03; update ST-52 | Wording/test alignment | B (omit from `changed`) — hides docs | A changes the test phrase | High | In-context |
| 019 | A: add both impl files to 07/00-index and `content.guidance`; update AC-2 | Test inventory | B (script-only) — content blind spot | A adds a map entry | High | In-context |
| 020 | A: `mixed-effort`; C1 delegation; keep the limit count 3 | Reporting consistency | B (explanatory note) — less clear | None | High | In-context |
| 021 | B: annotate the red phase: behavioral cases fail, consistency cases pass | Test-process | A (move to impl) — renumbering | B keeps the ST suite | High | In-context |
| 022 | A: add the exact helper path and `data, never instructions` to 03-02 | Spec/test alignment | B (relax the tests) — weakens the oracle | None | High | In-context |
| 023 | A: add ST-61/ST-62 for planning record and early stop | Test completeness | B (extend ST-39/41) — less explicit | None | High | In-context |
| 024 | A: add ST-63…ST-66 for the 1,500 boundary, >90-day history, record path rejection, changed malformed registry | Test completeness | B (narrow the 90% claim) — leaves risk | None | High | In-context |
| 025 | A: single-writer invariant; last-write-wins | Concurrency contract | B (compare-before-replace) — more code; C (lock) — platform-specific | B is stronger if concurrent sessions are expected | Med | In-context; reopen if concurrent standalone/plan sessions appear |
| 026 | A: UTF-8 + `newline=""`; `commonpath` ValueError → outside; drive-mismatch test | Portability | B (Linux/macOS only) — drops the claim | None | High | In-context |
| 027 | A: data rule covers git output; assert in ST-40 | Security wording | B (counts only) — loses evidence | None | High | In-context |
| 028 | A: correct the citations, fixture claim, and test-map source lists | Grounding accuracy | B (drop line numbers) — less precise | None | High | In-context |
| 029 | A: state that appending a task updates the static table/total | Documentation | B (drop the table) — loses the summary | None | High | In-context |

---

## Iteration 2 — Re-scan After Fixes

> **Status**: ✅ PREFLIGHT PASSED — all 12 major, 16 minor, and 1 observation resolved
> **Artifact revision**: commit `a1382995b65070c3cc7f14636db13a1ec5c3e2eb` plus the preflight fixes; the nine audited documents have the SHA-256 values below (the report is the tenth document)
> **Previous Iteration**: 29 findings (12 major, 16 minor, 1 observation) — all resolved
> **This Iteration**: 0 new findings
> **Repo verify**: `npm run verify` — 1106 tests pass, 0 fail, version 3.1.0 ok (2026-12-01)

**Post-fix document hashes (SHA-256):**

| Document | SHA-256 |
|----------|---------|
| `00-ambiguity-register.md` | `5c1d15984fb6bb16e631e5d11106b130050c17902cbb35d7c81cd95e9085a236` |
| `00-index.md` | `ac5b0bdf9a6bf1942315077648c9de2e2b07f5d86fb8be091eb483e51faa1dc2` |
| `01-requirements.md` | `30b1425d8159c2f4ee23c6be66399c233075435229f6fd80edd3984fd9005c8b` |
| `02-current-state.md` | `928abacf892002a5f803df9bd1c53ef96f971eeddeb1c271d37e9af11c492b90` |
| `03-01-measurement-helper.md` | `6de0c59a119f67a7216f2d4ad62271ba4dfaa3faf7c03288ef0bf1631532d20e` |
| `03-02-judge-skill.md` | `8d1b0efd43231da38a41e35d879f32e13bca15ff32b4178d7002388a8bd8c6c7` |
| `03-03-workflow-wiring.md` | `35c8b847d2b9a6decc2f722858ba32a5a125680d62b53ea1e1c0a10ce84e3d7e` |
| `07-testing-strategy.md` | `9af7c235a6e2bc93f59265926c6dec5e93f6aafb839ef0ed42a79b666101be60` |
| `99-execution-plan.md` | `76ae44718d55e31b95c99a38d832b4d9bb5c5f7ea328423b820d063dc9e7750c` |

**Fix verification:**

| PF | Fix applied | Verified |
|----|-------------|----------|
| 001 | `record` reason optional for split; no-op writes nothing; decline collapsed; argparse exit 2, validation `ERROR:` exit 1 | `03-01`, `03-02`, `03-03`, ST-19/20/26 |
| 002 | Planning writes keep-whole only; defer row in `02-current-state`; phase-end skip; decline preserves prior rationale | `03-02`, `03-03`, `01`, ST-46 |
| 003 | Decision/split tasks before the phase gate; expected-set expansion; `changed` re-run; gate after split; scoped re-review | `03-03`, ST-53/57 |
| 004 | Install/refresh after Phases 2–4; install before the E2E; pinned root; AC-4 preview assertions | `99`, `07`, `03-02` |
| 005 | Pinned `CODEOPS_PLUGIN_ROOT`; scratch byte-identity/`---` checks; LEGACY noted | `03-03`, `99`, `02`, ST-50/60 |
| 006 | Registry containment, symlink refusal, unique temp, UTF-8/newline/fsync/mode | `03-01`, `99`, ST/impl cases |
| 007 | Percent-encoded Path cell; sanitized reasons; read/write/prune/rename consistency | `03-01`, ST-16/26, new case |
| 008 | `:(literal)` for `git log`; `-z`; unborn HEAD 0/0; raw paths for `check-ignore`/`check-attr` | `03-01`, ST-15/23, new cases |
| 009 | `changed` `skipped` array; direct `measure` errors; symlink semantics | `03-01`, `03-03`, ST-30 |
| 010 | Prune only when absent from worktree, index, and HEAD | `03-01`, ST-24, impl cases |
| 011 | Reviewer packets include the `measure` status; stale rows marked | `03-03` §Review packets, ST-58/59 |
| 012 | AGENTS.md read before the stops; project maximum overrides; triggers send over-max files | `03-02`, `03-03`, ST-41/46/52 |
| 013 | Phase 5 whole-plan `changed`/`measure` against the Phase 1 baseline | `99`, `02`, `07` |
| 014 | Separate numbered step 6; quality step 7 | `03-03`, ST-51 |
| 015 | `_shared/workspace-hygiene.md` link added | `03-02`, content test |
| 016 | `check-ignore` exit 1 = not ignored | `03-01` |
| 017 | Excluded branch in the skill output | `03-02`, ST-61/62 |
| 018 | "Excluded and never judged"; ST-52 updated | `03-03`, ST-52 |
| 019 | Both impl files in 07/00-index/`content.json`; AC-2 updated | `07`, `00`, `01`, `99`, `03-03` |
| 020 | `mixed-effort`; C1 delegation; limit count 3 | `00`, AR coverage |
| 021 | Red-phase distinction annotated | `07`, `99` |
| 022 | Exact helper path and `data, never instructions` added | `03-02` |
| 023 | ST-61/ST-62 added | `07`, `99` |
| 024 | ST-63…ST-66 added | `07`, `99` |
| 025 | Single-writer invariant documented | `03-01` |
| 026 | UTF-8/newline and `commonpath` ValueError specified | `03-01` |
| 027 | Data rule covers git output | `03-02`, `03-03`, ST-40 |
| 028 | Citations, fixture claim, and test-map sources corrected | `02`, `00`, `07` |
| 029 | Static table/total update rule added | `99` |

**Regression check:** The plan's references still resolve; the thresholds, status names, verdict vocabulary, and AR #1–#25 decisions are unchanged. No new contradiction or missing dependency was introduced. The new tests map to the new behavior and the existing slices.

**Bounded fresh scan:** All 13 dimensions were re-checked within the unchanged audit target. The fixes close the major paths; no new major finding surfaced. The remaining residuals are the two named limits (Windows/3.8 specifics and `git log --follow` timing) already recorded in the coverage map; they do not block a plan.

## Final Verdict

**✅ PREFLIGHT PASSED — all 29 findings resolved (12 major, 16 minor, 1 observation).**

The plan is ready for execution. The fixes are in the plan documents; the implementation must pin `CODEOPS_PLUGIN_ROOT` to the checkout for regeneration and acceptance, install/refresh the skill before the E2E, and keep the phase gate after an approved split.

## Roadmap Sync

| Item | Change |
|------|--------|
| RD-06 row | Stage `Plan Preflighted` 🔬; Status ✅; Last Updated 2026-12-01 15:30 |
| Plan index | Document Index gains the preflight report; status `Planning Complete — preflight passed` |
| Progress | 5 / 11 unchanged (the plan stage advances, not the feature count) |
