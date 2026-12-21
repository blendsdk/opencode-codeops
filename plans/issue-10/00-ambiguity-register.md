# Ambiguity Register: issue-10

> **Status**: ✅ GATE PASSED — all 9 items resolved
> **Last Updated**: 2026-12-21 19:35

| # | Category | Ambiguity / Gap | Options Presented | User Decision | Status |
|---|----------|-----------------|-------------------|---------------|--------|
| 1 | Scope ambiguities | Is the test-design guidance advisory for new and changed tests only, or does it add required per-test metadata, schema, audit findings, or existing-test rewrites? | Advisory guidance only / add metadata or audit rules | Authority: AI — delegated by --auto-design (see AR-1) | ✅ Resolved |
| 2 | Naming & terminology | Does "cost tier" and fast/slow separation reuse the map's existing tiers, `durationSec`, and budgets, or introduce new labels? | Existing map tiers and budgets / separate vocabulary | Authority: AI — delegated by --auto-design (see AR-2) | ✅ Resolved |
| 3 | Behavioral gaps | Must every critical boundary have an automated end-to-end witness test, or do `manual`, `external`, and `na` acceptance records stay valid? | Advisory witness with existing acceptance modes / mandatory automated witness | Authority: AI — delegated by --auto-design (see AR-3) | ✅ Resolved |
| 4 | UX & presentation | Where does the guidance live, and which existing rules stay canonical to avoid duplicate owners and broken installed links? | New reference linked from SKILL.md with canonical cross-links / restated rules in place | Authority: AI — delegated by --auto-design (see AR-4) | ✅ Resolved |
| 5 | Integration points | How are the new guidance and reference file pinned by content tests without escaping link, leak, or task-selection coverage? | Extend existing content tests and lists / new test file and map entry | Authority: AI — delegated by --auto-design (see AR-5) | ✅ Resolved |
| 6 | Data & state | How do inputs, environment, reproducible seeds, shared fixtures, and slow external observations map onto existing map fields? | Authoring guidance tied to existing fields / new metadata | Authority: AI — delegated by --auto-design (see AR-6) | ✅ Resolved |
| 7 | Naming & terminology | What is a stable test identity across file-based and target-based runners? | Per-adapter path/target identity / one global naming scheme | Authority: AI — delegated by --auto-design (see AR-7) | ✅ Resolved |
| 8 | Naming & terminology | Does "one behavior owner" mean one owning group per behavior or a required named person in the map `owner` field? | Owning group per behavior / required named person | Authority: AI — delegated by --auto-design (see AR-8) | ✅ Resolved |
| 9 | Security & compliance | What data rules apply to fixed fixtures and declared test environments? | Synthetic non-sensitive data with no secrets, PII, or production snapshots / rely only on general standards | Authority: AI — delegated by --auto-design (see AR-9) | ✅ Resolved |

## Coverage Map

> **Coverage**: 4/4 clusters · 12/12 categories · 24 candidates · 4 residual limits · Effort: high→unavailable (C4 xhigh→unavailable, fail-open) · Independence: mixed-effort
> **Freshness**: Coverage as of 2026-12-21; artifacts issue action boundary, `skills/organize-tests/**`, `_shared/test-selection.md`, `_shared/spec-first-ordering.md`, `standards/coding-standards-full.md`, content tests, and test map config

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---------|------|----------|----------------------|------------|---------------|------------|
| C1 Product and scope | skill entry, protocol, references, shared selection docs, standards, content tests, map config | `skills/organize-tests/**`, `_shared/test-selection.md`, `_shared/spec-first-ordering.md`, standards, content tests, map config | plan docs did not exist yet; runtime selector out of scope | 6 | merged into AR-1..AR-6 | high |
| C2 Behavior and edges | skill boundaries, map vocabulary, acceptance modes, content-test wiring, slow/external cases | skill and references, selection protocol, spec-first protocol, content tests, map config | plan docs did not exist yet; runtime selector out of scope | 5 | merged into AR-1..AR-6 | high |
| C3 Technical and data | identity, cost tier, ownership, data mapping, placement, canonical ownership, witness definition | skill and references, schema, selection protocol, spec-first protocol, installer, content tests | plan docs did not exist yet; runtime selector and schema changes out of scope | 7 | merged into AR-1..AR-8 | high |
| C4 Risk and stakeholders | fixture data protection, cost tier, environment probes, safety contract, canonical links, witness modes | issue boundary, skill and references, selection protocol, spec-first protocol, standards, installer | plan docs did not exist yet; downstream projects and runtime internals out of scope | 6 | merged into AR-1..AR-9; effort xhigh unavailable | medium |

**Source note:** C1-CV001/C1-CV005/C2-CV001/C4-CV004 → AR-1; C1-CV002/C2-CV002/C3-CV002/C4-CV002 → AR-2; C1-CV003/C2-CV003/C3-CV007/C4-CV006 → AR-3; C1-CV004/C3-CV005/C3-CV006/C4-CV005 → AR-4; C1-CV006/C2-CV004 → AR-5; C2-CV005/C3-CV004/C4-CV003 → AR-6; C3-CV001 → AR-7; C3-CV003 → AR-8; C4-CV001 → AR-9.

