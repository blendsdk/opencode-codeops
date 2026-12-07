# Current state and evidence

> **Parent**: [Index](00-index.md)
> **Baseline commit**: `6c57d5bc5c6c3589114ccf0ae0d58489e7ab28cd`
> **Inspected**: 2026-12-07

## Verified implementation

| Evidence | Current behavior | Governing change |
|---|---|---|
| `bin/lib/tmp-hygiene.mjs:47–48,74–92` | Root defaults to OS temp; session IDs are sanitised and may collapse to `shared`. | 03-01, AR-1/10 |
| `bin/lib/tmp-hygiene.mjs:111–141` | The sweep removes old direct directories without ownership/liveness proof. | 03-01, AR-11 |
| `plugin/index.ts:75–83,239` | Runtime ID is module-scoped; setup captures `ctx.location.directory`. | 03-02, AR-1/10 |
| `plugin/index.ts:186,261,340,435–441` | Trace, sweep, read and shell export independently omit project-root input; failed export is silent. | 03-01/02, AR-2/10/11 |
| `scripts/codeops_effort.py:29–65,175–201` | Python validates against independently computed OS temp; its CLI accepts only `--dir`. | 03-02, AR-10 |
| `scripts/codeops_effort.py:99–114` | Atomic same-directory replacement exists; initial `mkstemp` is outside handled write failures. | 03-02, AR-2/10 |
| `bin/lib/reasoning-effort.mjs:152–198,224–246` | State reading rejects a symlinked state file, but ancestor validation and trace append safety need alignment. | 03-01/02, AR-2/10 |
| `.gitignore:1–21` | No `codeops/tmp/` rule exists in this project. | 03-01, AR-5/7 |
| `_shared/reasoning-effort.md:141–170` | Absent flag advises only; runtime-wide state is last-writer-wins. | 03-02, AR-3/8/10 |
| `skills/exec-plan/execution-protocol.md:450–488,638–639` | Packet markers, inline effort and conditional cleanup are separate paths. | 03-02, AR-8/10 |
| `requirements/RD-03-independence-and-effort.md:75–79` | Current owning clause makes plan-authoring effort opt-in. | 03-02, AR-10 |
| `scripts/install_agents.py:416–426,1275–1292` | Environment templates win over the running script; generation and checks share the result. | 03-03, AR-4/12 |
| `scripts/install_agents.spec.test.mjs:91–95` | Existing fixtures force `CODEOPS_PLUGIN_ROOT=ROOT`, concealing conflicting-root behavior. | 03-03, AR-4/12 |
| `bin/install-agents.mjs:81–96` | Node installer already deliberately selects its package and ignores the inherited root. | Preserve; regression coverage only |
| `_shared/workspace-hygiene.md:18–27`; standards and skill/template hygiene blocks | Current shipped instructions prescribe OS fallback and forbid all repository scratch. | 03-01/02/03, AR-1/2/10 |

## Host facts and source references

Installed `@opencode/plugin` is 2.0.24. Promise shell-hook declarations expose `cwd` and `env`,
not a session ID. Session context hooks expose a session ID but not a directory.
`ctx.vcs.get()` is not a repository-root API.

