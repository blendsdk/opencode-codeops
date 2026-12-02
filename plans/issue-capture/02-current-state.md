# Current State: Issue Capture During Work (RD-09)

> **Document**: 02-current-state.md
> **Parent**: [Index](00-index.md)

## Existing Implementation

### What Exists

- The RD-07 adapter implements every tracker operation RD-09 needs: `issue find`
  (`scripts/codeops_repo.py:1828`), `issue create` (`:1856`), `issue update` (`:1979`), `issue
  comment` (`:2041`), `issue link` (`:2073`), `issue close` (`:2098`), `issue pin` (`:2156`),
  `issue ref` (`:1764`), `scrub` (`:1754`), and `advisory draft` (`:2290`).
- `issue create` takes a payload (`title`, `body`, `kind`, optional `path` and `labels`), derives the
  fingerprint from kind + title + path, adds the kind and provenance labels resolved from the config,
  and is idempotent through the fingerprint lookup (`:1856-1877`, `:1426`).
- `issue find` returns only `{number, state, stateReason}` for the newest fingerprint match; it
  scans raw bodies (full text) with `scan_all=True` (`:1426-1485`).
- `issue update` replaces the body but preserves only the fingerprint line; the title is immutable
  (`:1979-2001`).
- `issue get` returns the neutral issue shape with `labels`, `authorAssociation`, and `external`
  (`:1275-1310`) — the trust fields the capture protocol uses.
- `issue search` is a full-title substring search over all states, capped at 200 (`:1810-1826`);
  `issue list` slices bodies to 500 or 2,000 characters and caps at 200 or 1,000 (`:90-93`,
  `:1798-1807`).
- `advisory draft` requires `summary`, `description`, `severity` (low/medium/high/critical), and at
  least one vulnerability with `package{name, ecosystem}` and `vulnerable_version_range`
  (`:2245-2290`).
- The config helper (`scripts/codeops_config.py`) owns the consent file; the RD-08 `repo` config
  supplies labels, priority labels, pin, and the per-user auto-create opt-in.
- The exec-plan skills already have the findings ledger (`05-findings.md`), the phase-end quality
  step, commit modes, and the session summary template
  (`.opencode/skills/exec-plan/{execution-protocol.md,commit-modes.md}`).
- The preflight report format already persists findings, rulings, and a re-scan path
  (`skills/preflight/report-format.md`).
- `skills/assess-file-size/SKILL.md` already offers a mini-plan after a split verdict.
- The test map already runs content tests through `content.guidance` and adapter tests through
  `scripts.tooling`.

### Relevant Files

| File | Purpose | Changes Needed |
| ---- | ------- | -------------- |
| `_shared/issue-capture.md` | New shared protocol | Candidate model, template, fingerprints, dedupe, batch, dashboard, security, summaries |
| `skills/exec-plan/SKILL.md`, `.opencode/skills/exec-plan/execution-protocol.md`, `commit-modes.md` | Capture points and timing | Phase/plan/lightweight capture, ledger sections, TODO rewrite, summary lines |
| `skills/preflight/SKILL.md`, `report-format.md` | Preflight capture | Deferred-finding qualification, report sections, re-scan stability |
| `skills/assess-file-size/SKILL.md` | Standalone split | Offer the tech-debt candidate when `repo.enabled` |
| `scripts/codeops_repo.spec.test.mjs` | Adapter suite | Composition cases for dashboard identity/update, labels, trust fields, and `issue ref` |
| `scripts/issue-capture-content.spec.test.mjs`, `.impl.test.mjs` | New content suites | Protocol, skill wiring, and drift checks |
| `codeops/test-map/content.json` | Content group | Register the two content files |
| `CHANGELOG.md` | Release note | The issue-capture feature entry |

### Code Analysis

- **The script is complete for RD-09.** The plan adds no command, store, or schema field; the
  protocol composes the existing commands. The only edge that could justify a script change — the
  spoofed newest fingerprint match hiding a trusted older one — is deferred to a separate small
  task (register row 3).
