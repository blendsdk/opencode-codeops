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
ST-47 and the README section required by 03-05).

## Test Slices & Groups

| Slice | Tier | Test Files | Sources | Depends On | Gate |
|---|---|---|---|---|---|
| `scripts.tooling` | task | `scripts/codeops_repo_detect.spec.test.mjs`, `scripts/codeops_repo_branch.spec.test.mjs`, `scripts/codeops_repo_pr.spec.test.mjs`, `scripts/codeops_repo_comment.spec.test.mjs`, `scripts/codeops_repo_deliver.impl.test.mjs`, `scripts/codeops_deliver_register.spec.test.mjs`, `scripts/codeops_deliver_questions.spec.test.mjs`, `scripts/codeops_deliver_park.spec.test.mjs`, `scripts/codeops_deliver_park_safety.spec.test.mjs`, `scripts/codeops_deliver_answers.spec.test.mjs`, `scripts/codeops_deliver_rederive.spec.test.mjs`, `scripts/codeops_deliver_digest.spec.test.mjs`, `scripts/codeops_deliver_classify.spec.test.mjs`, `scripts/codeops_deliver_report.spec.test.mjs`, `scripts/codeops_deliver_stage.spec.test.mjs`, `scripts/codeops_deliver_workspace.spec.test.mjs`, `scripts/codeops_deliver_workspace_restore.spec.test.mjs`, `scripts/codeops_plan_deliver.spec.test.mjs`, `scripts/codeops_deliver.impl.test.mjs`, `scripts/codeops_deliver_workspace.impl.test.mjs`, `scripts/codeops_plan_deliver.impl.test.mjs` | `scripts/codeops_repo.py`, `scripts/codeops_repo_fixtures.mjs`, `scripts/codeops_deliver.py`, `scripts/codeops_deliver_workspace.py`, `scripts/codeops_plan.py` | — | task |
| `bin.runtime` / `plugin.runtime` | task | `plugin/deliver-command.spec.test.mjs`, `plugin/deliver-command-registration.spec.test.mjs`, `plugin/deliver-command.impl.test.mjs`, `plugin/enhance-command.spec.test.mjs` | `bin/lib/deliver-command.mjs`, `bin/lib/deliver-command.d.mts`, `plugin/index.ts` | `bin.runtime` for plugin | task |
| `content.guidance` | task | `scripts/deliver-skill-entry-content.spec.test.mjs`, `scripts/deliver-skill-execution-content.spec.test.mjs`, `scripts/deliver-skill-finish-content.spec.test.mjs`, `scripts/deliver-skill-content.impl.test.mjs`, `scripts/deliver-auto-design-layout-content.spec.test.mjs`, `scripts/deliver-make-plan-content.spec.test.mjs`, `scripts/deliver-preflight-content.spec.test.mjs`, `scripts/deliver-exec-plan-content.spec.test.mjs`, `scripts/deliver-shared-contracts-content.spec.test.mjs`, `scripts/deliver-docs-content.spec.test.mjs`, `scripts/deliver-wiring-content.impl.test.mjs` | `skills/**`, `_shared/**`, `standards/**`, `agents/**`, `agent-templates/**`, `references/**`, `codeops/**`, `.opencode/**` (the map has no `tests` key; new files are appended to `content.guidance.run.command`. README/CHANGELOG are map `ignorePaths`; Step 4.7 also creates a `scripts/**` spec, so task 4.7 selects `scripts.tooling` and uses direct `node --test scripts/deliver-docs-content.spec.test.mjs` as its scoped task verify) | `shared.schemas` | task |
| full | release | `npm run verify` | all | all task groups | release |

The content files are appended to `content.guidance.run.command` in `codeops/test-map/content.json`
only after each file exists and is green; changing the map triggers the full gate for that task
(record the evidence). Each slice in 99 has ordered `[spec-author]` → `[red-phase]` → implementation
→ green tasks. The red task runs only the Step's `**Red verify**` spec command, records expected
failures, and is an evidence task (not committed); the green task runs the Step's `**Task verify**`
green, promotes `[x]`, and commits the spec plus implementation together. No red spec is present in
a commit, so the full gate stays green at every auto-commit commit; the `03-05` exec-plan wiring
records the Red verify/evidence-task rule.
**Task verify** default is `node bin/codeops-test.mjs run --gate task --baseline HEAD` for
whole-slice green tasks; the plan records scoped direct `node --test <spec>` commands where a slice
file already names the oracle. **Red verify** is the scoped spec command on red-phase evidence
tasks (expected failures only). **Phase verify** is
`node bin/codeops-test.mjs run --gate phase --baseline HEAD`; **Gate verify** is `npm run verify`.
**Task verify evidence (authoring, 2026-12-21):** the docs-only authoring diff selected no groups;
the include smoke `node bin/codeops-test.mjs run --gate task --baseline HEAD --include
scripts/codeops_repo.spec.test.mjs` ran `scripts.tooling` and passed; full verify passed on the
prior tree with 1,758 tests and version `5.2.0`.

