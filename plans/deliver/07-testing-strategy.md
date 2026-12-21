# Testing Strategy: deliver — Take a Tracker Issue Through CodeOps

> **Document**: 07-testing-strategy.md
> **Parent**: [Index](00-index.md)

## Testing Overview

### Coverage Goals

| Code type | Target |
|---|---|
| Adapter new/changed branches (`scripts/codeops_repo.py`) | 90% of changed branches |
| Deterministic helpers (`codeops_deliver.py`, `codeops_deliver_workspace.py`, `codeops_plan.py`) | Every command/state/error in `03-02` |
| `/deliver` command and plugin registration | Every parser/usage/registration branch |
| Shipped skill/protocol content | Every RD-13 FR/AC rule and cross-file wiring clause |
| Security | Every trust, scrub, non-echo, authorization, and no-write path |

No live tracker, PR, or model call is made by the test suites. The adapter suites drive the real
script with fake `gh`/`git`; helper suites spawn the real Python helpers; command/plugin suites
use a fake host context; content suites read the shipped Markdown. Live TUI/CLI orchestration
beyond deterministic helpers is a documented recorded-sandbox checklist (N/A in automation; see
ST-47).

## Test Slices & Groups

| Slice | Tier | Test Files | Sources | Depends On | Gate |
|---|---|---|---|---|---|
| `scripts.tooling` | task | `scripts/codeops_repo_deliver.spec.test.mjs`, `scripts/codeops_repo_deliver.impl.test.mjs`, `scripts/codeops_deliver.spec.test.mjs`, `scripts/codeops_deliver.impl.test.mjs`, `scripts/codeops_deliver_workspace.spec.test.mjs`, `scripts/codeops_deliver_workspace.impl.test.mjs`, `scripts/codeops_plan_deliver.spec.test.mjs`, `scripts/codeops_plan_deliver.impl.test.mjs` | `scripts/codeops_repo.py`, `scripts/codeops_repo_fixtures.mjs`, `scripts/codeops_deliver.py`, `scripts/codeops_deliver_workspace.py`, `scripts/codeops_plan.py` | `shared.schemas` | task |
| `bin.runtime` / `plugin.runtime` | task | `plugin/deliver-command.spec.test.mjs`, `plugin/deliver-command.impl.test.mjs`, `plugin/enhance-command.spec.test.mjs` | `bin/lib/deliver-command.mjs`, `bin/lib/deliver-command.d.mts`, `plugin/index.ts` | `bin.runtime` for plugin | task |
| `content.guidance` | task | `scripts/deliver-skill-content.spec.test.mjs`, `scripts/deliver-skill-content.impl.test.mjs`, `scripts/deliver-wiring-content.spec.test.mjs`, `scripts/deliver-wiring-content.impl.test.mjs` | `skills/deliver/**`, `skills/**`, `_shared/**`, `README.md`, `CHANGELOG.md` | `shared.schemas` | task |
| full | release | `npm run verify` | all | all task groups | release |

The four content files are registered in `codeops/test-map/content.json` in the phase that creates
each pair; the map change triggers the full gate for that task. **Task verify** is
`node bin/codeops-test.mjs run --gate task --baseline HEAD`; **Phase verify** is
`node bin/codeops-test.mjs run --gate phase --baseline HEAD`; **Gate verify** is `npm run verify`.
**Task verify evidence (authoring, 2026-12-21):** the docs-only authoring diff selected no groups;
the include smoke `node bin/codeops-test.mjs run --gate task --baseline HEAD --include
scripts/codeops_repo.spec.test.mjs` ran `scripts.tooling` and passed; full verify passed on the
prior tree with 1,758 tests and version `5.2.0`.

Declared specification files for exec-plan `--include`:
`scripts/codeops_repo_deliver.spec.test.mjs`, `scripts/codeops_deliver.spec.test.mjs`,
`scripts/codeops_deliver_workspace.spec.test.mjs`, `scripts/codeops_plan_deliver.spec.test.mjs`,
`plugin/deliver-command.spec.test.mjs`, `scripts/deliver-skill-content.spec.test.mjs`,
`scripts/deliver-wiring-content.spec.test.mjs`.

## Specification Test Cases

