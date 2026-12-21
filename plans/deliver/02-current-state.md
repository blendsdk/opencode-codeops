# Current State: deliver — Take a Tracker Issue Through CodeOps

> **Document**: 02-current-state.md
> **Parent**: [Index](00-index.md)

## Existing Implementation

### What Exists

- **Skills:** `make-plan`, `preflight`, and `exec-plan` own the planning, audit, and execution
  contracts. Their decision pauses are chat-based today: `skills/make-plan/SKILL.md:211-213,354-356,421`,
  `skills/preflight/SKILL.md:201-207`, `skills/exec-plan/SKILL.md:86-92,348-353`. No `skills/deliver`
  exists.
- **Shared contracts:** `_shared/auto-design.md:12-32,126-129` allows only
  `make-requirements`, `make-plan`, `preflight`, and `exec-plan` as supported workflows and
  activates only from one exact `--auto-design` token. `_shared/layout-convention.md` owns flat and
  nested paths. `_shared/issue-capture.md` owns candidate batching and the tracking/dashboard
  markers; `_shared/ci-watch.md` owns the bounded CI watch.
- **Adapter (`scripts/codeops_repo.py`):** prints one neutral JSON envelope and delegates to `gh`
  with argv lists. `API_TEMPLATES` (`:138-171`) has no `GET /user` and no plain
  `GET /repos/{owner}/{repo}/branches/{branch}`. `command_detect` (`:1664-1694`) is best-effort and
  returns provider, repositories, visibility, CLI, and `signedIn` only. `issue get --full`
  (`:1976-2013`) returns issue/comments with `truncated` at the comment cap. `map_comment`
  (`:1459-1470`) returns `author`, `authorAssociation`, `createdAt`, `url`, and `external: true`.
  `_ensure_comment` (`:2288-2299`) dedupes exact text or operation marker across every comment
  author. `_validate_ref` (`:2697-2702`) rejects `:` and allows `/`; branch API paths already
  URL-encode with `urllib.parse.quote(..., safe="")` (e.g. `:1870`). `Runner._run`
  (`:735-780`) maps timeout on mutations to `timeout-unknown`, and `_gh_command` (`:728-733`)
  prefixes non-`api`/`auth` subcommands with `-R <host/owner/repo>`. `require_capture`
  (`:1324-1334`) is the existing `repo.enabled` consent gate. No `pr` command exists.
- **Plan parser (`scripts/codeops_plan.py`):** `discover_plans` (`:466-478`) finds only directories
  containing `99-execution-plan.md`; `parse_implements` (`:108-124`) canonicalizes bare `#N` and
  keeps `gh:N`/`gh:owner/repo#N`; `mark` writes `[ ]`/`[~]`/`[x]`/`[!]` states but has no way to
  reopen a blocked task except a sanctioned hand edit
  (`skills/exec-plan/execution-protocol.md:571-573`). No deliver-register discovery exists.
- **Preflight evidence:** plan reports are saved as `00-preflight-report.md` with a free-form
  status header; `skills/preflight/report-format.md:254-257` requires comparing the recorded
  artifact hash but defines no machine-readable field or algorithm. Existing plan reports vary in
  shape (e.g. `plans/live-task-progress/00-preflight-report.md:10-13` has a combined content hash;
  others inline hashes in prose).
- **Command pattern:** `bin/lib/enhance-command.mjs` exports parser/builder/register functions with a
  `.d.mts` declaration; `plugin/index.ts:556-566` registers `/enhance` behind feature detection and
  logs one content-free warning on failure. `plugin/enhance-command.spec.test.mjs:233-234` pins the
  registered command list to `["enhance"]`.
- **Tests and map:** `node --test` suites live beside `scripts/`, `bin/`, and `plugin/`; content
  suites scan shipped Markdown. `codeops/test-map/content.json` lists content test files
  explicitly; `scripts/**/*.test.mjs`, `bin/**/*.test.mjs`, and `plugin/**/*.test.mjs` are globbed
  by their groups. Full gate is `npm run verify`; task/phase gates use
  `bin/codeops-test.mjs run --gate task|phase --baseline HEAD`.