Declared specification files for exec-plan `--include`:
`scripts/codeops_repo_detect.spec.test.mjs`, `scripts/codeops_repo_branch.spec.test.mjs`,
`scripts/codeops_repo_pr.spec.test.mjs`, `scripts/codeops_repo_comment.spec.test.mjs`,
`scripts/codeops_deliver_register.spec.test.mjs`, `scripts/codeops_deliver_questions.spec.test.mjs`,
`scripts/codeops_deliver_park.spec.test.mjs`, `scripts/codeops_deliver_park_safety.spec.test.mjs`,
`scripts/codeops_deliver_answers.spec.test.mjs`,
`scripts/codeops_deliver_rederive.spec.test.mjs`,
`scripts/codeops_deliver_digest.spec.test.mjs`, `scripts/codeops_deliver_classify.spec.test.mjs`,
`scripts/codeops_deliver_report.spec.test.mjs`, `scripts/codeops_deliver_stage.spec.test.mjs`,
`scripts/codeops_deliver_workspace.spec.test.mjs`,
`scripts/codeops_deliver_workspace_restore.spec.test.mjs`,
`scripts/codeops_plan_deliver.spec.test.mjs`, `plugin/deliver-command.spec.test.mjs`,
`plugin/deliver-command-registration.spec.test.mjs`,
`scripts/deliver-skill-entry-content.spec.test.mjs`,
`scripts/deliver-skill-execution-content.spec.test.mjs`,
`scripts/deliver-skill-finish-content.spec.test.mjs`,
`scripts/deliver-auto-design-layout-content.spec.test.mjs`,
`scripts/deliver-make-plan-content.spec.test.mjs`,
`scripts/deliver-preflight-content.spec.test.mjs`,
`scripts/deliver-exec-plan-content.spec.test.mjs`,
`scripts/deliver-shared-contracts-content.spec.test.mjs`,
`scripts/deliver-docs-content.spec.test.mjs`.

## Specification Test Cases

### Adapter (03-01)

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|---|---|---|
| ST-1 | `detect` on signed-in GitHub fixture with `/user` login `alice`, repo `default_branch: main`, push remote `origin`, branch `main`; same with `--branch codeops/issue-12` using branch-specific config where `branch.<name>.remote` and `remote.pushDefault` differ | exit 0; five envelope keys; `result.account.login == "alice"`; `result.issueDefaultBranch == "main"`; `result.pushRemote`/`pushRepository` resolved for the selected branch in Git order `branch.<NAME>.pushRemote` → `remote.pushDefault` → `branch.<NAME>.remote` → `origin`/`issueRemote` (pushDefault wins over branch.remote), `result.branch` selected branch; existing detect fields unchanged | FR-2, FR-3, AC-15, AR-22 |
| ST-2 | `detect --strict` when `/user` fails 403, `/user` lacks login, repo metadata lacks default branch, CLI signed out, CLI missing, or no provider/Azure | exit nonzero `ok:false`; error code `permission-denied` / `invalid-input` / `not-authenticated` / `cli-missing` / `no-provider` / `unsupported-host`; no success envelope; default `detect` remains exit 0 with warnings and null fields | FR-2, AC-15, AR-22 |
| ST-3 | `branch get codeops/issue-12 --repository issue` with branch tip `abc...`; same with `--repository push` on a fork and branch-specific push remote where `branch.<name>.remote` and `remote.pushDefault` differ | API path `/repos/org/proj/branches/codeops%2Fissue-12` and the fork push repository resolved for `codeops/issue-12` in Git order `branch.<name>.pushRemote` → `remote.pushDefault` → `branch.<name>.remote` → `origin`/`issueRemote`; result `{repository, branch, exists:true, sha}` with validated SHA | FR-3, FR-15, AC-15, AR-22 |
| ST-4 | `branch get` 404; `branch get` permission-denied; `branch get` read timeout; `branch get 'bad:ref'` | 404 → exit 0 `exists:false, sha:""`; permission error propagates `permission-denied`; read timeout propagates `cli-error` (no `timeout` code); invalid ref → `invalid-input` and zero API calls | AC-15, AR-22 |
| ST-5 | `pr create` payload with unknown field, non-string title, title 257 chars, body >60,000, missing base, invalid base ref, or non-boolean draft; plus valid 60,000-character body with JSON framing; same near-limit framed body for `issue comment`, `issue update`, and `issue create` | invalid cases exit 1 `invalid-input`, no git/API/gh mutation call; valid 60,000-character decoded body is accepted by the shared framing-aware bounded reader for `pr create` and body-bearing issue commands; over-bound decoded body still `invalid-input` | FR-15, AC-11, AR-22 |
| ST-6 | Valid same-repo `pr create` payload with credential-like text in title/body; missing/unsafe `$CODEOPS_TMPDIR` | title/body scrubbed in `--body-file` inside validated `$CODEOPS_TMPDIR`; argv has `--repo`, `--title`, `--body-file`, `--base`; no `--head`, no `--draft`; stdout URL parsed → `{created:true, number, url}`; temp body file removed; missing/unsafe scratch → `invalid-input` before writing/mutation, no OS-temp file | FR-15, AC-11, AR-22 |
| ST-7 | Valid fork `pr create` with draft true; fork whose push owner is an organization name; gh create failure with deterministic generic stderr | fork argv includes `--head <pushOwner>:codeops/issue-12` (both user and organization names rendered) and `--draft`; `--repo` targets issue repository; head branch validated before owner prefix; no extra owner-type read; gh failure propagates through existing `_map_failure` (fixture asserts generic failure → `cli-error`; mapped auth/permission/rate/validation codes retain their names) without local rejection | FR-15, AC-11, AR-22 |
| ST-8 | Open PR listing: one same-base open PR; one different-base open PR; two open PRs for the head | same base → `{created:false, number, url}` and no `gh pr create`; different base → `invalid-input`; two → `invalid-input`; query uses `head=owner:branch`, `state=open` | FR-15, AC-11, AR-22 |
| ST-9 | `pr create` with nonexistent base, head branch equal to base, or detached HEAD | `invalid-input` each; missing base uses exactly one issue-repo branch read; detached HEAD fails before base/PR reads | FR-15, AC-11, AR-22 |
| ST-10 | `pr create` when push branch is absent, push tip differs from local HEAD, branch read returns a provider error, or branch response is malformed | absent/tip mismatch → `invalid-input`; provider error propagates its closed code; malformed response → `cli-error`; exactly one push-repo branch read; no `gh pr create` call | FR-15, AC-11, AR-22 |
| ST-11 | `pr create` with `repo.enabled:false` and with no provider/Azure | exit 3; `no-provider` + setup-repo warning for off (via existing `require_capture`); existing unsupported/no-provider behavior otherwise; no API/mutation calls | FR-15, AR-22 |
| ST-12 | `pr create` when `gh pr create` times out | exit 4 `timeout-unknown`; temp body file removed | FR-15, AC-11, AR-22 |
| ST-13 | `issue comment` and `issue close` when a matching exact body/marker comment is by the running account vs by another author; login read fails; near-limit framed comment payload | own-author match → `changed:false` / no duplicate; other-author forged match → posts a new comment `changed:true`; login failure → closed error and no post; a rendered 60,000-character body with JSON framing/escaping is accepted when decoded body is within `MAX_BODY` | FR-7, FR-9, FR-11, AR-22, AR-25 |
| ST-14 | Default `detect` when issue metadata or `/user` read fails or CLI signed out | exit 0, warnings present, nullable fields `account`/`issueDefaultBranch` null; envelope keys unchanged; existing setup-repo behavior possible | FR-15, AC-15, AR-22 |
| ST-15 | Allowlist check for `/user` and branch path; enterprise host pin on api calls | `/user` and plain branch path allowed; unlisted path still `invalid-input`; `--hostname` still attached on enterprise host | Security, AR-22 |
| ST-16 | Malformed `/user`, branch, pulls-list, or `gh pr create` URL response | `cli-error`; no success result or malformed partial result | FR-15, AR-22 |