### Resolution Notes

**AR-1:**
```text
Authority: AI — delegated by --auto-design
Eligibility: scope interpretation and documentation consistency inside the confirmed docs-only guidance boundary; no product behavior change.
Objective: add advisory test-design guidance without changing tests, schema, audit rules, or existing coverage.
Decision: guidance applies to new and changed tests as review guidance. Existing non-conforming tests are reported or left untouched, never edited, renamed, or weakened. No new test metadata, map fields, validation rules, or audit findings.
Evidence: skills/organize-tests/SKILL.md:3,13-15,26,147; _shared/test-selection.md:38-45; map-health.md:5-21; issue scope keeps runtime selector and existing full gate unchanged.
Rejected alternatives: requiring per-test metadata or extending audit findings would change observable skill behavior and exceed the confirmed scope.
Strongest counterargument: advisory rules can be ignored; keeping existing tests untouched preserves the non-destructive contract.
Confidence: High — matches the skill's existing safety contract.
Hardening: in-context reframing and evidence check; no independent challenger required for a minor docs decision.
Policy version: 1
Root invocation ID: deliver-gh10-20261221
Reopen triggers: a request to validate or report design-rule violations in existing tests.
```

**AR-2:**
```text
Authority: AI — delegated by --auto-design
Eligibility: naming and testing-strategy vocabulary within the existing map contract.
Objective: keep guidance aligned with the selector's existing tier and budget model.
Decision: "cost tier" means the existing map tier (`task`, `phase`, `release`, `acceptance`) constrained by `durationSec` and the 120 s target / 180 s acceptable budget. Fast/slow split maps fast deterministic contract checks to the task tier and slow integration, hardware, or end-to-end observations to phase, release, or acceptance. No new field or label.
Evidence: schemas/test-map.schema.json:110-125; _shared/test-selection.md:38-42,80-81; skills/organize-tests/SKILL.md:63-65; map-health.md:17,38-42.
Rejected alternatives: a separate cost-tier vocabulary would conflict with the map's tier enum and audit rules.
Strongest counterargument: prose can describe cost without naming fields; tying it to existing terms prevents drift.
Confidence: High — direct match to schema and docs.
Hardening: in-context derivation; no external challenger needed.
Policy version: 1
Root invocation ID: deliver-gh10-20261221
Reopen triggers: map tier or budget contract changes.
```

**AR-3:**
```text
Authority: AI — delegated by --auto-design
Eligibility: testing-strategy guidance within confirmed acceptance modes; no acceptance-criteria change.
Objective: keep guidance compatible with existing per-slice acceptance records.
Decision: the end-to-end witness is advisory guidance for new tests where feasible: prefer a small automated release/acceptance witness for each critical boundary; existing `manual`, `external`, and `na` acceptance records remain valid and unchanged.
Evidence: skills/organize-tests/SKILL.md:63-72; map-health.md:15-16; references/shadow-mode.md; standards/coding-standards-full.md:108.
Rejected alternatives: requiring an automated witness for every boundary would tighten validation outside confirmed scope.
Strongest counterargument: advisory wording could let a critical boundary lack automation; existing acceptance records keep the decision visible.
Confidence: High — aligns with current contract.
Hardening: in-context reframing; no challenger required.
Policy version: 1
Root invocation ID: deliver-gh10-20261221
Reopen triggers: a requirement to enforce automated witnesses in map validation.
```

**AR-4:**
```text
Authority: AI — delegated by --auto-design
Eligibility: documentation structure and internal links; technical writing decision.
Objective: make guidance discoverable without duplicating canonical rules or breaking installed links.
Decision: add a concise "Test design guidance" section to `skills/organize-tests/SKILL.md` linking a new `references/test-design.md`; cross-link installed `_shared/spec-first-ordering.md` and `_shared/test-selection.md` with correct relative depth. Keep shared testing standards and spec-first ordering canonical; restate only concise selection-specific guidance and do not link the plugin-injected standards path.
Evidence: skills/organize-tests/SKILL.md:3,30-118,124-143; bin/install-skills.mjs:51-59,161-175; _shared/spec-first-ordering.md:5-11,59-62; _shared/test-selection.md:5-7.
Rejected alternatives: extending only existing references hides the guidance from the skill entry; duplicating all standards creates a second owner and a broken installed link.
Strongest counterargument: a new reference adds one file; the focused reference keeps SKILL.md readable and testable.
Confidence: High — verified installer copy behavior.
Hardening: in-context link/path check; no challenger required.
Policy version: 1
Root invocation ID: deliver-gh10-20261221
Reopen triggers: installed resource layout or skill reference convention changes.
```

