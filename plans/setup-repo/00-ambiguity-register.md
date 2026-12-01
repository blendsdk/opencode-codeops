# Ambiguity Register: setup-repo and Repository Configuration (RD-08)

> **Status**: ✅ GATE PASSED — all 61 items resolved (59 at the gate; items 60–61 are runtime additions recorded under `--auto-design`); no silent deferral
> **Last Updated**: 2026-12-01 23:40
> **Requirements register**: RD-08 decisions are owned by `requirements/00-ambiguity-register.md`
> (cited as `AR-n`: AR-33, AR-49, AR-50, AR-64, AR-65, AR-71, AR-80, AR-89, AR-92, AR-97,
> AR-106, AR-119, AR-120, AR-124, AR-125). Plan-local rows start at 1 here and are cited as
> `AR #n`; the hyphen form always means the requirements register.

| # | Category | Ambiguity / Gap | Options Presented | User Decision | Status |
|---|----------|-----------------|-------------------|---------------|--------|
| 1 | Scope | Planning boundary: target, context artifacts, and the modification set | A RD-08 only, with the modification set below / B RD-08 plus RD-09 or RD-11 work | ✅ Resolved — A. Target RD-08. Context: RD-07’s implemented adapter, the config schema, `setup-codeops`, `migration.md`, `exec-plan`, `preflight`, the CHANGELOG, and the test map. Modification set: `plans/setup-repo/`, `skills/setup-repo/`, `scripts/codeops_config.py`, its two test files, the two `setup-repo-content` test files, `schemas/codeops-config.schema.json`, `scripts/codeops_repo.py` plus its two test files (doctor, validator, permission rows, GHE/remote/flags), `scripts/discovery-toggle.mjs` plus its spec test, `skills/setup-codeops/{SKILL.md,scaffold.md,migration.md}`, `skills/analyze-project/SKILL.md`, `_shared/layout-convention.md`, `skills/exec-plan/SKILL.md`, `skills/preflight/SKILL.md`, `CHANGELOG.md`, `README.md`, `codeops/test-map/content.json`. OUT: RD-09/RD-11 behavior, Azure setup (4.1.0), team-wide consent, a local issue store | ✅ Resolved |
| 2 | Technical | Where config validation, the safe write, and the consent store live | A new `scripts/codeops_config.py` importing the sibling `load_config`/`validate_config` / B a `config` command group inside the 3091-line `codeops_repo.py` / C inline Python in the skill | ✅ Resolved — A (recommended and delegated by the 2026-12-01 directive). One small stdlib module on the existing sibling-import pattern; `codeops_repo.py` stays the provider adapter. Commands: `validate`, `read`, `write-repo`, `write-config`, `consent get`, `consent set` | ✅ Resolved |
| 3 | Technical | `doctor` currently drops `repo` and warns it is not schema-checked (`scripts/codeops_repo.py:1534-1546`) | A validate `repo` after the schema gains it and remove the pop/warning / B keep the warning | ✅ Resolved — A. RD-07 FR-7 promises “`repo` config valid against the schema”; the current pop is a placeholder for the missing schema section. Update the doctor checks and the two affected tests | ✅ Resolved |
| 4 | Data & state | Schema shape for `repo` | A closed object with `enabled`, `provider`, `labels`, optional `host`, `remote`, `priorityLabels`, `pinDashboard` / B open object | ✅ Resolved — A (RD-08 FR-7/FR-8, AR-89). `additionalProperties: false` on every object; label names are 1–50 characters and pairwise distinct; `host`/`remote` use anchored patterns; `priorityLabels` is all-or-none. The shared validator gains `pattern`, `maxLength`, the keyword allowlist, and the distinctness check | ✅ Resolved |
| 5 | Behavioral | How the “Repo integration is off …” hint is limited to once per session | A prose rule in `exec-plan` and `preflight`, tracked by the session / B a session temp marker file | ✅ Resolved — A (smallest). Exact text from AR-125. `enabled: false` shows no hint; no `codeops_repo.py` mutation call happens without `repo.enabled: true`. The plan adds a content test for both skills | ✅ Resolved |
| 6 | Data & state | Where the mixed-version note lives (RD-08 FR-13) | A an `## Unreleased` CHANGELOG section now / B only at the release commit | ✅ Resolved — A. `scripts/release.mjs:289-303` replaces `## Unreleased` at release; the note is satisfied now without a second hand edit | ✅ Resolved |
| 7 | Data & state | Per-user auto-create consent store | A the RD’s `<data dir>/repo/auto-create.json`, mode 0600, keyed by `host/owner/name` / B a committed key | ✅ Resolved — A (AR-120, AR-124, AR-125). Data dir = `$CODEOPS_DATA_DIR` else `~/.local/share/opencode/codeops`; atomic write; `consent set … false` removes the key; never written to the repository | ✅ Resolved |
| 8 | Behavioral | Re-run behavior | A show current settings, ask only the questions whose answers change, preview the exact change, write after confirmation / B re-ask everything | ✅ Resolved — A (RD-08 FR-1/FR-3). The preview shows the merged `repo` object and the file action | ✅ Resolved |
| 9 | Behavioral | No provider or Azure | A explain why and write nothing / B write a disabled section | ✅ Resolved — A (RD-08 FR-3, AC-3). No `repo` section, no consent change | ✅ Resolved |
| 10 | Behavioral | Label mapping and creation | A RD-08 defaults (`bug`→`bug`, `gap`→`enhancement`, `tech-debt`→`tech-debt`, `task`→`task`, provenance `codeops`); create missing labels only after one approving answer / B create silently | ✅ Resolved — A (AR-49, AR-80, AR-92, AR-119). Declined labels are simply not applied; label creation never happens outside `setup-repo` | ✅ Resolved |
| 11 | Integration points | The `setup-codeops` offer | A one optional offer after the layout/discovery work; `--yes` skips it and enables nothing / B run it automatically | ✅ Resolved — A (RD-08 FR-12, AR #33, AR-125). A fresh scaffold stays unchanged unless the user accepts the offer | ✅ Resolved |
| 12 | Data & state | Creating a missing config | A exactly `schema`, `mode: "strict"`, `artifacts` resolved from the layout convention, and `repo` / B a larger template | ✅ Resolved — A (RD-08 FR-9, AR-64). The file is meant to be committed; no visibility, tokens, URLs, or issue numbers are stored | ✅ Resolved |
| 13 | Technical | Preserving keys outside `repo` on write | A span-preserving edit of the top-level `repo` value / B parse and reserialize | ✅ Resolved — A. A JSON tokenizer tracks strings/escapes/depth, decodes each top-level key (an escaped `repo` key is still `repo`), rejects a duplicate top-level `repo`, and replaces only that value’s bytes; everything outside is copied unchanged (AC-7). `write-config` is the separate whole-config writer for the scaffold/migration/toggle; it validates, reserializes, and does not carry AC-7. A symlinked or non-regular target is refused | ✅ Resolved |
| 14 | Integration points | Test registration and verification | A `scripts.tooling` for the helper tests and `content.guidance` for the skill/schema/hint tests; gate `npm run verify`; task command with `--include` / B full gate for every task | ✅ Resolved — A (the repo’s test map). New spec files are added to `codeops/test-map/content.json`; the helper tests ride the `scripts/**` glob. The task command is recorded with the observed count | ✅ Resolved |
| 15 | Naming & terminology | Skill name, description, and repo vocabulary | A `setup-repo`, “Use when …”, the RD’s terms (`repo` section, provenance label, auto-create opt-in) / B a different name | ✅ Resolved — A (RD-08 FR-1). The skill carries the mandatory workspace-hygiene link and stays within the 500-character description budget | ✅ Resolved |
| 16 | Risk & stakeholders | Acceptance evidence for a live provider | A a scratch repo with the RD-07 fake `gh` harness for the deterministic flow, plus the six-step manual real-provider smoke in 07 / B a live GitHub repository in CI | ✅ Resolved — A. CI never needs a real token; the six-step manual smoke and its pass criteria live in 07 and are recorded at acceptance (5.1.2). There is no release-checklist artifact | ✅ Resolved |
| 17 | Behavioral | Visibility is unknown or the CLI is missing | A continue setup without the auto-create question and report a warning; write the discovered settings / B stop | ✅ Resolved — A. The auto-create question is private-repository only (AR-120); a missing CLI/sign-in is a doctor warning that does not block the config write | ✅ Resolved |
| 18 | Data & state | `enabled: false` | A keep every setting and disable behavior; the schema still requires `provider` and `labels` / B clear the section | ✅ Resolved — A (RD-08 FR-2/FR-7). Re-enabling needs no re-entry of settings | ✅ Resolved |
| 19 | Scope | GHE has no first-run detection: `host` is in the config, but `parse_remote` returns no provider for any non-GitHub.com/non-Azure host (`scripts/codeops_repo.py:820-866`), and the config override only applies after a config exists (`:993-1022`) | A add read-only `--host`/`--remote` overrides; `--host` implies `provider: github` when the host is not a known Azure host, then ask an Enterprise-host question / B declare GHE out of 4.0.0 and drop `host` / C require a hand-made config | ✅ Resolved — A, delegated by the 2026-12-01 directive. `detect --host` reports provider github and visibility; `doctor`/`label list` carry the flags; the host is validated and normalized. B would change RD-08 FR-7; C is a first-run dead end. The runtime path already honors a configured host (the gap is first-run detection, not reachability) | ✅ Resolved |
| 20 | Scope | CV-002: a chosen issue remote cannot be used before the config is written — `repo.remote` is read only from config (`scripts/codeops_repo.py:956-964`); `detect`/`label list` take no remote | A ask only when `origin` and `upstream` disagree, with a read-only `--remote` override on `detect`/`doctor`/`label list` / B drop the question and always use RD-07 detection / C write a provisional config first | ✅ Resolved — A, delegated by the 2026-12-01 directive. `detect` returns the remote list, the question is asked only on a disagreement, and the chosen name is passed to the read-only flags before the write. B silently ignores the user’s choice; C breaks the write-last contract | ✅ Resolved |
| 21 | Behavioral | CV-003: a declined or failed label creation still leaves a mapping that capture applies | A store the chosen mapping and require capture to skip an absent label (RD-09 contract) / B omit the key (schema change) / C block the write until every mapping resolves | ✅ Resolved — A. RD-08 AC-4 only requires that a declined creation creates nothing; the mapping is the user's choice. The plan records the RD-09 obligation: capture skips a label that does not exist | ✅ Resolved |
| 22 | Data & state | CV-004: a later `setup-codeops` fresh scaffold writes `codeops.json` verbatim and would delete an existing `repo` section (`skills/setup-codeops/scaffold.md:26,34-49`) | A make scaffold preserve an existing config (never overwrite user keys) and refuse an invalid one / B require setup-codeops first | ✅ Resolved — A (data-loss prevention; the user explicitly required no data loss). Add `scaffold.md` to the modification set; after a migration, also correct `artifacts.layout` to `nested`. The migration path is recorded as a task | ✅ Resolved |
| 23 | UX & presentation | CV-005: `setup-codeops --dry-run` promises “change nothing”, but the FR-12 offer would run a real `setup-repo` write | A skip the offer on `--dry-run` and `--yes` / B forward a dry-run | ✅ Resolved — A (smallest; matches the existing flag contract). `--yes` already skips per FR-12 | ✅ Resolved |
| 24 | Technical | CV-006: AC-8 requires the schema to reject a `remote` containing `://`, but the validator has no `pattern` keyword | A add `pattern` support (`re.search`) and a schema pattern / B amend AC-8 | ✅ Resolved — A. The schema pattern is the contract; the validator gains one keyword and a test. Meets AC-8 as written | ✅ Resolved |
| 25 | Technical | CV-007: AC-7 requires keys outside `repo` to be byte-identical, but a parse/reserialize write normalizes formatting | A span-preserving writer: locate only the top-level `repo` value and replace those bytes, preserving everything else / B amend AC-7 | ✅ Resolved — A. The helper scans the top-level object, replaces or inserts only the `repo` member, validates the merged object, and writes the original bytes plus that span. Meets AC-7 as written | ✅ Resolved |
| 26 | UX & presentation | CV-008: no heuristic or recommended mapping for priority labels | A define one (labels matching `critical|major|minor|p0|p1|p2|high|medium|low`, case-insensitive, or containing `priority`); map critical/major/minor to the best match; omit `priorityLabels` unless all three resolve / B defer priority labels | ✅ Resolved — A. All-or-none, shown with recommendations; no partial map can silently change capture behavior | ✅ Resolved |
| 27 | UX & presentation | CV-009: `label create` needs a colour and description, but no requirement fixes them | A fixed defaults per kind and provenance, shown in the approval list / B ask the user for each | ✅ Resolved — A. bug `d73a4a` “Something is not working”; gap `a2eeef` “New capability or behavior”; tech-debt `fbca04` “Works now but is costly to change”; task `0075ca` “Chore or follow-up”; codeops `5319e7` “Tracked by CodeOps” | ✅ Resolved |
| 28 | Data & state | CV-010: FR-13 claims earlier versions reject the `repo` section; 3.1.0 has no caller that validates `repo` (doctor pops it, `resolve_context` strips it) | A state the true limitation in the CHANGELOG (“earlier versions do not understand the section; repo integration stays off”) plus a `feat(repo)!:` release subject / B make the rejection true (impossible for released versions) | ✅ Resolved — A. A necessary factual correction; the CHANGELOG states the real mixed-version behavior and requires 4.0.0 for integration | ✅ Resolved |
| 29 | Behavioral | CV-011: answering “not enabled” can still create labels | A when `enabled` is false, write the mappings and skip the creation list / B create anyway | ✅ Resolved — A. A “no” answer never mutates the repository | ✅ Resolved |
| 30 | Technical | CV-C2-002: one schema contract or two? `resolve_context` validates with `repo` stripped (`scripts/codeops_repo.py:947-950`), doctor strips it again, and the doctor `else` at `:1553-1556` is unreachable | A one contract: validate `repo` on every consumer, update the shared `validConfig()` fixtures to a full valid section, remove both strips, fix the branch / B keep `repo` advisory at runtime | ✅ Resolved — A. The schema is the single validity contract (AR #4). A `repoSection(partial)` deep-merge builder replaces the shallow `validConfig()` override pattern in both adapter suites; both shared fixtures and the ten inline overrides are migrated. `enabled:false` is valid and disables behavior | ✅ Resolved |
| 31 | Behavioral | CV-C2-003: a partial `repo` section cannot be repaired — the whole-file pre-check would refuse the only writer | A pre-check the existing file with `repo` excluded, then validate the merged object fully; only a non-`repo` error stops / B stop and require a hand edit | ✅ Resolved — A. The invalid-file guard protects unrelated policy; a malformed `repo` is the thing setup-repo exists to repair. AC-6 is read that way in the plan | ✅ Resolved |
| 32 | Behavioral | CV-C2-006: label creation has no place in the FR-3 flow, and the capture gate could block it | A write the validated config first, then create only approved labels; a creation failure is a warning, the config stands, and capture skips a missing label; `require_capture` is capture-only and does not gate `label create` / B create labels before the write | ✅ Resolved — A. `require_capture` (`scripts/codeops_repo.py:1089-1098`) is used by capture paths, not the label command; verify with a test. A failed create leaves a valid config and a visible warning | ✅ Resolved |
| 33 | Technical | CV-C2-008: no preview command; `read`/`validate`/filesystem failures have no envelope; directory creation is unspecified | A add `write-repo --dry-run` returning the merged object and action; define `read` for missing/invalid/no-section; map `OSError` to JSON exit 1; create `codeops/` only with an explicit `--create` after the user agrees | ✅ Resolved — A. The preview comes from the same merge code as the write, so the confirmed object is exactly what is written | ✅ Resolved |
| 34 | Data & state | CV-C2-009: consent key fork/corruption/host-case behavior | A key by the issue repository `host/owner/name` with a lowercased host; a corrupt or newer file fails closed with a warning and is never read as consent; rewrite keeps 0600; skip the question when integration is disabled | ✅ Resolved — A. A fork’s push-repo key would silently never match; the issue repository is the shared identity | ✅ Resolved |
| 35 | UX & presentation | CV-C2-010: the `setup-codeops` offer has no preconditions | A offer on any successful interactive run when no `repo` section exists; show the status when one exists; skip `--yes`/`--dry-run` / B scaffold/migration only | ✅ Resolved — A (supersedes the earlier scaffold/migration-only wording). A no-op or discovery-toggle run is “its own work” too, and an existing section must not be re-offered | ✅ Resolved |
| 36 | Data & state | CV-C2-012: a hand-written `## Unreleased` note is replaced at release (`scripts/release.mjs:298-306`) | A durable `## Compatibility` section at the top of the CHANGELOG plus a `feat(repo)!:` breaking-change commit subject that the release entry carries / B only `## Unreleased` | ✅ Resolved — A. The durable section survives `mergeChangelog`; the breaking-change subject gives the 4.0.0 entry the same fact. The note states that 3.x ignores the unknown section and leaves integration off | ✅ Resolved |
| 37 | Data & state | CV-C3-004: the Discovery data-dir helper returns `<base>/discovery`; copying it would write consent under `discovery/repo/…`, and a relative `$CODEOPS_DATA_DIR` could write inside the project | A one base resolver: `$CODEOPS_DATA_DIR` (expanded and resolved) else `~/.local/share/opencode/codeops`; append `repo/auto-create.json`; refuse a base inside the project root / B copy `discovery-store.mjs` verbatim | ✅ Resolved — A. RD-09 must look at the same base path; a relative override can never write consent into a commit | ✅ Resolved |
| 38 | Data & state | CV-C3-005: malformed/unreadable/`version != 1`/stored-false consent behavior is undefined | A fail closed with a named error and `ok:false`, never read a malformed file as consent; re-chmod 0600 on every write; keep the file after the last key is removed / B treat as absent | ✅ Resolved — A. An accidental `ok:true` would auto-create without approval | ✅ Resolved |
| 39 | Data & state | CV-C3-006: consent key issue vs push repository | A key by `detect`’s host + `issueRepository` (the shared identity), host lowercased / B push repository | ✅ Resolved — A. A fork’s push repository would record approval for a repository the user never approved | ✅ Resolved |
| 40 | Technical | CV-C3-008: helper command envelopes and the `write-repo` payload shape are undefined | A specify each envelope, exit codes, and that `--payload` is exactly the complete `repo` object (unknown/top-level keys rejected) / B accept a full config patch | ✅ Resolved — A. The skill builds only the `repo` object; the helper owns the merge, so a payload cannot inject a top-level key | ✅ Resolved |
| 41 | Data & state | CV-C3-011: `discovery-toggle.mjs` parses JSON only and writes non-atomically, while `analyze-project` claims schema validation | A route the toggle through `codeops_config.py write-config` (validate, contain, mode, atomic) / B correct the claim only | ✅ Resolved — A. One writer contract; the toggle builds the merged object in a temp payload and the helper performs the validated atomic write | ✅ Resolved |
| 42 | Naming & terminology | CV-C3-013: three “repo integration is off” strings (`SETUP_REPO_WARNING` at `scripts/codeops_repo.py:93`, the FR-2 hint, the doctor absence detail) | A name one authoritative string per surface and test that they stay distinct / B reuse one everywhere | ✅ Resolved — A. The session hint is the FR-2 text; the per-command refusal keeps `SETUP_REPO_WARNING`; doctor reports absence separately | ✅ Resolved |
| 43 | Naming & terminology | CV-C3-015: the minimal config template and the `layout → root` mapping live in `analyze-project`, `setup-codeops/scaffold.md`, and would be copied into the helper | A own the mapping in `_shared/layout-convention.md`, have `scaffold.md` and `analyze-project` cite it, and let the helper read it / B a fourth copy | ✅ Resolved — A. One owner; `artifacts` is informational because the marker is authoritative | ✅ Resolved |
| 44 | Security & compliance | CV-C4-001: doctor reports `permissions.pull` as label-write permission (`scripts/codeops_repo.py:1432-1441`) | A check `triage \|\| push \|\| maintain \|\| admin`, expose the result, add a pull-only fixture, and skip label creation when it fails / B leave it | ✅ Resolved — A. A read-only user must not be offered a creation that returns 403 | ✅ Resolved |
| 45 | Stakeholder conflicts | CV-C4-002: the per-user auto-create question has no flow step or revocation display | A add it after visibility discovery: private only, `consent get`, show the current value with a recommended “no”, ask, `consent set` only on a change; show it on a re-run; skip when disabled / B keep it implicit | ✅ Resolved — A. Consent must be visible and revocable without editing the data file | ✅ Resolved |
| 46 | Stakeholder conflicts | CV-C4-003: an unknown host (GitLab) would be prompted for a GitHub Enterprise host | A make the prompt conditional (“Is this repository on GitHub Enterprise?”; no → the AC-3 no-provider stop) / B prompt for any unknown host | ✅ Resolved — A. A GitLab remote must keep the exact no-provider message and write nothing | ✅ Resolved |
| 47 | Non-functional gaps | CV-C4-004: the resolution notes contradict the rows (AR 13 vs 25, AR 2 vs 33, AR 7 vs 37, AR 22 vs 43) | A rewrite the notes to the final design and mark the superseded statements / B leave both | ✅ Resolved — A. The executor reads the notes; contradictions are a defect | ✅ Resolved |
| 48 | Security & compliance | CV-C4-005: the span writer’s `repo` detection is unspecified (strings, nesting, duplicate keys) | A a tokenizer that tracks strings/escapes and top-level depth, rejects a duplicate top-level `repo`, replaces only that span, repeats containment/symlink checks before `os.replace`, unlinks on failure; tests for a `"repo"` string, a nested `repo`, and a duplicate key / B a naive scan | ✅ Resolved — A. This is the only writer of the committed config | ✅ Resolved |
| 49 | Non-functional gaps | CV-C4-006: `discovery-toggle.mjs` is Node, the validator is Python | A `write-config` (validate + atomic write); the toggle builds the payload, calls the helper, and writes only on success / B a second schema implementation | ✅ Resolved — A. One validator; the helper owns the atomic write and mode/symlink rules | ✅ Resolved |
| 50 | Security & compliance | CV-C4-007: the GHE host input is only “non-empty string” | A a schema `pattern` for a bare hostname (optional port; no scheme/path/userinfo/whitespace/leading `-`), the same check in `--host`, and `www.github.com` → `github.com` normalization / B leave it | ✅ Resolved — A. `gh --hostname` must never receive a URL or a userinfo string | ✅ Resolved |
| 51 | Non-functional gaps | CV-C4-008: a label-list failure blocks the whole flow | A warn, fall back to the defaults/existing answers, and continue to the preview/write / B stop | ✅ Resolved — A. The config write is local; a provider read must not block it | ✅ Resolved |
| 52 | Non-functional gaps | CV-C4-009: a malformed `repo` blocks the strict commands the repair flow needs | A add a read-only `--ignore-repo-config` to `label list` for the repair path, and stop only on non-`repo` errors; test a partial `repo` and an invalid `mode` / B no repair | ✅ Resolved — A. The only writer must be able to repair its own section | ✅ Resolved |
| 53 | Stakeholder conflicts | CV-C4-010: the offer is narrower than FR-12/AC-10 | A offer on any successful interactive run when no `repo` section exists; show status when one exists; skip `--yes`/`--dry-run` / B scaffold/migration only | ✅ Resolved — A. A no-op or discovery-toggle run is “its own work” too | ✅ Resolved |
| 54 | Non-functional gaps | CV-C4-011: the label map is not checked for duplicates | A require the four kind labels and provenance to be pairwise distinct (or an explicit confirmation) and test it / B allow duplicates | ✅ Resolved — A. Kind and provenance lookups must stay unambiguous for RD-10 | ✅ Resolved |
| 55 | Stakeholder conflicts | CV-C4-012: the preview does not say which answers are shared vs per-user | A add one line naming the committed `repo` answers as shared and auto-create as per-user / B leave it | ✅ Resolved — A. The core promise is no consent on a teammate’s behalf | ✅ Resolved |
| 56 | Non-functional gaps | CV-C4-013: a no-op re-run may rewrite the `repo` span | A compare the merged `repo` value with the existing one, return `action: "unchanged"`, and skip the write / B always write | ✅ Resolved — A. A safe re-run must produce no diff; the comparison is type-strict (bool is not int) | ✅ Resolved |
| 57 | Security & compliance | `detect` would expose raw remote URLs (possible credentials) | A return remote names plus structured host/owner/name only, never a URL / B scrub URLs / C return raw URLs | ✅ Resolved — A. A test asserts a `https://user:token@…` remote never reaches the output | ✅ Resolved |
| 58 | Data & state | The consent write can happen before the user confirms the config write | A write consent only after the config write succeeds; a declined or failed write leaves it unchanged / B write it during the questions | ✅ Resolved — A. The preview shows the pending value; a decline or failure leaves consent untouched | ✅ Resolved |
| 59 | Data & state | A stored `repo.remote` can be dropped on a no-op re-run | A persist it when it differs from the git default (upstream else origin, ignoring `repo.remote`) or when the existing config stores it and the user keeps it / B omit whenever it equals the default | ✅ Resolved — A. A second run must not change the issue repository or drop the field | ✅ Resolved |
| 60 | Technical (runtime) | The ST-4 table lists `a\\nb` as an invalid remote, but the approved pattern `^[^:/@\\s]+\\Z` accepts a literal backslash; the table and the pattern disagree | A keep the approved pattern and read the entry as an actual newline (already rejected) / B add a backslash to the excluded set | ✅ Resolved — A (AI — delegated by `--auto-design`). A remote name is a git name, not a URL; the value becomes a dict key and one argv element, never a path or shell string. The ST-4 wording now names an embedded or trailing newline explicitly. See the AR-60 note | ✅ Resolved |
| 61 | Technical (runtime) | The security review proved `write-config` could replace an existing config without validating it, and `--create` did not mean create-only | A validate the existing config before replacement and refuse `--create` on an existing target / B leave the guard to the calling prose | ✅ Resolved — A (AI — delegated by `--auto-design`). Data preservation is a security mechanism inside the approved policy; the toggle, migration, and scaffold callers never pass `--create` for an existing file. The helper is the last line of defense. See the AR-61 note | ✅ Resolved |

## Coverage Map

> **Coverage**: 4/4 clusters · 12/12 categories · 39 merged material candidates · 4 residual limits · Effort: high→high (C1–C3), xhigh→xhigh (C4) · Independence: uniform-effort
> **Freshness**: Coverage as of 2026-12-01; artifacts RD-08, RD-07 and its plan, the config schema, the adapter, setup-codeops, exec-plan/preflight, release.mjs, the test map, this register

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---------|------|----------|----------------------|------------|---------------|------------|
| C1 Product and scope | RD-08 FR/AC, RD-07 surface, adapter, schema, setup-codeops, CHANGELOG | RD-08, RD-07, adapter code, schema, skills, release, tests | live GitHub behavior | 11 | merged into AR #19–29 | high |
| C2 Behavior and edges | every branch and seam, fixtures, doctor, consent, offer | adapter, tests, skills, migrator, release | live label API semantics | 12 | merged into AR #21–36 | high |
| C3 Technical and data | helper reuse, validator keywords, data dir, writers, release | validator, writer patterns, toggle, layout, packaging | Windows/macOS semantics | 15 | merged into AR #37–43 | high |
| C4 Risk and stakeholders | permissions, consent, GHE, writer safety, fallbacks | adapter, RD-07, schema, skills, release | RD-09/10/11 implementations | 13 | merged into AR #44–56 | high |

**Source note:** C1 CV-001/002/003/004/005/006/007/008/009/010/011 → AR #19/20/21/22/23/24/25/26/27/28/29; C2 CV-002/003/006/007/008/009/010/012 → AR #30/31/32/26/33/34/35/36; C3 CV-004/005/006/008/011/013/015 → AR #37/38/39/40/41/42/43; C4 CV-001…013 → AR #44…56. Duplicates were merged by root cause (GHE, remote choice, declined labels, scaffold overwrite, dry-run, AC-7, priority labels, FR-13, label colours).

## Resolution notes

**AR-2 (helper surface).** `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_config.py"` with:
`validate --root <dir>`; `read --root <dir>`; `write-repo --root <dir> --payload
<file> [--dry-run] [--create]`; `write-config --root <dir> --payload <file> [--dry-run] [--create]`;
`consent get --root <dir> --host <h> --owner <o> --name <n>`; `consent set --root <dir> … --value
true|false`. Every command prints one JSON object; validation errors are `{"ok": false, "errors":
[...]}` with exit 1; usage errors exit 2. `--payload` for `write-repo` is exactly the complete `repo`
object; for `write-config` it is a complete config object. The module imports
`load_config`/`validate_config` from its sibling `codeops_repo.py` (the file-size helper’s sibling
pattern). `--dry-run --create` is allowed and creates nothing.

**AR-4 (schema).** `repo` is a closed object: required `enabled` (boolean), `provider`
(`github`|`azure`), `labels` (required `bug`, `gap`, `tech-debt`, `task`, `provenance`, each 1–50
characters, pairwise distinct); optional `host` (one anchored lowercase-hostname pattern, no port;
`detect`/`--host` normalize `www.github.com` to `github.com`), `remote` (`^[^:/@\s]+\Z`),
`priorityLabels` (all three `critical`/`major`/`minor` when present, each 1–50), `pinDashboard`
(boolean). `additionalProperties: false` everywhere. The validator supports exactly `type`, `const`,
`enum`, `minimum`, `minLength`, `maxLength`, `pattern`, `required`, `properties`,
`additionalProperties`; metadata (`$schema`, `$id`, `title`, `description`, `default`, `$comment`) is
ignored; any other keyword is an error. `pattern` fails when `re.search` finds no match; schema
patterns use `\Z`. The distinctness rule lives in `validate_config`, so doctor, the helper, and the
toggle agree.

**AR-5 (hint).** Exact text: `Repo integration is off — run setup-repo to enable issue capture and
CI watching.` Once per session, when `exec-plan` loads a plan and when `preflight` starts an audit.
The section existing with `enabled: false` shows no hint. The per-command refusal keeps
`SETUP_REPO_WARNING` (`scripts/codeops_repo.py:93`) and doctor reports absence separately; a content
test keeps the three strings distinct. The acceptance run opens `exec-plan` twice.

**AR-7 (consent).** Base = `$CODEOPS_DATA_DIR` expanded and resolved, else
`~/.local/share/opencode/codeops`; the file is `<base>/repo/auto-create.json`, never
`<base>/discovery/…`. A base inside `--root` is refused. `get` prints
`{"ok": true, "value": true|false, "key": "<lowercased host>/<owner>/<name>"}`; a missing file/key is
`false`; malformed JSON, an unreadable file, `version` not an integer equal to 1, a non-object
`autoCreate`, or a non-boolean value is `ok:false` and never consent. `set` refuses a malformed file
with a move-aside instruction; every write re-applies `0o600`, uses a unique temp + fsync +
`os.replace`, and refuses symlinks; `false` removes the key and keeps the file.

**AR-13 (write).** `write-repo` reads `codeops/codeops.json`; a missing file is created with
`schema: 1`, `mode: "strict"`, `artifacts` from the layout convention, and the payload. The
pre-check validates the existing object **excluding** `repo`; only a non-`repo` error stops. The
merged object is validated fully. The writer scans the original bytes with a JSON tokenizer (strings,
escapes, depth, decoded top-level keys), rejects a duplicate top-level `repo`, and replaces only
that value’s span (inserting it when absent); everything outside is byte-identical (AC-7). The
comparison for `unchanged` is type-strict (`_same_json_value`). The write uses `encoding="utf-8"`,
`newline=""`, a unique temp in `codeops/`, fsync, the original mode (or `0o644`), a repeated
containment/symlink/non-regular check, and `os.replace`; a failure unlinks the temp. `write-config`
is the separate whole-config writer for the scaffold/migration/toggle; it validates, reserializes,
and uses the same containment/mode/atomic rules.

**AR-19/20 (read-only provider flags).** `detect`, `doctor`, and `label list` accept `--host <bare
host>` (implies `provider: github` unless the host is a known Azure host) and `--remote <name>`.
`label list` additionally accepts `--ignore-repo-config`, which drops the `repo` section before
validation and before the manual remote/provider/host checks. `detect` returns `remotes` as
`[{name, host, repository}]` (repository = owner/name) — never URLs — plus the chosen `issueRemote`; the skill reruns
`detect --remote` after the answer so the consent key uses the chosen issue repository. A configured
remote missing in this clone warns and falls back to default detection. `www.github.com` normalizes
to `github.com`.

**AR-22/43 (scaffold and layout).** A fresh scaffold that finds an existing `codeops/codeops.json`
validates it and leaves it unchanged; invalid → stop with the errors. A migration that moves a repo
to nested reads the config and writes `artifacts` through `write-config`; `migration.md` owns that
step. `_shared/layout-convention.md` owns the `layout → {layout, root}` mapping (`nested → codeops`,
`flat → "."`); `scaffold.md`, `migration.md`, and `analyze-project` cite it, and `artifacts` is
informational because the marker is authoritative.

**AR-28/36 (mixed versions).** The true 3.x behavior is: no caller validates `repo` (doctor pops it,
`resolve_context` strips it), so the section is ignored and integration stays off. The CHANGELOG gets
a durable `## Compatibility` section with that sentence; the feature commit uses a `feat(repo)!:`
subject carrying the same fact so the generated 4.0.0 “Breaking Changes” bullet states it, and task
5.1.4 names the release owner. A hand-written `## Unreleased` note is replaced by `mergeChangelog`
and is only a preview.

**AR-31/52 (repair).** A malformed `repo` is repairable: the pre-check excludes it and `label list
--ignore-repo-config` ignores the section. An invalid `mode` or any other top-level error stops with
the schema errors and leaves the file byte-identical.

**AR-44 (permissions).** Doctor keeps `issue-permission` (read) and adds `label-write`
(`triage || push || maintain || admin`). A `pull`-only user gets a warning; setup-repo skips the
creation list.

**AR-45/58 (consent flow).** After visibility discovery, on a private repository: `consent get`,
show the stored value with a recommended “no”, and ask. The pending change is shown in the preview
and written only after the config write succeeds; a declined or failed write leaves consent
unchanged. A re-run shows the stored value. The question is skipped when integration is disabled or
visibility is unknown.

**AR-48 (tokenizer).** The scanner handles a `repo` inside a string value, a nested `repo`, an
escaped top-level `repo` key (decoded before comparison), and a duplicate top-level `repo`
(rejected); tests cover all four plus insertion and a 4-space file (bytes outside the span
unchanged).

**AR-54 (label distinctness).** The five label values are pairwise distinct; `validate_config`
enforces it, and the skill re-asks until they are.

**AR-56 (re-run).** A second run with unchanged answers returns `action: "unchanged"` and writes
nothing; the comparison is type-strict so a malformed `enabled: 1` is repaired, not treated as
equal.

**AR-57 (detect output).** `detect` returns remote names plus `{name, host, repository}` (repository = owner/name); no raw
URL and therefore no credential can reach the output. A test uses `https://user:token@…`.

**AR-58 (consent timing).** Consent is written after the config write; a declined or failed write
leaves it unchanged; the preview shows the pending value.

**AR-59 (stored remote).** On a re-run, the stored `repo.remote` is the chosen remote and is shown to the user; it is persisted unless the user changes it. The detection default remains `upstream` else `origin` and ignores the stored value, so the skill must honor the stored choice explicitly.

**AR-60 (runtime, auto-design).**
```text
Authority: AI — delegated by --auto-design
Eligibility: Implementation-level interpretation of an approved schema pattern; no product, scope, or access-policy change
Objective: One validity contract that the schema, the helper, and the tests agree on
Decision: Keep `^[^:/@\s]+\Z`; a literal backslash is a valid remote-name character, while an embedded or trailing newline is rejected by `\s`
Evidence: The remote value is compared against `git remote` names and passed as one argv element with `shell=False`; it is never a path, URL, or shell string
Rejected alternatives: Adding `\` to the excluded set would narrow the approved pattern for no security gain and reject a legal git remote name; amending AC-8 would touch the requirements
Strongest counterargument: A literal backslash is unusual in a remote name, so rejecting it would be harmless — but the pattern is the approved contract and rejection has no demonstrated risk
Confidence: High — the value never reaches a path or shell, and a newline is rejected
Hardening: Not required (low-impact, easily reversible interpretation)
Policy version: 1
Root invocation ID: setup-repo-exec-1
Reopen triggers: A consumer treats the remote as a path or shell fragment, or a real remote name with a backslash breaks a provider call
```

**AR-61 (runtime, auto-design).**
```text
Authority: AI — delegated by --auto-design
Eligibility: Implementation-level write-safety mechanism inside the approved data-preservation policy
Objective: Never replace an existing config without validating it
Decision: `write-config` validates an existing target before replacing it, and `--create` refuses an existing target
Evidence: The security review reproduced a silent replacement of a valid and of an invalid existing config; the scaffold/migration prose cannot be the only guard
Rejected alternatives: Leaving the check to the caller prose (reproduced overwrite); a separate force flag (more surface for the same guarantee)
Strongest counterargument: The scaffold validates first, so the helper check is redundant on the happy path — but it is the last line of defense on every recovery path and costs one validation
Confidence: High — the helper is the only writer of the committed config
Hardening: Not required (the security review supplied the reproduction and fix)
Policy version: 1
Root invocation ID: setup-repo-exec-1
Reopen triggers: A caller legitimately needs to replace an invalid existing config without a repair path
```
