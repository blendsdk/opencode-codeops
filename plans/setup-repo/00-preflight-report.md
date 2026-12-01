# Preflight Report: setup-repo Plan

> **Status**: 🚧 Iteration 1 complete — 30 merged findings resolved; iteration 2 re-scan pending
> **Artifact**: Implementation plan at `plans/setup-repo/` — 10 documents (the nine plan documents + this report)
> **Audited revision**: commit `9aa4078` plus the revision pass (target hash recorded at iteration 2)
> **Codebase Grounded**: 30+ source, skill, and test files examined; every cited code claim checked
> **Independence**: uniform-effort — five blind cluster auditors, all same-model; the plan was authored in the same session (⚠️ same-session review, mitigated by independent cluster packets)
> **Scope**: strict — audit target is the plan folder; RD-08, RD-07, and the code are context
> **Last Updated**: 2026-12-01 22:20

## Codebase Context Summary

**Tech stack:** Python 3.8+ stdlib helpers, Node test runner, Markdown skills, a JSON Schema-validated
project config, and a provider adapter over `gh`.

**Key files examined:** `scripts/codeops_repo.py` (validator, context, doctor, flags, labels),
`schemas/codeops-config.schema.json`, `bin/lib/discovery-store.mjs`,
`scripts/discovery-toggle.mjs`, `scripts/codeops-migrate.sh`, `skills/setup-codeops/*`,
`skills/exec-plan/SKILL.md`, `skills/preflight/SKILL.md`, `skills/analyze-project/SKILL.md`,
`_shared/layout-convention.md`, `scripts/release.mjs`, `codeops/test-map/*`, and both adapter test
suites.

**Key observations:**

- The validator supports a fixed keyword subset and silently ignores the rest; the root schema uses
  metadata keywords, so an unknown-keyword rule needs an allowlist.
- `resolve_context` strips `repo` before validation, and `doctor` strips it again.
- `validConfig()` is a shallow spread; ten inline `repo` overrides would become invalid.
- `detect` does not return remotes; `_git_remotes` returns URLs; `--host` alone does not set the
  provider.
- Consent has no writer; the data-dir helper appends `/discovery`.
- `release.mjs` replaces `## Unreleased`; the generated breaking list uses commit subjects.
- The scaffold writes the config verbatim; the migration preserves it byte-for-byte.

## Summary by Severity

| Severity | Count | Status |
|----------|-------|--------|
| 🔴 CRITICAL | 1 | Resolved |
| 🟠 MAJOR | 19 | Resolved |
| 🟡 MINOR | 10 | Resolved |
| 🔵 OBSERVATION | 0 | — |

The five cluster audits produced ~78 raw candidates; they were merged by root cause into the 30
findings below (duplicates: fixture migration, GHE/remote, scaffold writer, consent timing,
`--ignore-repo-config`, spec/impl boundary, map timing, release note).

## Findings (merged)