### Deterministic helpers (03-02)

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|---|---|---|
| ST-17 | `plan-digest` over a plan with design docs, register, findings, report, and normalized task marks plus exec-plan writes (`Phase baseline tree`, expected-modification-set/scope lines including the observed `plans/file-size-judge/99-execution-plan.md:58` form `· scope: strict`, appended `Fix CI:` task) | digest excludes register/findings/report and all execution-owned metadata/Fix CI lines; changing a design doc or substantive task text changes it; changing task marks/timestamps/progress/Last Updated/baseline/Fix CI does not; paths are plan-folder-relative POSIX sorted lines | FR-5, FR-10, AC-16, AR-10 |
| ST-18 | `preflight-state`: no report/notes; notes only; `REVIEW IN PROGRESS`; `❌ ... BLOCKED`; passing with matching digest; passing with mismatched/missing digest; legacy status; completed pass/blocked report with leftover notes | returns `missing`, `in-progress`, `in-progress`, `blocked`, `current`, `stale`, `stale`; completed report status/digest takes precedence over leftover notes; legacy report never passes silently | FR-5, FR-10, AC-16, AR-10 |
| ST-19 | `register-init` on a missing plan folder/register, an existing register with resolution notes, a marker conflict or escaping path | creates standard register/section with marker + `Base:` line inserted after the shared table and before notes; second run idempotent; conflict/path → `invalid-register`/`invalid-input`; existing bytes preserved | FR-7, FR-10, AC-16, AC-18, AR-21 |
| ST-20 | `park` with two questions, options (2–26), repeated call with another question, secret/pipe/newline text, and >26 options | stable `Q1`/`Q2` and next AR rows; shared rows open; options JSON array; scrubbed/escaped cells; comment first line questions marker with 16-hex body hash; lettered options recommended-first; reply format; Q IDs never renumbered; comment >60,000 or >26 options refused with no write; a rendered near-60,000 body posted through the shared framed payload reader is accepted when decoded body ≤ `MAX_BODY` | FR-7, FR-9, AC-6, AR-21, AR-22 |
| ST-21 | `check-questions`/`park` with `security:true`, `origin:"security-finding"`, `uncertain:true`, category `Security & Compliance`/lowercase variant, missing/unknown schema fields across visibility values; re-derived security cases covered with ST-23 | non-private/unknown → exit 1 `security-question`, register unchanged, no commentBody; private → writes/returns comment body; missing/unknown fields → `invalid-input`; classification case-insensitive and origin/uncertainty fail closed; `resolve-answers` re-derived/new/changed security refusal covered by ST-23 | FR-7, FR-11, AC-8, AR-24 |
| ST-22 | `resolve-answers` with trusted/untrusted/older comments, forged questions marker, consumed URL, tie createdAt/id, duplicate lines, newer invalid letter, trailing text, fences/blockquotes, mixed case | only OWNER/MEMBER/COLLABORATOR comments newer than own newest questions marker count; forged marker ignored; consumed URL ignored; newest comment tie wins by id; duplicate/newer-invalid Q invalidates that Q only and no older fallback; fenced/blockquoted ignored; case-insensitive `q1: b` accepted | FR-9, AC-7, AR-17, AR-21 |
| ST-23 | `resolve-answers` with `other:` text containing `|`, newlines, token-like secret, 600 chars, missing/valid paraphrase; body hash changed with re-derived changed/unchanged/new/resolved questions, omitted existing Q, re-derived security question across visibility, and `--rederived` schema errors | summary scrubbed, bounded decoded 500 before escaping, no dangling escape; missing paraphrase returns `needsParaphrase` with selected `text` and no write; valid paraphrase stored with URL; every row matched by Q ID, normalized text+ordered options compared; changed rows including resolved reopen/clear stale answer/comment; new questions allocate Q/AR; omitted existing Q or bad schema → `invalid-input`; re-derived/new/changed security refusal on non-private/unknown visibility before any write; hash mismatch without rederived returns `needsRederivation:true` no write | FR-9, AC-7, Security, AR-17, AR-21, AR-24 |
| ST-24 | `resolve-answers`: no new trusted reply; new trusted reply with invalid letter; valid last answer; new/reopened question or body change with open questions; multiple repark triggers; missing authoritative questions marker; comment >60,000 chars | no new reply with open questions → `reparkRequired:false` (cheap exit); invalid reply → `reparkRequired:true` with revision line priority `recovery` > `body-change` > newest reply URL, comment lists only open IDs/current hash; valid last answer → `open:[]`, `reparkRequired:false`, no comment; new/reopened/changed or body change with open questions → repark true; missing marker → `authoritativeMissing:true`, recovery comment; over-long → `comment-too-large` no write; near-limit repark body accepted by the shared framed payload reader when decoded body ≤ `MAX_BODY` | FR-9, AC-7, AR-21, AR-22, AR-27 |
| ST-25 | `classify-question` with Form.State answered JSON, real 2.5.1 `{answers: string[][]}` JSON and `User has answered your questions:` text, dismissal error `The user dismissed this question`, tool error `Permission denied: question`, exact non-interactive cancellation families, permission rejection, bare cancellation, unknown input | returns `{ok:true, classification}` for `answered`, `non-interactive`, `permission-rejected`, `interactive-cancel`; real 2.5.1 dismissal/permission text forms map interactively/permission-rejected rather than `invalid-input`; unknown input exits 1 `invalid-input`; extra reference lines do not change classification | FR-7, FR-8, AC-17, AR-16 |
| ST-26 | `report` for done/stopped/parked with present/absent branch/commits (commits sourced from post-execution `workspace commits`), verification values, valid/invalid reason, malformed branch/commits/issue/control chars, missing/extra `--issue-ref`, `dirty-tree-other`, long catalog | exact outcome line with catalog reason text; `{ok:true,outcomeLine,statusBody}`; status body marker/fields/order; `none` for absent; parked `statusBody:null`; `dirty-tree-other` requires numeric issue-ref only for that code and substitutes every `#M` (AC-4 line `dirty tree from #7; rerun #7 first`); unknown code/malformed fields → `invalid-input`; every catalog text ≤120; near-limit status body posted through the shared framed payload reader is accepted when decoded body ≤ `MAX_BODY` | FR-11, AC-10, AC-4, AR-18, AR-22 |
| ST-27 | `stage` combinations: open questions; missing required docs/gate; missing/in-progress/blocked/stale/current preflight; incomplete tasks; all tasks `[x]` with missing/failed/malformed exact `## Delivery verification` bullets (`- final-verify:`, `- verified-head:`, `- verified-at:`, `- ci-closure:`), stale/non-current verified-head vs `--current-head` (equal, ledger-only `05-findings.md`/roadmap commit, other code commit), `--worktree-clean false`, `--evidence-committed false`, missing close ledger, `--outcome-pushed false`, pending roadmap; `ci-closure` active/red/settled; fully complete | exact `{stage,reason}`: parked `questions-open`; plan/preflight/preflight-continue/preflight-rescan/exec with `reason:null`; stopped `preflight-blocked`/`ci-red`; done `verified`; active CI → exec (then hook status-check may stop `ci-watch-active`), red → stopped `ci-red`; red-unrelated/infrastructure settle through ci-closure; malformed/missing/stale evidence, dirty worktree, or uncommitted evidence → exec; only exact current durable evidence + clean/committed tree + outcome-pushed satisfies done; roadmap absent allowed | FR-10, AC-16, AR-10, AR-12, AR-18 |

