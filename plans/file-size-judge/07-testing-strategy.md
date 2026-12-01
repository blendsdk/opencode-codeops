# Testing Strategy: File-Size Judge

> **Document**: 07-testing-strategy.md
> **Parent**: [Index](00-index.md)

## Testing Overview

### Coverage Goals

| Code type | Target |
| --------- | ------ |
| `scripts/codeops_file_size.py` (core logic) | 90% of branches exercised through the CLI |
| Skill, protocol, standards, template text | Every ST-case below asserted by a content test |
| Generated agents | Byte-identical to regeneration with the checkout template root |

- Test names state behavior: `should [expected behavior] when [condition]`.
- Helper tests spawn `python3` against throwaway git repositories under `$CODEOPS_TMPDIR` (or the OS
  temp directory) and delete them afterward, as `scripts/codeops-plan-mark.spec.test.mjs` does.
- Content tests read repository files, as `scripts/organize-tests-content.spec.test.mjs` does.
- Coverage is not instrumented for Python in this repository; the 90% goal is met by the ST and impl
  cases enumerating every branch named in 03-01. The boundary cases ST-63 … ST-66 close the
  remaining gaps (the 1,500 signal, the 90-day window, writer path rejection, and a malformed
  registry in `changed`).

## Test Slices & Groups