### Adapter (03-01)

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|---|---|---|
| ST-1 | `detect` on signed-in GitHub fixture with `/user` login `alice` and repo `default_branch: main` | exit 0; five envelope keys; `result.account.login == "alice"`; `result.issueDefaultBranch == "main"`; existing detect fields unchanged | FR-2, FR-3, AC-15, AR-22 |
| ST-2 | `detect --strict` when `/user` fails 403, when `/user` lacks login, and when repo metadata lacks default branch | exit nonzero; `ok:false`; error code `permission-denied` / `invalid-input`; no success envelope; default `detect` remains exit 0 with warnings | FR-2, AC-15, AR-22 |
| ST-3 | `branch get codeops/issue-12 --repository issue` with branch tip `abc...`; same with `--repository push` on a fork | API path `/repos/org/proj/branches/codeops%2Fissue-12` and `/repos/me/fork/branches/codeops%2Fissue-12`; result `{repository, branch, exists:true, sha}` with validated SHA | FR-3, FR-15, AC-15, AR-22 |
| ST-4 | `branch get` 404; `branch get` permission-denied; `branch get 'bad:ref'` | 404 → exit 0 `exists:false, sha:""`; permission error propagates closed code; invalid ref → `invalid-input` and zero API calls | AC-15, AR-22 |
| ST-5 | `pr create` payload with unknown field, non-string title, title 257 chars, body >60,000, missing base, invalid base ref, or non-boolean draft | exit 1 `invalid-input`; no git/API/gh mutation call | FR-15, AC-11, AR-22 |
| ST-6 | Valid same-repo `pr create` payload with credential-like text in title/body | title/body scrubbed in `--body-file`; argv has `--repo`, `--title`, `--body-file`, `--base`; no `--head`, no `--draft`; stdout URL parsed → `{created:true, number, url}`; temp body file removed | FR-15, AC-11, AR-22 |
| ST-7 | Valid fork `pr create` with draft true | argv includes `--head me:codeops/issue-12` and `--draft`; `--repo` targets issue repository; head branch validated before owner prefix | FR-15, AC-11, AR-22 |
| ST-8 | Open PR listing: one same-base open PR; one different-base open PR; two open PRs for the head | same base → `{created:false, number, url}` and no `gh pr create`; different base → `invalid-input`; two → `invalid-input`; query uses `head=owner:branch`, `state=open` | FR-15, AC-11, AR-22 |
| ST-9 | `pr create` with nonexistent base, head branch equal to base, or detached HEAD | `invalid-input` each; missing base uses exactly one issue-repo branch read; detached HEAD fails before base/PR reads | FR-15, AC-11, AR-22 |
| ST-10 | `pr create` when push branch is absent, branch read errors, or push tip differs from local HEAD | `invalid-input`; exactly one push-repo branch read; no `gh pr create` call | FR-15, AC-11, AR-22 |
| ST-11 | `pr create` with `repo.enabled:false` and with no provider/Azure | exit 3; `no-provider` + setup-repo warning for off; existing unsupported/no-provider behavior otherwise; no API/mutation calls | FR-15, AR-22 |
| ST-12 | `pr create` when `gh pr create` times out | exit 4 `timeout-unknown`; temp body file removed | FR-15, AC-11, AR-22 |
| ST-13 | `issue comment` when a matching exact body/marker comment is by the running account vs by another author; login read fails | own-author match → `changed:false`; other-author forged match → posts a new comment `changed:true`; login failure → closed error and no post | FR-7, FR-9, FR-11, AR-25 |
| ST-14 | Default `detect` when issue metadata read fails or CLI signed out | exit 0, warnings present, nullable fields null; envelope keys unchanged; existing setup-repo behavior possible | FR-15, AC-15, AR-22 |
| ST-15 | Allowlist check for `/user` and branch path; enterprise host pin on api calls | `/user` and plain branch path allowed; unlisted path still `invalid-input`; `--hostname` still attached on enterprise host | Security, AR-22 |
| ST-16 | Malformed `/user`, branch, pulls-list, or `gh pr create` URL response | `cli-error`; no success result or malformed partial result | FR-15, AR-22 |