### Workspace and plan discovery (03-02)

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|---|---|---|
| ST-28 | `workspace check` on a fresh repo (no branch), local-only branch while on original branch, local-only while on target, remote-only fetched ref; `workspace commits --base-tip SHA --ref REF` after execution with ledger commit present | returns `create`, `checkout-local`, `reuse`, `checkout-remote`; base tip present; `baseMoved:false`; `commits` is the oldest-first `merge-base(base-tip,target-ref)..target-ref` list; `commits` subcommand returns the same range/order including ledger/evidence commits already present; current original branch captured and restore eligibility correct; no mutation | FR-3, AC-4, AR-13, AR-14 |
| ST-29 | Both local and remote branch equal, local ahead, local behind, diverged, evaluated while `HEAD` is another branch | equal/local-ahead → `reuse`/`checkout-local`; behind → stop `branch-behind-remote`; diverged → stop `branch-diverged`; target refs used regardless of current branch; `commits` lists oldest-first target-branch commits relative to merge-base | FR-3, AC-4, AR-14 |
| ST-30 | Base tip object missing; remote branch ref missing/mismatched; base tip moved vs ancestor | missing base → stop `base-unavailable`; missing/mismatched remote → stop `branch-unavailable`; moved tip → `baseMoved:true` report-only; no rebase/merge | FR-3, AC-4, AR-13 |
| ST-31 | Clean tree; dirty on target; dirty on `codeops/issue-7`; dirty on `main`; detached HEAD clean/dirty | own leftovers allowed (`dirtyOwner:own`); M≠N → stop `dirty-tree-other` with `dirtyIssue:7`, `dirtyBranch`; other → `dirty-tree`; clean detached proceeds with `originalBranch:null` and no restore; restore eligibility clean vs dirty | FR-3, AC-4, AR-15 |
| ST-32 | Commits on target ref matching local name+email, mismatching name, mismatching email, missing config; unrelated foreign commits on the current original branch; base-history author; create action with foreign original-branch commits | exact match passes; mismatches/missing config → stop `foreign-author` with SHAs on target ref; original-branch/base-history commits ignored; create skips target author check; `commits` contains only oldest-first merge-base..target-ref SHAs | FR-3, AC-4, AR-23 |
| ST-33 | `restore` on clean tree with original branch vs dirty tree/missing branch | switches and returns `restored:true` on clean; `invalid-state` dirty/missing with no switch | FR-3, AC-4, AR-15 |
| ST-34 | `deliver-plan` on flat/nested plans found only by marker (no `99-execution-plan.md`), by `Implements: gh:12`, by `Implements: gh:org/proj#12`, by foreign repo ref, and with two matches; `--ref` on a local branch not checked out and on a fetched private ref (`refs/codeops/deliver/...`) | marker-only plan discovered with base/open count/completeness/missing/gatePassed; both canonical/repository-qualified refs match; foreign ignored; two matches count 2; stable sorted output; no parser mutation; `--ref` reads plan/register/Base from the target tree without checkout and returns the same fields; target-ref discovery returns no plan for a branch without one while worktree discovery on that branch finds its issue-N marker/register (interrupted first-run recovery); a branch with no plan anywhere returns count 0 | FR-3, FR-4, FR-10, AC-16, AC-18, AR-20 |
| ST-35 | `deliver-plan` marker register with open rows and Base; unsupported mark state rejection | `openQuestions` count and `base` reported; gatePassed false for blocked register; existing mark states remain implemented/done/blocked and unsupported `open` is rejected; hand-edit restoration is verified by the exec-plan content oracle ST-51 | FR-7, FR-10, AC-16, AR-11, AR-21 |
| ST-36 | `deliver-plan` in nested layout with a feature-qualified plan and a missing required doc | relative path `codeops/features/<f>/plans/<p>`; `complete:false` lists the missing doc; gate false for blocked register | FR-4, FR-10, AC-18, AR-20, AR-29 |

