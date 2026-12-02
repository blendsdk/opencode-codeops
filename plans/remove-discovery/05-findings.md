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