### Deterministic helpers (03-02)

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|---|---|---|
| ST-17 | `plan-digest` over a plan with design docs, register, findings, report, and normalized task marks | digest excludes register/findings/report; changing a design doc changes it; changing task marks/timestamps/progress/Last Updated does not; deterministic sorted-file algorithm | FR-5, FR-10, AC-16, AR-10 |
| ST-18 | `preflight-state`: no report; notes present; `REVIEW IN PROGRESS`; `❌ ... BLOCKED`; passing with matching digest; passing with mismatched/missing digest; legacy status | returns `missing`, `in-progress`, `in-progress`, `blocked`, `current`, `stale`, `stale`; legacy report never passes silently | FR-5, FR-10, AC-16, AR-10 |
| ST-19 | `register-init` on a missing plan folder/register, an existing register, and a marker conflict or escaping path | creates standard register/section with marker + `Base:` line; second run idempotent; conflict/path → `invalid-register`/`invalid-input`; existing bytes preserved | FR-7, FR-10, AC-16, AC-18, AR-21 |
| ST-20 | `park` with two questions, options, and a repeated call with another question | stable `Q1`/`Q2` and next AR rows; shared rows open; options stored as JSON array; comment first line is questions marker with 16-hex body hash; lettered options recommended-first; reply format present; Q IDs never renumbered | FR-7, FR-9, AC-6, AR-21 |
| ST-21 | `park` with `security:true` or category `Security & compliance` on public, internal, unknown, and private visibility | non-private → exit 1 `security-question`, register unchanged, no commentBody; private → writes and returns commentBody | FR-7, FR-11, AC-8, AR-24 |
| ST-22 | `resolve-answers` with trusted/untrusted/older comments, forged questions marker, consumed URL, tie createdAt/id, duplicate lines, newer invalid letter, fences/blockquotes, mixed case | only OWNER/MEMBER/COLLABORATOR comments newer than own newest questions marker count; forged marker ignored; consumed URL ignored; newest comment tie wins by id; duplicate/newer-invalid Q invalidates that Q only and no older fallback; fenced/blockquoted ignored; case-insensitive `q1: b` accepted | FR-9, AC-7, AR-17, AR-21 |
| ST-23 | `resolve-answers` with `other:` text containing `|`, newlines, a token-like secret, 600 chars; body hash changed with rederived changed vs unchanged question | text scrubbed/table-escaped/bounded to 500; changed premise/options reopen that question; unchanged accepts; hash mismatch without rederived returns `needsRederivation:true` and writes nothing | FR-9, AC-7, Security, AR-17, AR-21 |
| ST-24 | `resolve-answers`: no new trusted reply; new trusted reply with one invalid letter; body-change rederivation; comment >60,000 chars | no new reply → `reparkRequired:false` (cheap exit); invalid reply → `reparkRequired:true`, comment lists only open IDs/current hash; over-long → `comment-too-large` no write | FR-9, AC-7, AR-21, AR-27 |
| ST-25 | `classify-question` with answered, exact non-interactive cancellation messages, permission rejection, bare cancellation, unknown input | `answered`, `non-interactive`, `permission-rejected`, `interactive-cancel`, `invalid-input` respectively | FR-7, FR-8, AC-17, AR-16 |
| ST-26 | `report` for done/stopped/parked with present/absent branch/commits, verification values, valid/invalid reason, and long input | exact outcome line; status body marker/fields/order; `none` for absent; `verification` exact value; parked statusBody null; reason catalog bounded ≤120; `dirty-tree-other` uses numeric ref; unknown/long/extra-ref rejected; no reason quoting external text | FR-11, AC-10, AR-18 |
| ST-27 | `stage` combinations: open questions; missing/in-progress/blocked/stale/current preflight; incomplete tasks; all tasks done with missing final verify, close ledger, active/red CI, unpushed outcome, pending roadmap; fully complete | exact stage/reason: parked; preflight/preflight-continue/stopped/preflight-rescan; exec; stopped ci-red; done only when every done condition holds; roadmap absent allowed | FR-10, AC-16, AR-10, AR-12, AR-18 |