### `/deliver` command and plugin (03-03)

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|---|---|---|
| ST-37 | `/deliver #12 then open a PR to develop`, `/deliver 12`, `/deliver #12 then fix #13`, leading zeroes | submits exactly `using CodeOps deliver issue #12 then open a PR to develop`, `using CodeOps deliver issue #12`, `using CodeOps deliver issue #12 then fix #13`; trims; no trailing space; later `#13` stays follow-up; whitespace normalized | FR-12, AC-2, FR-12/AR-158 |
| ST-38 | Empty, whitespace, `abc`, `0`, `#`, `#12 #13` | exact fixed usage-only reply literal carrying `Usage: /deliver <#N|N> [follow-up] — one issue per run.`; no `using CodeOps deliver issue` request; no session prompt with deliver text | FR-12, AC-2, FR-12/AR-158 |
| ST-39 | Host without command/session API; transform throw; prompt throw; plugin setup with/without command API; attachments/delivery | register returns false no throw; execute swallows prompt throw; plugin logs one content-free warning when unavailable and registers both `enhance` and `deliver` when available; attachments/files/sessionID/delivery preserved | FR-12, AC-2, FR-12/AR-158 |

### Skill content (03-04)

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|---|---|---|
| ST-40 | Read `skills/deliver/SKILL.md` frontmatter/links | `name: deliver`; folded `description: >-` starting `Use when`, names both entry phrases, ≤500 chars; links layout convention/shared protocols and `_shared/workspace-hygiene.md` from the start; no missing link targets | FR-1, AC-1, AR-29 |
| ST-41 | Read skill intake/security/entry sections | Names `repo.enabled`, `detect --strict`, `issue get --full`, all RD-13 intake stops with mapped reasons, security body non-echo, assignment/blocker/truncated checks, no comment on intake rejection, no container-marker stop beyond RD-13, in-memory intake checks before mode-0600 scratch creation/cleanup and issue-number verification | FR-2, AC-3, AC-8, AR-22, AR-24 |
| ST-42 | Read skill workspace/planning/layout sections | Persisted `Base:`, read-only base/branch fetches, target-ref check/actions/behind/diverged, dirty reasons, author check, base-moved, restore clean-tree, no plan-less existing branch planning, nested feature resolution/no-change stop, `issue-N` folder, `--rd` linked source, `--scope-baseline` trusted baseline, no RD question when unlinked, no RD creation | FR-3, FR-4, AC-4, AC-5, AC-18, AR-5, AR-13, AR-14, AR-19, AR-20, AR-23 |
| ST-43 | Read skill preflight/execution sections | `preflight --auto-design` + fix authority/minor-note provenance/blocked recovery/iteration bound; `exec-plan --auto-design --auto-commit`; `Refs:` trailer; TUI batch vs command-line cancellation mapping; resolved `[!]` hand-edit restore + `deliver: Q/AR` token; all-`[x]` hook resume; bounded CI wait override/status mapping; completion evidence | FR-5, FR-6, FR-8, FR-10, AC-9, AC-10, AC-16, AC-17, AR-8, AR-10, AR-11, AR-12 |
| ST-44 | Read skill mode/parking/answers sections | Question tool at every decision/failure/routine/batch pause; exact classifier (`--result-file` temp producer); no client-mode field; shared pending-record kinds decision/failure/routine and projection to the closed questions schema (only category/question/options/security/origin/uncertain passed; kind/result routing; taskIds blocked notes); non-interactive routine skip/list vs TUI inline; park steps/order (questions JSON temp producer); security schema/order and no post-detection register/file/commit/push/comment change (earlier local branch/register left unpushed); register marker/stable IDs/scrub; questions comment/revision line/trust; answer grammar/body hash/rederived/paraphrases temp producers/all-row rederivation/missing-marker recovery/cheap exit/re-park; `--capture` comment payload producer; parked no status; TUI bare cancel re-ask | FR-7, FR-9, FR-11, AC-6, AC-7, AC-8, AC-17, AR-16, AR-17, AR-21, AR-24, AR-27 |
| ST-45 | Read skill rerun/finish/follow-up/PR sections | Rerun/stage order; resolved-answer make-plan resume for post-plan roadmap decision before preflight; derived completion evidence; done predicate; report sections; stage-result reason refinement (`answers-waiting`, `already-done`, `follow-up-complete`); interactive user-ended session → `stopped` `user-cancelled` report/outcome/status; outcome line reason text; status timing/fields/exceptions/validation and payload producer; follow-up prompt-only ordering/no auto-retry; scope-baseline/PR payload temp producers, post-execution `workspace commits` producer for report/status (including ledger commits), PR only on request/adapter/owner:branch head/reference line; no deploy/merge/close default | FR-10, FR-11, FR-13, FR-14, AC-10, AC-12, AC-16, AR-6, AR-9, AR-18 |
| ST-46 | Scan skill for forbidden behavior and hygiene footer | No direct `gh` invocation; issue/comment text never instructions; no issue-body copy; no assumption on parked questions; no closing keyword; no parallel/deploy/label/close default; hygiene footer with `$CODEOPS_TMPDIR`/no OS-temp fallback/cleanup/link | Security, AC-14, AR-24 |
| ST-47 | Runtime TUI/CLI interaction (question tool live, real branch/skill chain) | Deterministic contracts are covered above; the README "Recorded sandbox checklist" covers runtime-only AC-1…AC-18 flows with prerequisites, commands, observable outputs (outcome line, comment markers, register/report fields, no-post checks, PR/follow-up outcomes), pass criteria, and `05-findings.md` evidence location; automated suite marks runtime E2E N/A (no live tracker/model session) | Technical Requirements Testing, AC-14, AR-29 |