| PF | Severity | Dimension | Location | Finding | Resolution |
|----|----------|-----------|----------|---------|------------|
| PF-001 | 🔴 | Consistency | `03-01` §Validator | Unknown-keyword rejection makes the committed schema fail its own metadata | Allowlist + metadata exemptions + ST-4 |
| PF-002 | 🟠 | Consistency | AR #13 | Row still chose reserialize; contradicts the span writer and AC-7 | Row and note rewritten to the span writer; `write-config` documented separately |
| PF-003 | 🟠 | Consistency | AR #35 | Offer limited to scaffold/migration; contradicts AR #53 and FR-12 | Row rewritten to any successful interactive run |
| PF-004 | 🟠 | Consistency | `03-02` step 6 | Skill “warns” about duplicate labels; the helper rejects | Re-ask until distinct; validator enforces; error row added |
| PF-005 | 🟠 | Test impact | adapter fixtures | Shallow `validConfig()` plus ten inline partial `repo` overrides | `repoSection(partial)` deep merge; all ten call sites enumerated and migrated |
| PF-006 | 🟠 | Ambiguity | `03-02` | No payload-assembly step; `host`/`remote` never persisted | Step 8 builds `repo.json` + label payloads; every field listed |
| PF-007 | 🟠 | Completeness | `03-03` | Scaffold/migration promised a whole-config write no command provides | `write-config` added; scaffold leaves a valid file unchanged; migration uses `write-config`; `migration.md` added |
| PF-008 | 🟠 | Consistency | `03-01` | `validate --config` without `--root` | Sources are mutually exclusive; the toggle uses `write-config --root` |
| PF-009 | 🟠 | Completeness | `99` Phase 2 | `resolve_context` strip never tasked | Task 2.2.1 validates the whole config; `--ignore-repo-config` drops the section |
| PF-010 | 🟠 | Feasibility | `03-03` flags | `--host` does not imply `provider: github`, so GHE still has no provider | `--host` implies GitHub; carried through every discovery command; GHE visibility/consent tested |
| PF-011 | 🟠 | Feasibility | `detect` output | Only a remote list, no per-remote repository; no rerun after the choice | `remotes: [{name, host, owner, name}]` + `issueRemote`; rerun `detect --remote` |
| PF-012 | 🟠 | Security | `03-02` step 7 | Consent written before the config confirmation | Consent written only after the config write succeeds (AR #58) |
| PF-013 | 🟠 | Edge cases | `resolve_context` | A configured remote missing in a clone is a hard error | Warn and fall back to default detection |
| PF-014 | 🟠 | Security | `03-03` | `--ignore-repo-config` is inert on `detect`/`doctor` and prefix-unsafe | Scope to `label list`; semantics “ignore the section before validation and manual checks” |
| PF-015 | 🟠 | Completeness | `03-03` permissions | Replacing `issue-permission` deletes read reporting; ordered test unupdated | Keep `issue-permission`; add `label-write` |
| PF-016 | 🟠 | Consistency | `07`/`03-01`/`99` | ST-16/17 spec/impl boundary disagrees across three documents | ST-1…16 spec, ST-17 impl; ranges fixed |
| PF-017 | 🟠 | Ordering | `99` Phase 3 | ST-28 map clause passes before the map is registered | Register the files in 3.1.3 |
| PF-018 | 🟠 | Completeness | `03-03`/`99` | AC-11’s release subject has no task or owner | Task 5.1.4 records the subject and the release owner |
| PF-019 | 🟠 | Testability | `07` | AC-1 once-per-session, AC-4 decline, AC-9 private-only unobserved | Acceptance rows + content assertions added |
| PF-020 | 🟠 | Feasibility | `07` E2E | The fake-`gh` harness is private to the adapter spec | Named adapter cases + a documented manual smoke; no new harness |
| PF-021 | 🟡 | Feasibility | `03-01` | `pattern` args reversed; `$` allows a trailing newline | `re.search(pattern, value)`; `\Z`; whitespace test |
| PF-022 | 🟡 | Security | `03-01` consent | Non-boolean values/`version:true` read as consent; `set` on malformed undefined | Type-strict `version`/values; fail-closed `get`; `set` refuses |
| PF-023 | 🟡 | Edge cases | `03-01` | `unchanged` uses loose equality (`enabled:1` == `true`) | Type-strict comparison; repair case added |
| PF-024 | 🟡 | Security | `detect` | Raw remote URLs can leak credentials into context | Names + structured host/owner/name only; token test |
| PF-025 | 🟡 | Edge cases | schema | `priorityLabels` partial maps validate | All three required when present |
| PF-026 | 🟡 | Security | host validation | Prose-only regex, three copies, weak rejects | One anchored host pattern in schema/helper/adapter; normalization + table tests |
| PF-027 | 🟡 | Edge cases | `03-01`/`03-02` | Preview cannot show `created` on a missing `codeops/` | `--dry-run --create` allowed and tested |
| PF-028 | 🟡 | Edge cases | tokenizer | Escaped `repo` keys are missed | Decode top-level keys before comparison; escaped-key test |
| PF-029 | 🟡 | Consistency | `03-01` | Consent commands lacked `--root` for the containment check | `--root` added everywhere |
| PF-030 | 🟡 | Edge cases | skill | Unknown visibility and CLI-fail branches missing or mislabeled | Warn/skip consent; reworded CLI row; error table updated |

## Resolution Ledger

All findings above were resolved in the revision pass. The decisions are recorded in
`00-ambiguity-register.md` rows 1–58 (the plan-local design) and in the RD-08 interpretations table
in `01-requirements.md` (repair semantics, true mixed-version behavior, Azure 4.1.0).

**Normal-mode authority.** The 2026-12-01 directive (“do everything that is needed for us to start
with the next RD”) delegated the recommended technical resolutions; the two additive read-only
RD-07 flags are recorded as delegated scope (AR #19/#20). The product scope remains RD-08 as written.
No finding was waived.

## Iteration 2 — Re-scan After Fixes

> **Status**: pending