### Relevant Files

| File | Purpose | Changes Needed |
|---|---|---|
| `scripts/codeops_repo.py` | Single tracker/CI adapter | Add `/user` + branch allowlist, `detect` fields + `--strict`, `branch get`, `pr create`, own-account comment dedupe; reuse existing `require_capture` |
| `scripts/codeops_repo_fixtures.mjs` | Fake `gh`/`git` harness | Add `/user` and default-branch defaults, `pr` command dispatch, `git rev-parse HEAD`, login fixture support |
| `scripts/codeops_plan.py` | Read-only plan parser + mark | Add `deliver-plan` discovery only; keep existing mark states and sanctioned hand-edit restore |
| `bin/lib/deliver-command.mjs`, `.d.mts` | New `/deliver` command helper | Create modeled on `enhance-command` |
| `plugin/index.ts` | Plugin setup/registration | Register `/deliver` with feature detection and one warning |
| `scripts/codeops_deliver.py` | New protocol/state helper | Create (AR-29) |
| `scripts/codeops_deliver_workspace.py` | New local git workspace helper | Create (AR-29) |
| `skills/deliver/SKILL.md` | New coordinating skill | Create (FR-1 … FR-14) |
| `skills/make-plan/SKILL.md` | Planning skill | `--rd`/`--plan-dir`/`--scope-baseline` inputs, issue folder/resume seam, trusted baseline, question routing; normal roadmap routing |
| `skills/preflight/SKILL.md`, `report-format.md` | Preflight skill/report | Pass-status + design digest contract, `--continue`/stale routing, deliver fix authority, question routing |
| `skills/exec-plan/SKILL.md`, `execution-protocol.md`, `commit-modes.md` | Execution skill/references | Deliver resume/stop mapping, `[!]` restore, headless candidate override, plan-end evidence |
| `_shared/auto-design.md` | Auto-design policy | Add deliver root workflow and context propagation |
| `_shared/layout-convention.md` | Layout paths/ids | Add deliver to the layout-aware skill list |
| `_shared/issue-capture.md` | Capture protocol | Add deliver command-line override and TUI exception |
| `_shared/ci-watch.md` | CI watch protocol | Document deliver stop mapping / bounded wait (owner stays here) |
| `skills/git-commit/SKILL.md`, `skills/issues/SKILL.md` | Commit/issue contracts | Fix `Refs:` trailer wording in `issues`; preserve PR-body `Refs` distinction |
| `README.md`, `CHANGELOG.md` | User/release docs | Add `/deliver`, headless setup, timeout/duration guidance, recorded sandbox checklist, new adapter/helper changes |
| `plugin/enhance-command.spec.test.mjs` | Existing plugin command test | Update expected command list to include `deliver` |
| `codeops/test-map/content.json` | Content test list | Register new content spec/impl files |

## File-size verdicts

Planning-time measurement on 2026-12-21 (helper `codeops_file_size.py measure`):

| Path | Lines | Verdict | Reason / AR |
|------|-------|---------|-------------|
| `scripts/codeops_repo.py` | 4,297 | keep-whole (current row) | Existing row: one adapter boundary sharing one allowlist/scrub/envelope choke point; a split is a follow-up plan. No new row recorded. AR-3 |
| `scripts/codeops_plan.py` | 651 | under threshold | Source threshold 700; no verdict needed. Re-measure at phase end after the extension. |
| `scripts/codeops_repo_fixtures.mjs` | 676 | under threshold | Source threshold 700; keep additions minimal; judge at phase end if it crosses. |
| `plugin/index.ts` | 579 | under threshold | Source threshold 700. |
| `plugin/enhance-command.spec.test.mjs` | 248 | under threshold | Test threshold 300. |
| `_shared/*.md`, `skills/**/*.md`, `README.md`, `CHANGELOG.md`, `codeops/test-map/content.json` | — | excluded | Docs/config/data are excluded by the size helper. |