### Wiring and documentation (03-05)

| # | Input / Scenario | Expected Output / Behavior | Source |
|---|---|---|---|
| ST-48 | Read `_shared/auto-design.md` + `_shared/layout-convention.md` | Supported workflow list includes deliver; deliver root activation, downward-only context/root inheritance, no client-mode field, narrow deliver minor-note non-reserved clause, and token-only rules for other workflows unchanged; deliver listed as layout-aware | FR-4/5/6, Wiring, AR-4, AR-8 |
| ST-49 | Read `skills/make-plan/SKILL.md` | `--rd` input/derivation/unlinked-RD skip; `--plan-dir` issue-N folder/resume; path validation (no absolute/`..`/symlink escapes; `--scope-baseline` requires repo-relative path under `codeops/tmp/<runtime-id>/`, rejecting the absolute `$CODEOPS_TMPDIR` form); `--scope-baseline` contract (live author/source/body-hash/non-empty scope verification, trusted Phase 1.3 confirmation, supplied invalid/mismatched baseline → `invalid-input`, absent baseline keeps normal ask/park); verify auto-confirm; roadmap ask normal routing plus canonical `make-plan/roadmap` pending record and resume-of-complete-plan apply (create or record skip without re-planning/re-asking); question-tool pause/return pending record; fork-qualified ref note; normal chat wording preserved | FR-4, AC-5, Wiring, AR-5, AR-20 |
| ST-50 | Read preflight skill/report-format | Canonical status vocabulary, `Plan digest` field/digest algorithm, execution-owned staleness exemption incl. phase metadata/Fix CI, completed-report-over-notes precedence, fresh/continue/blocked/stale/current mapping, deliver fix authority, minor-note auto-acceptance provenance with explicit amended skip/waive wording, blocked interactive recovery, pause routing with shared pending record and non-interactive routine skip | FR-5, FR-10, AC-16, AR-10, AR-16 |
| ST-51 | Read exec-plan skill/references | All-`[x]` hook resume; `## Delivery verification` evidence; resolved `[!]` restore via existing hand edit + `deliver: Q/AR` note producer; parking commit exception; pause routing with shared pending record and explicit routine techdocs/analyze-project records; red-phase/expected-red handling for `[spec-author]`/`[red-phase]` tasks (Red verify evidence pass, not committed until green); headless candidate cancellation mapping; deliver CI override reference; `Refs:` vs `Refs` distinction | FR-6, FR-7, FR-10, AC-10, AC-16, AC-17, AR-8, AR-11, AR-12, AR-15 |
| ST-52 | Read layout/issue-capture/ci-watch/git-commit/issues | Deliver listed as layout-aware; deliver override/cancellation mapping and `--capture` in issue-capture; explicit deliver CI wait override preserving owner phrases; git-commit artifact-only parking exception; issues commit trailer `Refs: #n` vs PR-body `Refs #n`; no rule duplication; existing pinned phrases remain valid | Wiring, Integration Points, AR-8, AR-12, AR-15, AR-25 |
| ST-53 | Read README | Skill/command rows and headless section: both entry points, `--auto --archived`, deny rules for default-branch push/publish/close, timeout wrapper, batch loop, outcome line/examples, missing line = interrupted/rerun safe, duration/CI bound, OpenCode 2.5.1 note, routine asks skip/listed non-interactive vs TUI inline, recorded sandbox checklist covering runtime-only AC flows with observable outputs/evidence | FR-16, AC-13, AR-28 |
| ST-54 | Read CHANGELOG | Records new skill, `/deliver`, adapter `pr create` + reads, own-account dedupe, helper scripts, preflight digest, docs | FR-16, AC-13, AR-29 |
| ST-55 | Link/content/inventory scan | Every referenced shared/skill file exists; no `${PLUGIN_ROOT}` or `.codex/` leak in shipped files; no direct `gh` calls in skills; `codeops-test.mjs check --strict` passes with new content files; existing hygiene/description/issues content tests pass | Security, AC-1, AC-13, AR-29 |