Sources: `node_modules/@opencode/plugin/dist/promise/shell.d.ts:2–13`,
`.../session.d.ts:22–35`, and `node_modules/@opencode/schema/dist/location.d.ts:20–35`.
Official V2 [server-plugin documentation](https://opencode.ai/docs/build/plugins/server)
states that `ctx.location` describes the plugin instance, not every accessible session/event.
Use actual host acceptance to prove the bounded binding; do not assume canonical checkout
metadata identifies a linked worktree.

## Affected-file map

| Component | Existing files | New focused tests |
|---|---|---|
| Installer source | `scripts/install_agents.py` | `scripts/install-agent-root.spec.test.mjs`, `scripts/install-agent-root.impl.test.mjs` |
| Scratch core | `bin/lib/tmp-hygiene.mjs`, `.d.mts`, `.gitignore` | `bin/repository-tmp.spec.test.mjs`, `tests/security/security.repository-scratch.spec.test.mjs` |
| Effort transport | `plugin/index.ts`, `bin/lib/reasoning-effort.mjs`, `.d.mts`, `scripts/codeops_effort.py` | `plugin/repository-effort.spec.test.mjs`, `plugin/repository-effort.impl.test.mjs` |
| Superseded fixtures/assertions | `bin/tmp-hygiene.impl.test.mjs`, `bin/reasoning-effort.spec.test.mjs`, `bin/reasoning-effort.impl.test.mjs`, `bin/effort-vocabulary.spec.test.mjs`, `bin/effort-vocabulary.impl.test.mjs`, `scripts/effort.spec.test.mjs`, `plugin/temp-lifecycle.spec.test.mjs` | Preserve all non-superseded guards |
| Defaults and disclosure | Seven supporting `skills/*/SKILL.md`; `skills/exec-plan/execution-protocol.md`; `_shared/reasoning-effort.md`, `_shared/quality-profile.md`, `_shared/coverage-hunt.md`; `skills/setup-routing/routing.md`; specific RD-03 clause | `scripts/automatic-effort-defaults.spec.test.mjs`; existing effort-content/disclosure suites and `scripts/coverage-hunt-content.spec.test.mjs` |
| Hygiene propagation | `_shared/workspace-hygiene.md`, applicable `_shared/issue-capture.md` clauses, compact/full standards, skill hygiene blocks, 14 agent-template hygiene blocks | Existing `scripts/hygiene-content.spec.test.mjs`, strengthened contradictory-wording guards |
| Generated artifacts | 12 packaged catalog agents and existing managed local catalog copies; regenerated executor golden; affected generated project specialist | Existing generation/parity guards; never hand-edit |
| User documentation | `README.md`, `CHANGELOG.md` | Content validation and full gate |

The execution plan keeps mechanical instruction/regeneration batches as ordered substeps within
one implementation-and-green task per phase, not independent completion gates. Discovery of a
further direct caller is grounds to update its invocation, not to introduce an unrelated subsystem.

## File-size verdicts

Measured with `scripts/codeops_file_size.py measure`; no project-specific hard maximum exists.
No split is required for the bounded changes. Verdicts are saved here; the planning modification
set does not include writing a source-tree size registry.

| Path | Lines / signal | Verdict and evidence |
|---|---|---|
| `scripts/install_agents.py` | 1,330 / 700 | Keep-whole. Specialist examined brief validation 199–413, generation 416–699 and lifecycle/check/index 702–1326. One artifact lifecycle shares validation/ownership contracts; extraction exports private helpers and spreads check/remove flows. Longest function `run_check` 939–1063; deepest nesting 6 at 1034–1051; 11 commits in 90 days / 11 total. |
| `scripts/install_agents.spec.test.mjs` | 1,515 / 300 | Keep-whole with stronger justification. One existing CLI oracle has substantial private fixture/setup surface at 34–306 and cross-mode tests; no production importers. Splitting requires exporting/duplicating that surface. Longest suite callback 1162–1371; deepest explicit nesting 2 at 198–201; 11/11 commits. New root cases go in a separate focused test file, without migrating the existing suite. |
| `bin/lib/reasoning-effort.mjs` | 715 / 700 | Keep-whole for this bounded change. The effort-resolution contract shares validation/constants and one plugin integration; only path/state/trace boundaries change. Sections 97–142, 145–251 and 277–715 are structured supporting parts of that contract. Public consumers are the plugin and focused effort tests; no independent production consumer requires an extraction. Longest function `resolveEffortVariant` 466–494; deepest control nesting 3 in marker scanning 112–116; 9/9 commits. No new production layer is justified. |
| `bin/reasoning-effort.spec.test.mjs` | 448 / 300 | Keep-whole. A single existing public-contract oracle; shared fixtures support resolver, state and trace assertions. Only its obsolete root assertion at 384–389 is superseded. No external importers; splitting for this assertion would move unrelated tests. Longest provider-options suite 217–371; bounded nesting in variant fixtures, not a complex runner; 7/7 commits. |
| Other measured source/test files in this map | Below applicable signal | Plugin 533; temp helper 148; declarations 35/146; Python effort helper 216; temp tests 176; effort CLI tests 155; content tests 175/145; capability spec 267; effort impl tests 281; vocabulary spec/impl tests 164/119; lifecycle spec 55; installer impl tests 264. No size-triggered split. |
| Markdown and generated files | Excluded by helper | Update owning content or regenerate; no source-size verdict. |

Re-measure touched files at execution. If a change introduces an independent concern, apply the
size-assessment workflow and obtain a ruling instead of silently expanding this plan.

## Baseline verification

| Command | Observed result |
|---|---|
| `npx tsc --noEmit` | Passed |
| `node --test bin/tmp-hygiene.impl.test.mjs bin/reasoning-effort.spec.test.mjs scripts/effort.spec.test.mjs scripts/reasoning-effort-content.spec.test.mjs plugin/effort-capability.spec.test.mjs` | 64 tests passed |
| `node --test scripts/install_agents.spec.test.mjs scripts/install_agents.impl.test.mjs scripts/hygiene-content.spec.test.mjs plugin/temp-lifecycle.spec.test.mjs` | 90 tests passed |
| `node bin/codeops-test.mjs check --strict` | `map ok` |
| `npm run verify` after plan authoring | Passed: type-check, 1,440 tests, version parity 4.0.1; no tests failed or skipped |

The initial worktree was clean. These 154 existing tests establish only baseline behavior.
No requested feature tests or implementation have been written.

## Plan validation

- Nine required documents and all local Markdown links validated.
- The approved correction reduces 51 tasks to 19. Re-scan parser validation reports `Ready`,
  all 19 not started, no problems and no warnings; the test-map strict check reports `map ok`.
- Thirty-one concrete specification cases are declared: ST-27a/27b partition the former ST-27;
  other IDs are unchanged. Each phase starts with a red-first session.
- The authored-plan specialist's three findings were incorporated without expanding the
  implementation scope. Existing local catalogs are included in regeneration.
- Roadmap T-14 is linked at `Plan Preflighted` after the passing iteration 2 report; other stages
  are unchanged. Roadmap counter validation remains part of final verification.
- Iteration 1 found two major and four minor plan defects; the user authorised the six bounded
  corrections and checklist consolidation. Iteration 2 verified all six with no residual or new
  findings in [00-preflight-report.md](00-preflight-report.md). The full gate passed again:
  type-check, all 1,440 tests with no failures/skips, and version parity 4.0.1. All new
  feature/live-acceptance evidence remains execution work.
- Cleanup: the temporary external planning copy was removed after the authorised move.
  No scratch files were created in the repository; test suites managed their own fixtures.