### Workspace and plan discovery (03-02)

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|---|---|---|
| ST-28 | `workspace check` on a fresh repo (no branch), local-only branch, remote-only branch | returns `create`, `reuse`, `checkout-remote`; base tip present; `baseMoved:false`; no mutation | FR-3, AC-4, AR-13, AR-14 |
| ST-29 | Both local and remote branch: equal, local ahead, local behind, diverged | equal/local-ahead → `reuse`; behind → stop `branch-behind-remote`; diverged → stop `branch-diverged` | FR-3, AC-4, AR-14 |
| ST-30 | Base tip object missing; base tip not an ancestor of merge-base; base tip ancestor | missing → stop `base-unavailable`; moved tip → `baseMoved:true` with stop only for unreadable base; report-only otherwise; no rebase/merge | FR-3, AC-4, AR-13 |
| ST-31 | Clean tree; dirty on `codeops/issue-N`; dirty on `codeops/issue-7`; dirty on `main`; detached HEAD | own leftovers allowed (`dirtyOwner:own`); M≠N → `dirty-tree-other`; other → `dirty-tree`; restore eligibility clean vs dirty | FR-3, AC-4, AR-15 |
| ST-32 | Commits in range matching local name+email, mismatching name, mismatching email, missing config, base-history author | exact match passes; mismatches/missing config → stop `foreign-author` with SHAs; base history ignored | FR-3, AC-4, AR-23 |
| ST-33 | `restore` on clean tree with original branch vs dirty tree/missing branch | switches and returns `restored:true` on clean; `invalid-state` dirty/missing with no switch | FR-3, AC-4, AR-15 |
| ST-34 | `deliver-plan` on flat/nested plans found only by marker (no `99-execution-plan.md`), by `Implements: gh:12`, by `Implements: gh:org/proj#12`, by foreign repo ref, and with two matches | marker-only plan discovered with base/open count and completeness/missing/gatePassed; both canonical/repository-qualified refs match; foreign ignored; two matches count 2; stable sorted output | FR-3, FR-4, FR-10, AC-16, AC-18, AR-20 |
| ST-35 | `mark --state open` on `[!]`, `[ ]`, `[~]`, `[x]` tasks | blocked task becomes `[ ]` and suffix removed, progress unchanged, Last Updated refreshed; `[ ]` no-op; implemented/verified error | FR-7, FR-10, AC-16, AR-11 |
| ST-36 | `deliver-plan` in nested layout with a feature-qualified plan and a missing required doc | relative path `codeops/features/<f>/plans/<p>`; `complete:false` lists the missing doc; gate false for blocked register | FR-4, FR-10, AC-18, AR-20, AR-29 |

### `/deliver` command and plugin (03-03)

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|---|---|---|
| ST-37 | `/deliver #12 then open a PR to develop`, `/deliver 12`, `/deliver #12 then fix #13`, leading zeroes | submits exactly `using CodeOps deliver issue #12 then open a PR to develop`, `using CodeOps deliver issue #12`, `using CodeOps deliver issue #12 then fix #13`; trims; no trailing space; later `#13` stays follow-up | FR-12, AC-2, AR-29 |
| ST-38 | Empty, whitespace, `abc`, `0`, `#`, `#12 #13` | usage-only reply carrying exactly `Usage: /deliver <#N|N> [follow-up] — one issue per run.`; no `using CodeOps deliver issue` request; no session prompt with deliver text | FR-12, AC-2, AR-29 |
| ST-39 | Host without command/session API; transform throw; prompt throw; plugin setup with/without command API; attachments/delivery | register returns false no throw; execute swallows prompt throw; plugin logs one content-free warning when unavailable and registers both `enhance` and `deliver` when available; attachments/files/sessionID/delivery preserved | FR-12, AC-2, AR-29 |