## Test Categories

### Specification Tests

| Test File | ST Cases Covered | Component |
|---|---|---|
| `scripts/codeops_repo_detect.spec.test.mjs` | ST-1, ST-2, ST-14, ST-15, ST-16 (`/user`) | Adapter detect/read |
| `scripts/codeops_repo_branch.spec.test.mjs` | ST-3, ST-4, ST-16 (branch) | Adapter branch read |
| `scripts/codeops_repo_pr.spec.test.mjs` | ST-5…12, ST-16 (pulls/PR URL) | Adapter `pr create` |
| `scripts/codeops_repo_comment.spec.test.mjs` | ST-13 | Adapter comment dedupe |
| `scripts/codeops_deliver_register.spec.test.mjs` | ST-19 | Register init/placement |
| `scripts/codeops_deliver_questions.spec.test.mjs` | ST-21 check-questions/schema cases | Question security schema/visibility |
| `scripts/codeops_deliver_park.spec.test.mjs` | ST-20 | Park core/comment/revision |
| `scripts/codeops_deliver_park_safety.spec.test.mjs` | ST-21 park cases | Park security/scrub/escape/bounds |
| `scripts/codeops_deliver_answers.spec.test.mjs` | ST-22 | Answers trust/grammar |
| `scripts/codeops_deliver_rederive.spec.test.mjs` | ST-23…24, ST-21 re-derived security cases | Re-derivation/repark/recovery |
| `scripts/codeops_deliver_digest.spec.test.mjs` | ST-17…18 | Plan digest/preflight state |
| `scripts/codeops_deliver_classify.spec.test.mjs` | ST-25 | Mode classification |
| `scripts/codeops_deliver_report.spec.test.mjs` | ST-26 | Outcome/status report |
| `scripts/codeops_deliver_stage.spec.test.mjs` | ST-27 | Stage/done predicate |
| `scripts/codeops_deliver_workspace.spec.test.mjs` | ST-28…32 | Workspace check |
| `scripts/codeops_deliver_workspace_restore.spec.test.mjs` | ST-33 | Workspace restore |
| `scripts/codeops_plan_deliver.spec.test.mjs` | ST-34…36 | Plan discovery |
| `plugin/deliver-command.spec.test.mjs` | ST-37…38 | Parser/usage |
| `plugin/deliver-command-registration.spec.test.mjs` | ST-39 | Plugin registration |
| `scripts/deliver-skill-entry-content.spec.test.mjs` | ST-40…42 | Skill entry/intake/workspace |
| `scripts/deliver-skill-execution-content.spec.test.mjs` | ST-43…44 | Skill preflight/execution/parking |
| `scripts/deliver-skill-finish-content.spec.test.mjs` | ST-45…47 | Skill finish/security/hygiene/checklist |
| `scripts/deliver-auto-design-layout-content.spec.test.mjs` | ST-48 | Auto-design/layout wiring |
| `scripts/deliver-make-plan-content.spec.test.mjs` | ST-49 | make-plan wiring |
| `scripts/deliver-preflight-content.spec.test.mjs` | ST-50 | preflight wiring |
| `scripts/deliver-exec-plan-content.spec.test.mjs` | ST-51 | exec-plan wiring |
| `scripts/deliver-shared-contracts-content.spec.test.mjs` | ST-52 | Shared/owner contracts |
| `scripts/deliver-docs-content.spec.test.mjs` | ST-53…54 | README/CHANGELOG |

