# Findings Ledger: Remove the Local Discovery Page and Its Agent Tools

> **Document**: 05-findings.md
> **Parent**: [Index](00-index.md)
> **CodeOps Artifact Schema**: 1

## Phase 1 — Runtime and packaging

**Review:** one independent correctness reviewer on `git diff 64a0129..10704be` (plus bookkeeping);
strict scope. Checks run: `npx tsc --noEmit`; the three Phase 1 suites (14/14); all plugin suites
(134/134); `check --strict` (`map ok`); `npm ls --all` (clean); lockfile and pack payload contents.

| ID | Severity | Finding | Ruling |
|----|----------|---------|--------|
| RV-001 | 🔵 OBSERVATION | `Last Updated` moved from the authored `20:05` to `18:10` | No change: the authored plan stamps were ahead of the clock; `codeops_plan.py mark` writes the real local time and stays authoritative |

**Phase 1 evidence:** red 8 expected failures → green 14/14; IT-1 (`npm ci --ignore-scripts` OK;
`npm pack` 162 files, none under `discovery-ui/`; `npm ls react esbuild` `(empty)`, exit 1 as
expected); IT-2 (`tsc` OK); full `npm run verify` PASS (1442 pass, 0 fail); file-size: every touched
source under the signal. Lockfile: 118 entries removed, 0 added, 0 version changes.

## Phase 2 — Config key, guidance, and documentation

**Reviews:** `agent-pipeline-reviewer` (required: AGENTS.md managed blocks, legacy-line contract,
containment) and one independent correctness reviewer, both on `git diff c42c569..629af9f` (plus
the spec commits); strict scope. The correctness reviewer ran `npm run verify` (1436 pass, 0 fail).

| ID | Source | Severity | Finding | Ruling |
|----|--------|----------|---------|--------|
| RV-002 | pipeline RV-001 | 🟠 MAJOR | analyze-project step 11 turned the old Discovery-only "markers missing → stop" rule into a general rule, blocking first-time section creation | Fixed (auto-design, necessary correction): neither marker → step 4 creates the section; only malformed markers (one present, duplicated, reversed) stop |
| RV-003 | pipeline RV-002 | 🟡 MINOR | setup-codeops "absent" vs "missing markers" bullets overlapped | Fixed: zero markers = absent (silent); malformed = one present, duplicated, or reversed |
| RV-004 | correctness RV-001 | 🟡 MINOR | Section-absence checks passed on a surviving empty or renamed heading | Fixed: `assertNoHeading` per file |
| RV-005 | correctness RV-002 | 🔵 OBSERVATION | The preflight audit paragraph sat under `## Auto-effort option` after the option section above it was removed | Fixed: `## Audit` heading |
| RV-006 | correctness RV-004 | 🔵 OBSERVATION | `ROOT` from `URL.pathname` breaks on paths with spaces | Fixed in both new suites (`fileURLToPath`) |
| RV-007 | pipeline RV-003 | 🔵 OBSERVATION | The untracked local `.opencode/` install still has the old skills | Refresh locally before the Phase 3 smoke; the smoke reads the repository skill text directly |
| RV-008 | both | 🔵 OBSERVATION | `scripts/bench/harness/build_ref.py:18` names the deleted toggle | No change (AR-19: dev-only, historical refs) |

**Runtime notes:** the 2.2.4 full gate caught the Deferred/Accepted Risk ruling removed with
`### Discovery path` (restored, AR-25), and once hit a load-sensitive flake in
`scripts/codeops_repo_issues.spec.test.mjs` (truncated 1 MB fixture JSON; 35/35 three times alone;
pre-existing, unrelated; recorded, not filed — repo integration is off). The old content suite's
deletion rode along in `97e8ca5`; its `content.json` swap landed in `007355a`.

**Phase 2 evidence:** red 20 expected failures → green 115/115 targeted; full gate PASS; IT-3:
`codeops_repo.py issue list` → `invalid-input` "invalid configuration: /discovery: unknown property"
and `codeops_config.py validate` → `/discovery: unknown property`, both exit 1.