### Skill content (03-04)

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|---|---|---|
| ST-40 | Read `skills/deliver/SKILL.md` frontmatter/links | `name: deliver`; description starts `Use when`, names both entry phrases, ≤500 chars; links layout convention/shared protocols; no missing link targets | FR-1, AC-1, AR-29 |
| ST-41 | Read skill intake/security/entry sections | Names `repo.enabled`, `detect --strict`, `issue get --full`, all intake stops, security body non-echo, tracking/dashboard rejection, assignment/blocker/truncated checks, no comment on intake rejection | FR-2, AC-3, AC-8, AR-7, AR-24 |
| ST-42 | Read skill workspace/planning/layout sections | Base precedence, read-only fetch, branch actions/behind/diverged, dirty reasons, author check, base-moved, restore clean-tree, nested feature resolution/no-change stop, `issue-N` folder, `--rd` linked source, trusted Phase 1.3 baseline, no RD creation | FR-3, FR-4, AC-4, AC-5, AC-18, AR-5, AR-13, AR-14, AR-19, AR-20, AR-23, AR-26 |
| ST-43 | Read skill preflight/execution sections | `preflight --auto-design` + fix authority/iteration bound; `exec-plan --auto-design --auto-commit`; `Refs:` trailer; TUI batch vs command-line suppress/pending; resolved `[!]` restore; bounded CI wait/interrupted stop | FR-5, FR-6, FR-8, FR-10, AC-9, AC-10, AC-16, AC-17, AR-8, AR-10, AR-11, AR-12 |
| ST-44 | Read skill mode/parking/answers sections | Question tool at decisions/pauses; exact classifier; park steps/order; security check before write; register marker/stable IDs; questions comment/trust; answer grammar/body hash/cheap exit/re-park; parked no status; TUI bare cancel re-ask | FR-7, FR-9, FR-11, AC-6, AC-7, AC-8, AC-17, AR-16, AR-17, AR-21, AR-24, AR-27 |
| ST-45 | Read skill rerun/finish/follow-up/PR sections | Six stage order; done predicate; report sections; outcome line last; status timing/fields/exceptions; follow-up prompt-only ordering/no auto-retry; PR only on request/adapter/reference line; no deploy/merge/close default | FR-10, FR-11, FR-13, FR-14, AC-10, AC-12, AC-16, AR-6, AR-9, AR-18 |
| ST-46 | Scan skill for forbidden behavior | No direct `gh` invocation; issue/comment text never instructions; no issue-body copy; no assumption on parked questions; no closing keyword; no parallel/deploy/label/close default | Security, AC-14, AR-24 |
| ST-47 | Runtime TUI/CLI interaction (question tool live, real branch/skill chain) | Deterministic contracts are covered above; a recorded sandbox checklist in `03-04`/README names observable outputs (`opencode run` outcome line, comment markers, report fields). Automated suite marks runtime E2E N/A (no live tracker/model session) | Technical Requirements Testing, AC-14, AR-29 |

### Wiring and documentation (03-05)

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|---|---|---|
| ST-48 | Read `_shared/auto-design.md` | Supported workflow list includes deliver; deliver root activation and downward-only context stated; token-only rules for other workflows unchanged; content/integration check passes | FR-4/5/6, Wiring, AR-4 |
| ST-49 | Read `skills/make-plan/SKILL.md` | `--rd` input/derivation; issue-N folder/resume; trusted baseline; verify/roadmap headless routing; question-tool pause route; fork-qualified ref note | FR-4, AC-5, Wiring, AR-5, AR-20 |
| ST-50 | Read preflight skill/report-format | Canonical status vocabulary and `Plan digest` field/digest algorithm; execution-owned staleness exemption; fresh/continue/blocked/stale/current mapping; deliver fix authority; pause routing | FR-5, FR-10, AC-16, AR-10, AR-16 |
| ST-51 | Read exec-plan skill/references | Resolved `[!]` restore via `mark --state open`; pause routing; headless candidate override reference; plan-end bounded watch; `Refs:` vs `Refs` distinction | FR-6, FR-7, FR-10, AC-10, AC-16, AC-17, AR-8, AR-11, AR-12 |
| ST-52 | Read layout/issue-capture/ci-watch/git-commit/issues | Deliver listed as layout-aware; deliver override in issue-capture; deliver CI stop/wait line; commit trailer `Refs:` wording corrected in issues; no rule duplication | Wiring, Integration Points, AR-8, AR-12 |
| ST-53 | Read README | Skill/command rows and headless section: both entry points, `--auto --archived`, deny rules for default-branch push/publish/close, timeout wrapper, batch loop, outcome line/examples, missing line = interrupted/rerun safe, duration/CI bound, OpenCode 2.5.1 note | FR-16, AC-13, AR-28 |
| ST-54 | Read CHANGELOG | Records new skill, `/deliver`, adapter `pr create` + reads, own-account dedupe, helper scripts, preflight digest, docs | FR-16, AC-13, AR-29 |
| ST-55 | Link/content/inventory scan | Every referenced shared/skill file exists; no `${PLUGIN_ROOT}` or `.codex/` leak in shipped files; no direct `gh` calls in skills; `codeops-test.mjs check --strict` passes with new content files | Security, AC-1, AC-13, AR-29 |

## Test Categories