- **Dashboard identity.** `issue find` can locate a fixed identity (`kind=task`, title
  `CodeOps backlog`, path `-`); `issue update` keeps its fingerprint line. The marker is re-emitted
  in the body for humans; it is not the lookup key, because `issue update` drops every body line
  except the fingerprint.
- **Batch orchestration is prose.** The batch is assembled and approved by the agent; the script
  performs each mutation. The tests therefore split into content assertions (the protocol and the
  skill wiring) and adapter composition assertions (the exact command usage).
- **Security handling is session-only.** The draft lives in a private temp subdirectory and is
  deleted after the decision; no committed body and no private store.
- **Files touched are documentation or tests.** All skill files are documentation and size-excluded.
  `scripts/codeops_repo.spec.test.mjs` keeps its existing keep-whole row; new test files are measured
  at phase end.

## File-size verdicts

| Path | Status | Lines | Row |
| ---- | ------ | ----- | --- |
| `scripts/codeops_repo.py` | current | 3,284 | keep-whole 3,284 (reference only, not changed) |
| `scripts/codeops_repo.spec.test.mjs` | current | 3,000 | keep-whole 3,000 (test-only additions) |
| `skills/**`, `_shared/**`, `CHANGELOG.md`, `codeops/test-map/**` | excluded (docs/config) | — | — |

New test files are designed with one concern and measured at phase end; no planning-time split is
planned.

## Gaps Identified

### Gap 1: No shared capture protocol
**Current Behavior:** no document owns qualification, the template, fingerprints, dedupe, the batch,
the dashboard, or security; every skill would restate them.
**Required Behavior:** one protocol document that the skills link to.
**Fix Required:** 03-01.

### Gap 2: No capture points
**Current Behavior:** exec-plan, preflight, and assess-file-size never collect candidates or show a
batch; the findings ledger holds review findings only.
**Required Behavior:** capture at the defined points, with the ledger/report sections, batch timing,
TODO rewrite, and summary lines.
**Fix Required:** 03-02, 03-03.

### Gap 3: No dashboard or security handling
**Current Behavior:** there is no dashboard issue, no security placeholder, and no trust guard for
a fingerprint match.
**Required Behavior:** the deterministic dashboard identity and regeneration; an immediate private
security offer; a trusted-match rule.
**Fix Required:** 03-01.

## Dependencies

### Internal Dependencies
- RD-07 (`scripts/codeops_repo.py`, its fake-`gh` suite), RD-08 (`repo` config, labels, consent),
  RD-06 (`assess-file-size` split verdicts).
- The exec-plan/preflight skills, the findings ledger, the preflight report format, the test map.

### External Dependencies
- `gh` on `PATH` for live runs (the fake CLI covers tests); Python 3.8+; git.

## Risks and Concerns

| Risk | Likelihood | Impact | Mitigation |
| ---- | ---------- | ------ | ---------- |
| An unapproved scrubbed draft is committed and later declined | Medium | Medium | Recorded residual (register row 1); scrub before storage; the user owns the plan |
| A security draft leaks via the shared temp root | Low | High | 0700 per-run dir, 0600 file, deleted after the decision (register row 2) |
| A spoofed newest fingerprint suppresses a real candidate | Low | High | Trust guard via `issue get`; residual documented; separate adapter task (row 3) |
| Auto-create publishes a near duplicate | Medium | Medium | A near match downgrades the line to manual (row 9) |
| The dashboard loses its marker or duplicates | Low | Medium | Deterministic identity via `issue find`; marker re-emitted (row 4) |
| The dashboard body exceeds the 60k limit | Low | Medium | Per-group truncation with a count (row 5) |
| Per-candidate find/search hits a rate limit | Medium | Low | Batch cap 20; rate-limit stop leaves the rest pending (row 19) |