## Phase 3 — Acceptance

### AC-8 smoke (task 3.1.1)

A CRLF fixture repository had `AGENTS.md` with: a legacy line outside the managed block, an
indented legacy line inside `CODEOPS-PROJECT`, a legacy line inside the owned `CODEOPS-TESTING`
sub-block, trailing spaces on a hand-written line, and text after the block. A fresh agent given
only the setup-codeops `## Legacy guidance cleanup` text (layout branch = no-op, not `--dry-run`)
removed exactly the indented in-block line and its CRLF (557 → 480 bytes). Independent byte check:
the result equals the original minus that one line; the outside and `CODEOPS-TESTING` copies remain;
every line ending is still CRLF; it printed `Removed the legacy Discovery line from AGENTS.md.` The
agent's three interpretation questions (indented copy, `\r\n` terminator, marker recognition) were
answered correctly and are now stated explicitly in the skill. Residual limit: analyze-project's
drop happens through its managed-section regeneration and was not smoke-run (ST-13 pins the text).

### Acceptance evidence (task 3.1.2)

| AC | Evidence |
|----|----------|
| AC-1 — no page/runtime/script/plugin Discovery file | ST-5, ST-8 (filesystem); `discovery-ui/` absent on disk; `git status` clean |
| AC-2 — no `codeops_discovery_*` tool | ST-1: full plugin setup with `discovery: {enabled: true}` registers none (red listed all three); ST-2 |
| AC-3 — no Discovery flag; chat-only rounds | ST-10 (shipped payload), ST-11 (`### Question rounds`; no page wording), re-pinned plan/requirements coverage suites |
| AC-4 — `discovery` fails naming `/discovery`; schema has no property | ST-3, ST-6; IT-3: adapter `invalid-input` "invalid configuration: /discovery: unknown property" and `codeops_config.py validate` → `/discovery: unknown property`, both exit 1 |
| AC-5 — verify passes; no Discovery build/typecheck/UI deps | ST-4; IT-1 (`npm ci`, pack 162 files, `npm ls` `(empty)`); IT-2; `npm run verify` PASS (Phase 1 1442/0, Phase 2 1436/0) |
| AC-6 — five groups; `check --strict`; AGENTS says five | ST-7, ST-17; `map ok` |
| AC-7 — no README section, no `_shared/discovery.md`, guard empty | ST-8, ST-9, ST-15 |
| AC-8 — legacy line removed on refresh, other bytes preserved | ST-13 + the smoke above; analyze-project never renders it (ST-13) — residual limit above |
| AC-9 — user data untouched; note says removable by hand | No code reads or deletes it; the real `~/.local/share/opencode/codeops/discovery` was last modified 2026-10-29 with 0 newer files after this run; ST-16 |
| AC-10 — CHANGELOG breaking note | ST-16 (Compatibility names page, three tools, five flags, key, error, port, data path); `## Unreleased` Breaking Changes bullet; three `!` commits |
| AC-11 — methodology still works in chat | ST-12 (Full Discovery, `discovery-phases.md`, both coverage-hunt phases, cluster partition), ST-11, re-pinned coverage suites; this plan's own coverage hunt and preflight ran with chat-only rounds |

### Acceptance review (task 3.1.3)

One independent acceptance reviewer on `git diff 64a0129..HEAD`: AC-1…AC-11 delivered, 0 findings.
It ran `npm run verify` (1436 pass, 0 fail, version ok), `check --strict` (`map ok`), the pack payload
(no Discovery file), and `node scripts/release.mjs release --type auto --tag next --dry-run`
(`Version: 3.1.0 -> 4.0.0 (major)` from the three `!` commits). Leftovers outside the package are
already ruled (RV-007 local `.opencode/` install, RV-008 bench builder).

### Final gate (task 3.1.4)

`npm run verify` exit 0 — 1436 tests, 1436 pass, 0 fail, 0 cancelled, 0 skipped; `version ok: 3.1.0`.
`node bin/codeops-test.mjs check --strict` → `map ok`.