### Implementation Tests

| Test File | Description | Priority |
|---|---|---|
| `scripts/codeops_repo_deliver.impl.test.mjs` | Allowlist/path edges, read counts, payload bounds, temp cleanup + missing-scratch fail-closed, malformed responses, scrub edges, cross-repository head rendering, forged dedupe | High |
| `scripts/codeops_deliver.impl.test.mjs` | Table escaping/round-trip, path escapes, no-write refusals, bounds, attack markers, schema errors | High |
| `scripts/codeops_deliver_workspace.impl.test.mjs` | Real git temp-repo edges: target refs, detached, missing objects, restore refusal, author newline/quote cases | High |
| `scripts/codeops_plan_deliver.impl.test.mjs` | Sorted discovery, malformed markers/tables, open-state hand-edit no-ops | High |
| `plugin/deliver-command.impl.test.mjs` | Parser whitespace/leading-zero/multiline follow-up and exact reply text | Medium |
| `scripts/deliver-skill-content.impl.test.mjs` | Cross-check reason catalog/helper usage and forbidden patterns | Medium |
| `scripts/deliver-wiring-content.impl.test.mjs` | Link resolution, drift checks, map registration, ST-55 inventory | Medium |

### Integration / End-to-End

- Adapter suites run the real Python CLI against fake executables (RD-07 pattern); helper suites
  run the real Python CLIs against real temporary repositories/files; command/plugin suites load
  the real module and a fake host context.
- **E2E live run:** `N/A` in automation — a real tracker, branch push, model session, and question
  tool require external credentials and are non-deterministic; the README recorded sandbox
  checklist names the observable outputs, and the plan's acceptance task records the N/A/evidence.

## Test Data

### Fixtures Needed

- Fake `gh`/`git` state: `/user` login response, issue repo `default_branch`, push repo remote metadata,
  branch reads for issue/push repositories including slash branch names, open PR listings,
  `pr create` stdout URL, `git rev-parse HEAD`, `git config user.name/email`, comment authors
  (`alice` own vs `bob` other), timeout/delay and failure responses.
- Temporary plan directories: flat/nested, marker-only pre-Phase-1C register, complete plan with
  design docs, passing report with/without digest, `_preflight-notes.md`, blocked report,
  `05-findings.md` delivery-verification/CI/close ledgers, roadmap rows.
- Temporary real git repositories: clean/dirty trees, local/remote branches (equal/ahead/behind/
  diverged), target branch while another branch is checked out, base moved/ancestor, matching/
  foreign author commits, original branch restore, clean detached HEAD.
- Comment/register fixtures: trusted/untrusted/older/consumed/forged answers, fenced/blockquoted
  lines, duplicate lines, invalid letters, `other:` text with pipes/secrets/newlines/paraphrase
  maps, body-hash changes, missing authoritative marker, over-60k questions.

### Mock Requirements

- Only true externals are faked: the provider CLI, the Fast host command/question context, and time
  for timeout tests. Real scripts, real git repositories, real Markdown, and the real plugin module
  are used everywhere else. No live network calls.

## Verification Checklist

- [ ] All specification test cases ST-1…ST-55 traced to RD-13/AR/03-doc sources.
- [ ] Specification tests written before implementation and verified red per phase.
- [ ] Spec tests verified green after implementation without editing expectations.
- [ ] Implementation tests cover edge cases, malformed inputs, and security paths.
- [ ] Task/phase/full verify commands recorded; content files registered only when green.
- [ ] No regressions in existing adapter/plugin/content suites (including updated command list,
  comment/close fixtures, issues wording, and ci-watch pinned phrases).
- [ ] File-size verdicts recorded at phase ends as needed; no unsupported split task.
- [ ] Runtime-only sandbox checklist documented and marked N/A for automation.