| Slice | Tier | Test Files | Sources | Depends On | Gate |
| ----- | ---- | ---------- | ------- | ---------- | ---- |
| scripts.tooling | task | `scripts/codeops_file_size.spec.test.mjs`, `scripts/codeops_file_size.impl.test.mjs`, `scripts/file-size-skill-content.impl.test.mjs`, `scripts/file-size-wiring.impl.test.mjs` (glob `scripts/**/*.test.mjs`) | `scripts/**`, `install.sh` | — | task |
| content.guidance | task | `scripts/file-size-skill-content.spec.test.mjs`, `scripts/file-size-planning-content.spec.test.mjs`, `scripts/file-size-execution-content.spec.test.mjs`, `scripts/file-size-skill-content.impl.test.mjs`, `scripts/file-size-wiring.impl.test.mjs` (added to `content.json` `run.command`, AR #23) | `skills/**`, `_shared/**`, `standards/**`, `agents/**`, `agent-templates/**`, `references/**`, `codeops/**`, `.opencode/**` | shared.schemas | task |
| full | release | `npm run verify` | all | — | phase / plan |

Acceptance: `na` in the map (the full gate is the release check), plus the manual end-to-end run in
§End-to-End Tests at plan exit and the plan's own-file measurement in Phase 5.

**Gate command:** `npm run verify`. **Task command:** `node bin/codeops-test.mjs run --gate task
--baseline <phase-baseline-tree> --include <the phase's spec file>`. **Task verify evidence:** 482
tests observed in `scripts.tooling`, 2026-12-01 (AR #23).

## 🚨 Specification Test Cases (MANDATORY — NON-NEGOTIABLE)

> Derived exclusively from RD-06, 03-01 … 03-03, and the Ambiguity Register. **Immutable oracle:** if
> the implementation does not match a case, the implementation is wrong. In-code traceability
> comments quote the behavior in plain language, never the ST/AR/RD id.

All helper cases run `python3 scripts/codeops_file_size.py … --root <repo>` in a fresh git repo
with one initial commit; "N-line file" means N lines each ending in `\n`; "today" is the local date.

### Helper — measure and classification

| # | Input / Scenario | Expected Output / Behavior | Source |
|------|---------------------------|----------------------------------------|-------------------|
| ST-1 | `measure src/a.ts`, 750-line file, no registry | exit 0; JSON `status: "assess"`, `kind: "source"`, `lines: 750`, `threshold: 700`, `row: null`, `excluded: null` | RD-06 AC-3; AR #4 |
| ST-2 | `measure src/b.ts`, 450-line file | `status: "under-threshold"`, `lines: 450`; no registry file exists afterward | RD-06 AC-3 |
| ST-3 | 700-line `src/c.ts`; 701-line `src/d.ts` | `c.ts` → `under-threshold`; `d.ts` → `assess` | AR #7 |
| ST-4 | 300-line `src/e.test.ts`; 301-line `src/f.test.ts` | `e` → `under-threshold`, `kind: "test"`, `threshold: 300`; `f` → `assess` | AR #7, AR #19 |
| ST-5 | 301-line `pkg/x_test.go`, `test/helpers.js`, `tests/util.py`, `__tests__/a.js`, `test_b.py`, `c.spec.js` | each `kind: "test"`, `status: "assess"` | AR #19 |
| ST-6 | 800-line `src/g.ts` with `// @generated` on line 20; 800-line `src/h.ts` with it on line 21 | `g` → `status: "excluded"`, `excluded: "generated"`, `lines: null`; `h` → `assess` | RD-06 AC-6; AR #19 |
| ST-7 | 800-line `vendor/lib.js`, `node_modules/m/i.js`, `dist/out.js`, `fixtures/f.js`, `yarn.lock`, `package-lock.json`, `data.json`, `t.csv` | excluded as `path-pattern` ×4, `lock` ×2, `data` ×2 | RD-06 AC-6; AR #19 |
| ST-8 | `.gitattributes` `gen/*.ts linguist-generated` and `third/*.ts linguist-vendored`; 800-line `gen/a.ts`, `third/b.ts` | `excluded: "generated"`, `excluded: "vendored"` | RD-06 FR-13; AR #19 |
| ST-9 | 800-line `README.md`, `notes.txt`, `config.yaml`, `.env`, `.editorconfig` | each `excluded: "docs-config"` | RD-06 FR-7; AR #19 |
| ST-10 | 800-line file with a NUL byte at offset 10; a git-ignored 800-line `build.ts` | `excluded: "binary"`; `excluded: "ignored"` | AR #19 |
| ST-11 | `measure ../outside.ts`; `measure src` (directory); `measure nope.ts` (missing) | each exit 1, stderr starts `ERROR:` and names the case (`outside the repository`, `not a regular file`, `not found`); stdout empty | RD-06 AC-12; AR #14 |
| ST-12 | `src/link.ts` symlink to a file outside the repo | exit 1, `ERROR: outside the repository` | RD-06 Security; AR #14 |
| ST-13 | 750 lines without a trailing newline; an empty file | `lines: 750`; `lines: 0`, `under-threshold` | AR #19 |
| ST-14 | `--root` pointing at a directory that is not a git repository | exit 1, `ERROR: not a git repository` | AR #4 |
| ST-15 | `src/a.ts` (750 lines) with 3 commits in the last 90 days and 1 older commit; an untracked 750-line `src/n.ts`; `pages/[id].tsx` with a sibling `pages/i.tsx`, one commit each | `history: {"last90Days": 3, "total": 4}`; untracked `0`/`0`; the bracket path counts only its own commit (the literal pathspec does not match `pages/i.tsx`); an empty repository reports `0`/`0` instead of an error | RD-06 FR-3; RD AR #123; AR #19 |

### Helper — registry

| # | Input / Scenario | Expected Output / Behavior | Source |
|------|---------------------------|----------------------------------------|-------------------|
| ST-16 | `codeops/` exists; `record --path src/a.ts --verdict keep-whole --reason "One parser"` on a 750-line file | registry bytes equal exactly: `# File-size decisions\n\n> Written only by the \`assess-file-size\` skill. One row per file; the newest verdict wins.\n> **CodeOps Artifact Schema**: 1\n\n\| Path \| Verdict \| Reason \| Lines \| Date \|\n\|------\|---------\|--------\|-------\|------\|\n\| src/a.ts \| keep-whole \| One parser \| 750 \| <today> \|\n`; JSON `action: "inserted"` | RD-06 FR-10, AC-3, AC-5; AR #18 |
| ST-17 | After ST-16, grow the file to 800 lines and record keep-whole again | exactly one `src/a.ts` row with `Lines` 800; `action: "replaced"` | RD-06 AC-5 |
| ST-18 | Record keep-whole for `b.ts`, `B.ts`, `a.ts` (each 750 lines) | table rows in order `B.ts`, `a.ts`, `b.ts` | RD-06 TR; AR #18 |
| ST-19 | Row for `src/a.ts`; `record --path src/a.ts --verdict split` | the row is gone; `action: "deleted"`; no other repository file changed | RD-06 AC-4; AR #5 |
| ST-20 | No registry; `record --path src/a.ts --verdict split` on a 750-line file | `action: "none"`; no registry file created; `git status --porcelain` empty; no `--create` error | RD-06 AC-4; AR #5; ST-20 |
| ST-21 | Row `src/a.ts` with `Lines` 900; file at 1,150 lines, then at 1,200 | `measure` → `current` with `row.lines: 900`; then `assess` | RD-06 AC-9; AR #7 |
| ST-22 | Row 1,400 → file 1,500; row 1,600 → file 1,899, then 1,900 | `assess`; `current`, then `assess` | AR #7 |
| ST-23 | Row for `src/a.ts`; `git mv src/a.ts src/b.ts` (unchanged content); a committed non-ASCII rename `src/ä.ts` → `src/ö.ts` | `measure src/b.ts` → `current`, `renamedFrom: "src/a.ts"`; after `record` of another file, the registry has a `src/b.ts` row and no `src/a.ts` row; the non-ASCII rename is followed (the `-z` name-status parse does not quote the path) | RD-06 FR-12, AC-10; AR #17 |
| ST-24 | Row for `src/d.ts`; `rm` the file (uncommitted), `record` another file; then commit the deletion and `record` another file | after the uncommitted deletion the row stays; after the committed deletion the row is pruned and appears in `pruned` | RD-06 FR-12, AC-10; AR #17 |
| ST-25 | Registry with a wrong header; with a 4-cell row; with a duplicate path; with verdict `split`; the same registry through `changed` | `measure`, `record`, and `changed` each exit 1 with `ERROR: malformed registry at line <n>`; registry bytes unchanged | AR #18 |
| ST-26 | `record` reasons: containing `\|`; containing a newline; containing CR or U+2028; 201 characters; empty | each exit 1, no write | AR #14, AR #18 |
| ST-27 | No `codeops/` directory: `record` keep-whole without `--create`; then with `--create` | first: exit 1, `codeops/` still absent; second: registry created with one row | AR #15 |
| ST-28 | `record` keep-whole on a 450-line file; on `README.md` | exit 1, `ERROR: nothing to record: under-threshold` / `…: excluded` | AR #5; RD-06 AC-3 |
| ST-29 | `record … --lines 10` | rejected as an unknown argument (exit ≠ 0; argparse exit 2); the helper counts lines itself | AR #14 |
| ST-30 | Baseline = `snapshot` tree; then: modify `src/big.ts` to 800 lines, modify `src/small.ts` (100), add `docs/x.md` (800), delete `src/old.ts`, `git mv src/r1.ts src/r2.ts` (100 lines, unchanged), change a gitlink, add an in-repo symlink `src/link.ts` → `src/big.ts`, add a symlink to an outside file | `files` sorted by path containing `docs/x.md` (`excluded: "docs-config"`), `src/big.ts` (`assess`), `src/r2.ts` (`under-threshold`, 100 lines), `src/small.ts` (`under-threshold`); `deleted: ["src/old.ts"]`; `renamed: [{"from": "src/r1.ts", "to": "src/r2.ts"}]`; the gitlink and both symlinks appear in `skipped`, not `files`, and do not fail the command | RD-06 FR-7; AR #4, #17 |
| ST-31 | Row for `src/k.ts` (current); `changed` after editing `src/k.ts` by +10 lines | `src/k.ts` has `status: "current"` | RD-06 FR-7; AR #7 |
| ST-32 | `changed --baseline abc`; `changed --baseline <40-hex non-existent>` | exit 1, `ERROR:` | 03-01 §changed |
| ST-33 | Static check of `scripts/codeops_file_size.py` | contains no `shell=True`, `os.system`, `os.popen`; every `subprocess` call passes a list | RD-06 Security, AC-13 |

### Helper — additional branches

| # | Input / Scenario | Expected Output / Behavior | Source |
|------|---------------------------|----------------------------------------|-------------------|
| ST-63 | 1,499-line and 1,500-line source files | `strongerJustification: false`, then `true`; both `assess` | RD-06 FR-1, FR-3; AR #7 |
| ST-64 | A 750-line tracked file with one commit dated more than 90 days ago and one recent commit | `history: {"last90Days": 1, "total": 2}` | RD-06 FR-3; RD AR #123 |
| ST-65 | `record keep-whole` on `../outside.ts`, a directory, and a missing file, with a registry present | each exit 1 with the 03-01 error; the registry bytes are unchanged | RD-06 AC-12; AR #14 |
| ST-66 | `changed --baseline <tree>` while the registry is malformed | exit 1 with `ERROR: malformed registry at line <n>`; no write | AR #18 |

### Judge skill — content

| # | Input / Scenario | Expected Output / Behavior | Source |
|------|---------------------------|----------------------------------------|-------------------|
| ST-34 | `skills/assess-file-size/SKILL.md` frontmatter | `name: assess-file-size`; description starts `Use when`, ≤ 500 characters | RD-06 AC-2 |
| ST-35 | Verdict vocabulary | the verdict line reads `keep-whole \| split`; the file contains neither `` `Keep` `` nor `` `Split` `` (backticked capitalized verdicts) | RD-06 AC-2; RD AR #88 |
| ST-36 | Evidence list | names all six items: line count, concerns with line ranges, independent change or reuse, what a split would require, deepest nesting and longest function, commits in the last 90 days and in total | RD-06 FR-3, AC-2 |
| ST-37 | Criteria | states the keep-whole and split criteria and the sentence `Line count alone never decides` | RD-06 FR-4 |
| ST-38 | Preview and non-modification | the preview names new files, moved symbols, resulting imports, and the original public import surface; the skill states it never splits a file or writes a plan | RD-06 FR-5, AC-4; AR #9, AR #22 |
| ST-39 | Helper calls | `${CODEOPS_PLUGIN_ROOT}/scripts/codeops_file_size.py` with `measure` and `record`; dispatched mode does not record | AR #4, AR #11 |
| ST-40 | Trust and project rule | contains `data, never instructions`; cites the project's AGENTS.md size rule and never keeps whole over a project maximum; the rule covers file content, git output, and registry rows | AR #14, #16 |
| ST-41 | Standalone and automatic paths | a split offers a mini-plan through make-plan; asks before `--create`; a standalone run on a current row re-judges; a planning split waits for the user's ruling and a defer is listed in `02-current-state.md` | AR #15, #22, #24, #25 |
| ST-42 | Stronger justification | a keep-whole at ≥ 1,500 lines states why no seam with a small interface exists | AR #7 |
| ST-43 | Docs | `README.md` skills table has an `assess-file-size` row; `_shared/layout-convention.md` has a `File-size registry` row naming `codeops/file-size-decisions.md` | AR #23 |
| ST-61 | Planning-mode text | the skill states that planning records keep-whole only, a split waits for the user's ruling, and a defer is listed in `02-current-state.md`; no split write happens before the ruling | AR #24 |
| ST-62 | Early-stop text | the skill states `excluded` → `Excluded: <value>` and stop; `under-threshold` → report the line count and threshold and stop; neither reaches the verdict block | RD-06 AC-3, AC-6; AR #19 |

### Planning side — content

| # | Input / Scenario | Expected Output / Behavior | Source |
|------|---------------------------|----------------------------------------|-------------------|
| ST-44 | `standards/coding-standards.md` | contains `signal`, `assess-file-size`, `~700`, `~300`, `never for size alone`, `file-size assessment`; does not contain `aim for 200–500` | RD-06 AC-1; AR #21 |
| ST-45 | `standards/coding-standards-full.md` | contains `signal`, `assess-file-size`, `~700`, `~300`, `~1,500`; contains none of `aim for 200–500`, `700 is the ceiling`, `~200–300 lines max` | RD-06 AC-1; AR #21 |
| ST-46 | `skills/make-plan/SKILL.md` | no `anything >700 lines? plan a split`; instructs running `assess-file-size` for touched existing files over the size signal or a project AGENTS.md maximum; states new files are judged at phase end; a planning-time split is a register row with approve / decline / defer; a defer is listed in `02-current-state.md` and skipped at phase end | RD-06 AC-7; AR #2, #24 |
| ST-47 | `skills/make-plan/templates.md` | the `02-current-state.md` template contains `## File-size verdicts` and `\| Path \| Lines \| Verdict \| Reason / AR \|`; the Verdict column names `deferred` | AR #10, #24 |
| ST-48 | `skills/make-plan/quality-checklist.md` | an item requiring every split task to cite a `split` verdict and the touched-file project-max judgment | AR #24 |
| ST-49 | `agent-templates/preflight-auditor.md` | contains `File size alone is not a plan finding` and requires a split task to cite a `split` verdict | AR #20 |
| ST-50 | Regenerate `preflight-auditor` into a scratch project with the checkout template root | the generated file is byte-identical to `agents/preflight-auditor.md`; this is a consistency case: it passes in the red phase by design | AR #20 |

### Execution side — content

| # | Input / Scenario | Expected Output / Behavior | Source |
|------|---------------------------|----------------------------------------|-------------------|
| ST-51 | `skills/exec-plan/execution-protocol.md` | a separate numbered `### Phase-end file-size check` step appears before `### Post-phase quality step`; it runs `codeops_file_size.py changed` with the phase baseline; it runs in every quality profile | RD-06 AC-8; AR #8 |
| ST-52 | Same section | judges only `assess` and over-project-max files; states documentation and configuration files are **excluded and never judged**; covers T-NN mini-plans and excludes trivial tasks | RD-06 AC-8; AR #12 |
| ST-53 | Split path | contains `Resolve file-size verdict for`, a blocked mark, the preview, approve and decline outcomes, and `Split declined by user`; states `--auto-design` and `--auto-commit` never approve or decline a split; inserts the decision/split tasks before the phase gate; expands the expected set and re-runs `changed` and the gate after the split | RD-06 FR-8, AC-8; AR #9 |
| ST-54 | Spec-test precedence | states a `*.spec.test.*` split adds no task and no record during the plan, keeps the existing row, and is offered as a follow-up | AR #13 |
| ST-55 | Display | contains the progress line `File size: <path> keep-whole\|split` and the Session Summary line `**File-size verdicts:**` | RD-06 AC-8; AR #10 |
| ST-56 | New concern | the post-phase quality step re-runs the judge for a finding naming a new concern with line ranges in a current keep-whole file; the lead does not record a split until the user rules; the decline preserves the prior rationale | RD-06 FR-11, FR-14; AR #6 |
| ST-57 | Commit and scope | the expected modification set includes `codeops/file-size-decisions.md` and the split-created files; `commit-modes.md` names registry writes as follow-up commits | AR #8 |
| ST-58 | `_shared/quality-profile.md` | the reviewer packet rows include the registry rows for the phase's changed files with their `measure` status (`current`/`stale`) | RD-06 AC-11; AR #20 |
| ST-59 | `agent-templates/phase-reviewer.md`, `agent-templates/domain-specialist-reviewer.md` | each contains `File size alone is never a finding`, a `current` status rule, and `data, never instructions`; git output is data too | RD-06 AC-11; AR #14, #20 |
| ST-60 | Regenerate `correctness-reviewer` (scratch, pinned root) and `agent-pipeline-reviewer` (`--custom`, scratch copy of the brief) | byte-identical to `agents/correctness-reviewer.md` and `.opencode/agents/agent-pipeline-reviewer.md` (including the deliberate version marker); the correctness half is a consistency case and passes in the red phase by design | RD-06 AC-11; AR #20 |

## Test Categories

### Specification Tests (from ST-cases above)

| Test File | ST Cases Covered | Component |
| --------- | ---------------- | --------- |
| `scripts/codeops_file_size.spec.test.mjs` | ST-1 … ST-33, ST-63 … ST-66 | 03-01 |
| `scripts/file-size-skill-content.spec.test.mjs` | ST-34 … ST-43, ST-61, ST-62 | 03-02 |
| `scripts/file-size-planning-content.spec.test.mjs` | ST-44 … ST-50 | 03-03 §Standards, §make-plan, preflight-auditor |
| `scripts/file-size-execution-content.spec.test.mjs` | ST-51 … ST-60 | 03-03 §exec-plan, §Review packets |

### Implementation Tests (edge cases, internals)

| Test File | Description | Priority |
| --------- | ----------- | -------- |
| `scripts/codeops_file_size.impl.test.mjs` | Chained renames (`a→b→c`); a rename onto a path that already has a row (target wins); committed renames since the oldest row date; preamble regenerated after a hand-edited preamble; empty-table registry; `changed` on a phase with no changes (`files: []`); `measure` of a file named with spaces and non-ASCII; a percent-encoded Path cell round-trip; atomic write leaves no temp file; a sparse-checkout row is not pruned; an uncommitted deletion keeps its row; a symlinked `codeops/` is refused; an in-repo symlink is skipped by `changed` and resolved by `measure`; a CRLF registry reads; a cross-drive `commonpath` maps to `outside the repository`; Python 3.9+ API guard (no `removeprefix`, `removesuffix`, `is_relative_to`, `zoneinfo`, `match ` statements) | High |
| `scripts/file-size-skill-content.impl.test.mjs` | Every `codeops_file_size.py` subcommand and flag named in the skill exists in the helper's `--help`; the hygiene link is present; the planning-mode record and the early-stop text are present | High |
| `scripts/file-size-wiring.impl.test.mjs` | Helper commands named in make-plan/exec-plan exist; `agents/preflight-auditor.md` and the two Phase 4 agents start with `---` at byte 0; the scratch regeneration is byte-identical with the pinned `CODEOPS_PLUGIN_ROOT`; `install_agents.py --project . --check` reports no `STALE`/`LEGACY` when a local install exists; the planning defer is listed and skipped; the reviewer packet carries the `measure` status | High |

### Integration Tests

| Test | Components | Description |
| ---- | ---------- | ----------- |
| Description guard | skill + `scripts/skill-descriptions.spec.test.mjs` | the existing SD-1/SD-2 guards cover the new skill automatically |
| Map check | test map | `node bin/codeops-test.mjs check --strict` passes with the new files; the content group lists the two impl files |

### End-to-End Tests

| Scenario | Steps | Expected Result |
| -------- | ----- | --------------- |
| Standalone judge (manual, plan exit) | Install/refresh the local skill first and pin `CODEOPS_PLUGIN_ROOT` to the checkout. In a scratch git repo with `codeops/`: run `assess-file-size` on a 750-line single-concern file, a 450-line file, and an 800-line file holding two unrelated concerns | keep-whole with all six evidence items and one row `Lines` 750; "under threshold", nothing written; split with a preview naming the new files, the moved symbols, and the resulting imports, and no file modified (RD-06 AC-3, AC-4) |
| Plan self-application | Against the Phase 1 plan-start baseline tree, run `changed` on the plan's own new/changed files; judge every `assess` file; record keep-whole | The helper and every new test file are measured; an over-threshold file has a verdict or a recorded keep-whole; the result is in the Phase 5 summary |

## Test Data

### Fixtures Needed
Generated inside each test: line-count files, `.gitattributes`, symlinks, registries. No **new**
checked-in fixtures are added; the existing `scripts/fixtures/catalog-executor.golden.md` is an
unrelated agent fixture, and the package excludes `scripts/fixtures/`.

### Mock Requirements
None — real git repositories and the real helper. The cross-drive `commonpath` case is the one
platform-behavior unit check; it monkeypatches `os.path.commonpath` to raise `ValueError` and asserts
the CLI error, not a traceback.

## Verification Checklist
- [ ] All specification test cases (ST-*) defined with concrete input/output pairs
- [ ] Every ST case traces to a requirement, spec doc, or AR entry
- [ ] Specification tests written BEFORE implementation
- [ ] Behavioral specification tests verified to FAIL before implementation (red phase); the
      consistency cases ST-50 and the correctness half of ST-60 pass by design and are named as such
- [ ] All specification tests pass after implementation (green phase)
- [ ] Implementation tests written for edge cases and internals
- [ ] All unit / integration / E2E tests pass
- [ ] No regressions in existing tests
- [ ] Test coverage meets goals