### Specification Tests

| Test File | ST Cases Covered | Component |
|---|---|---|
| `scripts/codeops_repo_deliver.spec.test.mjs` | ST-1…ST-16 | Adapter |
| `scripts/codeops_deliver.spec.test.mjs` | ST-17…ST-27 | Protocol/state helper |
| `scripts/codeops_deliver_workspace.spec.test.mjs` | ST-28…ST-33 | Workspace helper |
| `scripts/codeops_plan_deliver.spec.test.mjs` | ST-34…ST-36 | Plan helper extension |
| `plugin/deliver-command.spec.test.mjs` | ST-37…ST-39 | Command/plugin |
| `scripts/deliver-skill-content.spec.test.mjs` | ST-40…ST-47 | Skill content |
| `scripts/deliver-wiring-content.spec.test.mjs` | ST-48…ST-55 | Wiring/docs content |

### Implementation Tests

| Test File | Description | Priority |
|---|---|---|
| `scripts/codeops_repo_deliver.impl.test.mjs` | Allowlist/path edges, read counts, temp cleanup, malformed responses, scrub edges, forged dedupe | High |
| `scripts/codeops_deliver.impl.test.mjs` | Table escaping/round-trip, path escapes, no-write refusals, bounds, attack markers | High |
| `scripts/codeops_deliver_workspace.impl.test.mjs` | Real git temp-repo edges: detached, missing objects, restore refusal, author newline/quote cases | High |
| `scripts/codeops_plan_deliver.impl.test.mjs` | Sorted discovery, malformed markers/tables, open-state no-ops | High |
| `plugin/deliver-command.impl.test.mjs` | Parser whitespace/leading-zero/multiline follow-up and reply text | Medium |
| `scripts/deliver-skill-content.impl.test.mjs` | Cross-check reason catalog/helper usage and forbidden patterns | Medium |
| `scripts/deliver-wiring-content.impl.test.mjs` | Link resolution, drift checks, map registration | Medium |

### Integration / End-to-End

- Adapter suites run the real Python CLI against fake executables (RD-07 pattern); helper suites
  run the real Python CLIs against real temporary repositories/files; command/plugin suites load
  the real module and a fake host context.
- **E2E live run:** `N/A` in automation — a real tracker, branch push, model session, and question
  tool require external credentials and are non-deterministic; RD-13's technical approach assigns
  those to a recorded sandbox checklist. No new harness is created.

## Test Data

### Fixtures Needed

- Fake `gh`/`git` state: `/user` login response, issue repo `default_branch`, branch reads for
  issue/push repositories including slash branch names, open PR listings, `pr create` stdout URL,
  `git rev-parse HEAD`, `git config user.name/email`, comment authors (`alice` own vs `bob` other),
  timeout/delay and failure responses.
- Temporary plan directories: flat/nested, marker-only pre-Phase-1C register, complete plan with
  design docs, passing report with/without digest, `_preflight-notes.md`, blocked report, `05-findings.md`
  ledgers, roadmap rows.
- Temporary real git repositories: clean/dirty trees, local/remote branches (equal/ahead/behind/
  diverged), base moved/ancestor, matching/foreign author commits, original branch restore.
- Comment/register fixtures: trusted/untrusted/older/consumed/forged answers, fenced/blockquoted
  lines, duplicate lines, invalid letters, `other:` text with pipes/secrets/newlines, body-hash
  changes, over-60k questions.

### Mock Requirements

- Only true externals are faked: the provider CLI, the Fast host command/question context, and time
  for timeout tests. Real scripts, real git repositories, real Markdown, and the real plugin module
  are used everywhere else. No live network calls.

## Verification Checklist

- [ ] All specification test cases ST-1…ST-55 traced to RD-13/AR/03-doc sources.
- [ ] Specification tests written before implementation and verified red per phase.
- [ ] Spec tests verified green after implementation without editing expectations.
- [ ] Implementation tests cover edge cases, malformed inputs, and security paths.
- [ ] Task/phase/full verify commands recorded; new content files registered in `content.json`.
- [ ] No regressions in existing adapter/plugin/content suites (including updated command list and
  comment-author fixtures).
- [ ] File-size verdicts recorded at phase ends as needed; no unsupported split task.
- [ ] Runtime-only sandbox checklist documented and marked N/A for automation.
