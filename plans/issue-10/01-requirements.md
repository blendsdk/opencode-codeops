# Requirements: Test Design Guidance for Selection

> **Document**: 01-requirements.md
> **Parent**: [Index](00-index.md)

## Feature Overview

Add selection-aware test-design guidance to the `organize-tests` skill so authors of new or
changed tests keep test identity, ownership, cost, fixtures, and oracles compatible with map-based
selection. The change is documentation and content-test only: it does not edit product or runtime
tests and does not edit project tests under the skill's guidance; it extends only this plugin's
existing `organize-tests` content test files. It adds no map fields, changes no audit output, and
does not alter the selector or full gate.

## Issue sources

| Ref | External | Provenance |
|-----|----------|------------|
| gh:10 | no | Deferred follow-up to gh:9 sections 3–6; selected item 1, paraphrased |

## Functional Requirements

### Must Have

- [ ] **R1** — `organize-tests` exposes test-design guidance covering stable test identity, one
  behavior owner, explicit inputs and environment, cost tier, meaningful failure, fast/slow
  separation, a small end-to-end witness per critical boundary, real local objects with fixed
  fixtures and reproducible seeds, no mocks of the behavior under test, no implementation-mirroring
  tests, and an independent spec oracle (AR-2, AR-3, AR-6, AR-7, AR-8).
- [ ] **R2** — The guidance lives in a concise `SKILL.md` entry section linked to a new
  `references/test-design.md`; the entry section and reference both cross-link the installed
  `_shared/spec-first-ordering.md` and `_shared/test-selection.md` protocols with working
  installed-layout depths (AR-4).
- [ ] **R3** — The guidance is advisory for new or changed project tests and preserves the
  non-destructive skill contract: existing project tests are never edited, acceptance modes stay
  valid, and no schema, audit, or runtime selector behavior changes; only this plugin's existing
  `organize-tests` content test files are extended to pin the guidance (AR-1, AR-3).
- [ ] **R4** — Existing `organize-tests` content tests pin the guidance, links, reference
  registration, and leak checks without adding a new test file or test-map entry (AR-5).
- [ ] **R5** — The change is recorded in `CHANGELOG.md` and linked from the roadmap as its own
  issue-built plan row.
- [ ] **R6** — Fixture and environment guidance requires synthetic or non-sensitive data with no
  secrets, credentials, PII, or production snapshots (AR-9).

### Won't Have (Out of Scope)

- The other deferred gh:10 items: plan-level test obligations, measured cost evidence, shadow
  rollout changes, and optional shared-helper/fixture map fields (AR-1, AR-6).
- Runtime selector, schema, map-validator, audit, or CI changes.
- Changes to `setup-codeops` or `analyze-project` guidance.

## Technical Requirements

### Compatibility

Installed skills resolve sibling `_shared` documents at the install root; the new reference uses
the `../../../_shared/...` depth and `SKILL.md` keeps `../../_shared/...`. No map schema or CLI
contract changes (AR-4).

### Security

The guidance carries the existing no-secrets and no-PII policy into fixture design: synthetic or
non-sensitive fixtures, reproducible seeds, and no committed production snapshots or credentials
(AR-9). No runtime input handling changes.

## Scope Decisions

| Decision | Options Considered | Chosen | Rationale | AR Ref |
| -------- | ------------------ | ------ | --------- | ------ |
| Guidance authority | Advisory docs only / new metadata or audit rules | Advisory docs only | Preserves existing tests, schema, and non-destructive skill contract | AR #1, AR #5 |
| Cost vocabulary | Map tiers and budgets / separate labels | Map tiers and budgets | Avoids conflicting vocabulary and schema drift | AR #2 |
| End-to-end witness | Advisory with existing acceptance modes / mandatory automated witness | Advisory with existing modes | Keeps acceptance and full-gate contracts unchanged | AR #3 |
| Guidance home | New reference plus skill section / extend existing references only | New reference plus skill section | Discoverable from the skill entry with canonical cross-links | AR #4 |
| Inputs and environment | Existing map fields / new input, environment, or seed fields | Existing map fields | Uses `requires`, `durationSec`, `acceptance`, `sources`, and `fullOnPaths` | AR #6 |

> **Traceability:** Every scope decision references the Ambiguity Register entry that resolved it.
> See `00-ambiguity-register.md`.

## Acceptance Criteria

1. [ ] R1 and R2 are present in `SKILL.md` and `references/test-design.md`, with working links.
2. [ ] R3 is preserved: no product or runtime test content, project-test guidance, acceptance rule, map
   schema, audit rule, or selector behavior changes; only the plugin's organize-tests content
   test files are extended.
3. [ ] R4: the existing content spec and impl suites pass and would fail if the guidance, link, or
   reference registration were removed.
4. [ ] R5: `CHANGELOG.md` and `plans/00-roadmap.md` record the plan.
5. [ ] `npm run verify` passes at plan completion.