**AR-5:**
```text
Authority: AI — delegated by --auto-design
Eligibility: testing strategy and task wiring for documentation content.
Objective: prove the guidance and its new reference through existing task-tier checks.
Decision: extend `scripts/organize-tests-content.spec.test.mjs` and `scripts/organize-tests-content.impl.test.mjs`; add `references/test-design.md` to the hardcoded reference-link and leak-guard lists. No new test file or test-map entry is needed.
Evidence: scripts/organize-tests-content.spec.test.mjs:171-200; scripts/organize-tests-content.impl.test.mjs:38-45,110-125; codeops/test-map/content.json:23-62 already runs both files.
Rejected alternatives: a new content-test file would require map command registration and duplicate the existing suite owner.
Strongest counterargument: a separate file isolates concerns; the existing suite is small and owns the organize-tests contract.
Confidence: High — current list tests fail closed on unlinked or unchecked references.
Hardening: in-context verification against test file; no challenger required.
Policy version: 1
Root invocation ID: deliver-gh10-20261221
Reopen triggers: organize-tests content tests split into new files.
```

**AR-6:**
```text
Authority: AI — delegated by --auto-design
Eligibility: testing strategy using existing map fields; no schema change.
Objective: explain inputs, environment, fixtures, and external observations without inventing metadata.
Decision: keep inputs, seeds, and detailed environment notes in test code or local evidence; map declared tool/service needs to existing `requires` names and `policy.requirements` probes; map shared helpers and fixtures to `sources` or `fullOnPaths`; slow external or hardware observations use phase/release groups with `requires` probes and `manual`/`external` acceptance. Never mock the behavior under test.
Evidence: schemas/test-map.schema.json:110-127; _shared/test-selection.md:38-45,70-74; skills/organize-tests/SKILL.md:80-81; map-health.md:20-24; issue excludes new helper/fixture map fields.
Rejected alternatives: adding input/environment/seed map fields is explicitly deferred; leaving dependencies unmodeled hides missing tools.
Strongest counterargument: test-code comments are less discoverable than map fields; existing fields already carry ownership and prerequisites.
Confidence: High — existing fields cover the required cases.
Hardening: in-context schema check; no challenger required.
Policy version: 1
Root invocation ID: deliver-gh10-20261221
Reopen triggers: a concrete need for new helper, fixture, or environment map fields.
```

**AR-7:**
```text
Authority: AI — delegated by --auto-design
Eligibility: naming and testing strategy terminology.
Objective: make stable test identity compatible with every supported adapter.
Decision: define stable identity per adapter: file-based groups use the repository-relative test file path; target-based groups use the native target, package, or test ID; test-case names stay stable within that identity so ownership and `--include` remain predictable.
Evidence: skills/organize-tests/references/analysis-protocol.md:29-35; language-adapters.md:8-38; _shared/test-selection.md:68-74.
Rejected alternatives: a single global naming scheme conflicts with target-based discovery.
Strongest counterargument: per-adapter rules are slightly longer; they match the map's actual ownership model.
Confidence: High — grounded in analysis protocol and adapters.
Hardening: in-context evidence check; no challenger required.
Policy version: 1
Root invocation ID: deliver-gh10-20261221
Reopen triggers: a new adapter with a different identity unit.
```

**AR-8:**
```text
Authority: AI — delegated by --auto-design
Eligibility: naming and ownership guidance within the existing map model.
Objective: avoid confusing behavior ownership with the optional human `owner` field.
Decision: "one behavior owner" means one owning group/slice per behavior and one group per test unit; the optional human `owner` field remains separate and is not required by this guidance.
Evidence: skills/organize-tests/SKILL.md:49-51,114,152; map-health.md:13-14; schemas/test-map.schema.json:125,159.
Rejected alternatives: requiring the optional human owner field would add an implied validation rule outside scope.
Strongest counterargument: named owners improve accountability; the map's existing optional field can still record them.
Confidence: High — matches existing wording.
Hardening: in-context evidence check; no challenger required.
Policy version: 1
Root invocation ID: deliver-gh10-20261221
Reopen triggers: map validation starts requiring the human `owner` field.
```

**AR-9:**
```text
Authority: AI — delegated by --auto-design
Eligibility: security guidance within the existing no-secrets and no-PII policy.
Objective: keep fixed fixtures and declared environments safe by default.
Decision: use synthetic or non-sensitive fixed fixture data with reproducible seeds; never embed secrets, credentials, or PII, and never commit production snapshots. Keep secrets in local environment or a secret manager outside test fixtures.
Evidence: standards/coding-standards-full.md:51; agents-testing-block.md:73; shadow-mode.md:47-48; existing security policy already bans hardcoded secrets and logged PII.
Rejected alternatives: relying only on general standards leaves fixture guidance silent.
Strongest counterargument: a single sentence cannot cover every compliance regime; the existing security standards remain authoritative.
Confidence: Medium — general policy fit; repository-specific compliance rules may add stricter requirements.
Hardening: in-context policy check; no challenger required.
Policy version: 1
Root invocation ID: deliver-gh10-20261221
Reopen triggers: project-specific fixture or test-data compliance policy.
```

## Deliver questions

<!-- codeops:deliver-plan v1 issue=10 -->
Base: main

| Q | AR | Question | Options | Status | Answer | Comment |
|---|----|----------|---------|--------|--------|---------|
