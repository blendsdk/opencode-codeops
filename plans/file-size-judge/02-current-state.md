# Current State: File-Size Judge

> **Document**: 02-current-state.md
> **Parent**: [Index](00-index.md)

## Existing Implementation

### What Exists

File size is a rule today, stated in the always-injected standard and repeated in make-plan:

- `standards/coding-standards.md:11` — "Split files before ~700 lines (aim for 200–500)". The plugin
  injects this file into every request (`plugin/index.ts:71`, `plugin/index.ts:301-308`).
- `standards/coding-standards-full.md:35` — "Split files before ~700 lines … aim for 200–500 lines
  per file (700 is the ceiling, not the goal)".
- `standards/coding-standards-full.md:107` — "Split test files by concern (~200–300 lines max)".
- `skills/make-plan/SKILL.md:368` — Phase 1B "Architecture (anything >700 lines? plan a split)".

Nothing measures files at execution time, nothing records a decision to keep a file whole, and
reviewers have no rule about size-only findings (`agent-templates/phase-reviewer.md`).

### Relevant Files

| File | Purpose | Changes Needed |
| ---- | ------- | -------------- |
| `standards/coding-standards.md` | Injected core standard | Line 11 and line 99 wording (AR #21) |
| `standards/coding-standards-full.md` | Full standard | Lines 35 and 107 wording (AR #21) |
| `skills/make-plan/SKILL.md` | Planning process | Replace the line-368 check; judge touched files in 1.2; register rows for splits (AR #2, AR #24) |
| `skills/make-plan/templates.md` | Plan templates | `File-size verdicts` table in the `02-current-state.md` template (AR #10) |
| `skills/make-plan/quality-checklist.md` | Plan checklist | Split tasks cite a verdict; touched files judged (AR #24) |
| `skills/exec-plan/execution-protocol.md` | Execution order | Phase-end check, split path, mini-plans, new-concern re-judge, summary line (AR #6, #8–13) |
| `skills/exec-plan/commit-modes.md` | Commit rules | Registry follow-up commits (AR #8) |
| `_shared/quality-profile.md` | Packet contents | Registry rows in reviewer packets (AR #20) |
| `_shared/layout-convention.md` | Path table | Registry row for both layouts (AR #23) |
| `agent-templates/phase-reviewer.md` | Reviewer contract | No size-only findings; honor current keep-whole; data rule (AR #14, AR #20) |
| `agent-templates/domain-specialist-reviewer.md` | Specialist reviewer | Same rule (AR #20) |
| `agent-templates/preflight-auditor.md` | Plan auditor | Split tasks cite a verdict; size alone is not a finding (AR #20) |
| `agents/correctness-reviewer.md`, `agents/preflight-auditor.md`, `.opencode/agents/agent-pipeline-reviewer.md` | Generated agents | Regenerated, never hand-edited (AR #20) |
| `README.md` | Skills table | `assess-file-size` row (AR #23) |
| `codeops/test-map/content.json` | Test map | New content spec files (AR #23) |

### Code Analysis

- **Script pattern.** `scripts/codeops_worktree_snapshot.py:44-58` builds a tree of the complete
  non-ignored worktree through a temporary index; `diff` (`:61-67`) returns only a binary diff, so the
  helper imports `snapshot_worktree` and runs its own name-status diff (AR #4, C3-CV-005). Errors print
  `ERROR: <message>` and exit 1 (`:92-94`).
- **Script tests.** Node test files spawn `python3` against throwaway fixtures
  (`scripts/codeops-plan-mark.spec.test.mjs:23-80`); helper tests use temporary git repositories, as
  `scripts/specialists-migration.spec.test.mjs` does; `codeops/test-map/scripts.json` globs
  `scripts/**/*.test.mjs`, while `content.json` lists content tests explicitly.
- **Skill install.** `bin/install-skills.mjs:112-125` lists the `skills/` directory, and
  `scripts/skill-descriptions.spec.test.mjs` enumerates skills the same way, so a new skill installs
  and is description-checked without list edits.
- **Agent generation.** `scripts/install_agents.py:34-46` maps `correctness-reviewer` →
  `phase-reviewer` and `preflight-auditor` → `preflight-auditor`; specialists use
  `domain-specialist-reviewer` (`:114`). `find_plugin_root()` prefers `CODEOPS_PLUGIN_ROOT` when it
  has `agent-templates/` (`:416-426`), so every generation command must pin
  `CODEOPS_PLUGIN_ROOT="$PWD"`; otherwise it reads the installed package's templates. Generating into
  a scratch project with the pinned root and copying is byte-identical to the committed
  `agents/correctness-reviewer.md` and `agents/preflight-auditor.md` (checked 2026-12-01).
  `.opencode/agents/agent-pipeline-reviewer.md` is the only tracked file under `.opencode/`; it is
  pre-marker `LEGACY`, so its first regeneration adds `<!-- # CodeOps-Agent-Version: 2 -->` and that
  diff is deliberate.
- **exec-plan hooks.** The task loop ends at `execution-protocol.md:157-165`; the post-phase quality
  step is `:167-225`; the session summary template is `:509-534`; mini-plans share the phase
  machinery (`:58`, `:169`, `:202-205`). There is no "phase summary" (C1-CV-001).
- **Commit modes.** Review fixes are follow-up commits under the task-commit rules
  (`commit-modes.md:32-36`).
- **Plugin root.** `CODEOPS_PLUGIN_ROOT` is exported by the plugin (`plugin/index.ts:443-449`), and
  `scripts/` ships in the package (`package.json` `files`).

## File-size verdicts

The RD-06 FR-6 trigger does not apply to the plan's **existing** files: every file this plan touches
is Markdown, a template, or a new file. The new helper and the new test files are measured at Phase 5
against the Phase 1 plan-start baseline tree (99 task 5.1.3); the Phase 4 phase-end check cannot see
files created in Phases 1–3 because they are already in every later baseline. No split is planned;
an over-signal new file gets a Phase 5 verdict and, if keep-whole, a registry row.

## Gaps Identified

### Gap 1: Size is a rule
**Current Behavior:** Agents split at ~700 lines and aim for 200–500.
**Required Behavior:** Size starts an assessment; only multiple concerns justify a split.
**Fix Required:** Standards wording (03-03 §Standards), the judge skill (03-02), the helper (03-01).

### Gap 2: No measurement or memory
**Current Behavior:** No trigger measures files, and no verdict survives a session.
**Required Behavior:** Phase-end measurement and a committed registry of keep-whole verdicts.
**Fix Required:** 03-01 §Commands, 03-03 §exec-plan.

### Gap 3: Reviewers and planners re-litigate size
**Current Behavior:** make-plan plans splits by size; reviewers may raise size alone.
**Required Behavior:** Splits come only from a verdict; reviewers honor current keep-whole rows.
**Fix Required:** 03-03 §make-plan, §Review packets and templates.

## Dependencies

### Internal Dependencies
- `scripts/codeops_worktree_snapshot.py` (`snapshot_worktree`), `scripts/install_agents.py`,
  `scripts/codeops_plan.py mark` (task marks), the git-commit skill.

### External Dependencies
- Python 3.8+ standard library; `git` on `PATH`.

## Risks and Concerns

| Risk | Likelihood | Impact | Mitigation |
| ---- | ---------- | ------ | ---------- |
| Many large legacy files trigger judgments right after the upgrade | Medium | Medium | Only changed files are measured; one subagent per file (AR #11); keep-whole rows end repeats |
| Git misses a heavily edited rename | Medium | Low | Undetected rename = delete + new (AR #17); one extra judgment |
| A 3.9+ Python API slips into the helper | Low | High | 03-01 §Compatibility; impl test greps for known 3.9+ APIs |
| Hand-edited registry rows | Medium | Low | Fail-closed parsing (AR #18); keep-whole suppresses size-only findings only (AR #14) |
| A split breaks spec-test imports | Low | High | Split tasks keep the original module's public import surface (AR #9); spec files never split mid-plan (AR #13) |