New files (`scripts/codeops_deliver.py`, `scripts/codeops_deliver_workspace.py`,
`bin/lib/deliver-command.mjs`, `skills/deliver/SKILL.md`, and new test files) are not judged at
planning; each is designed with one concern and is measured at its phase end.

## Gaps Identified

### Gap 1: No coordinator, command, or adapter PR/read extensions

No skill chains the gates for one issue, no `/deliver` command exists, and the adapter cannot read
the authenticated login, a branch tip, or open PRs, open a PR, or safely dedupe comments by author.
The plan adds `03-01` … `03-04` to close this gap with deterministic tests.

### Gap 2: The deliver state machine has no deterministic owner

Parked question formats, answer precedence, body-hash rework, preflight staleness, workspace
predicates, and the rerun/done stage order are currently prose-only rules with no test seam. The
plan adds the two stdlib helpers and the plan-helper extension (`03-02`, AR-29) and wires the skill
to them (`03-04`).

### Gap 3: Owning skills and shared contracts do not know deliver

`_shared/auto-design.md` does not allow `deliver`; make-plan/preflight/exec-plan ask in chat and
have no linked-RD input, blocked-task restore, preflight digest, or headless candidate override;
the issues skill still has a `Refs #n` commit wording inconsistency. `03-05` wires these owners and
updates docs.

## Dependencies

### Internal Dependencies

- RD-07 adapter contract (`scripts/codeops_repo.py`) — extended, not replaced (RD-13 depends on it).
- RD-08 `repo.enabled` consent (`scripts/codeops_config.py`, `codeops_repo.require_capture`).
- RD-09 issue capture contract (`_shared/issue-capture.md`), RD-10 issue references/plans
  (`scripts/codeops_plan.py`, `skills/make-plan`, `skills/exec-plan`), RD-11 CI watching
  (`_shared/ci-watch.md`).
- Existing test harness/fake CLI (`scripts/codeops_repo_fixtures.mjs`), test map, installer skill
  discovery, and `/enhance` plugin registration pattern.

### External Dependencies

- `gh` CLI (minimum 2.103.0), Git, Python 3.8+ stdlib, Node 24 test runner; no new package.
- OpenCode 2.x host with command/question APIs; headless cancellation messages verified on
  installed OpenCode 2.5.1 (AR-16).

## Risks and Concerns

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Adapter `scripts/codeops_repo.py` grows past a comfortable size or mixes concerns | Medium | Medium | Phase-end size check; current keep-whole row; extend existing helpers rather than restructure |
| Own-account comment dedupe changes existing comment tests | High | Low | Update fixtures/tests deliberately in Phase 1; add untrusted-suppression regression case |
| OpenCode non-interactive message text differs on other 2.x hosts | Medium | Medium | Exact 2.5.1 patterns; unknown cancellation never parks/assumes; document verified version (AR-16) |
| Preflight digest normalization diverges from report format | Medium | Medium | One helper + report-format update + AC-16 tests; legacy reports treated stale |
| Live tracker/branch behavior cannot be exercised in the test suite | Medium | Medium | Fake `gh`/`git` contracts for all deterministic paths; optional recorded sandbox steps for runtime only |
| Git fetch of base adds network failure path | Low | Medium | Fail closed with `base-unavailable`; no working-tree mutation; rerun safe |
| Cross-repository PR from an organization-owned fork is unsupported by installed gh 2.103.0 `--head` (external CLI limitation) | Low | Medium | Adapter follows FR-15 and passes the rendered `<owner>:<branch>` head; gh failure propagates through existing `_map_failure` closed codes (generic `cli-error`) / `follow-up-failed` with delivery pushed; no plan-local owner restriction; upgrade gh or use a user-owned fork |
| Content tests exceed test size signal | Medium | Low | Split skill-content and wiring-content suites; measure at phase end |
