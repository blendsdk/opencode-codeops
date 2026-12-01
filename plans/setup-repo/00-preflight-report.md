# Preflight Report: setup-repo Plan

> **Status**: ✅ PREFLIGHT PASSED WITH NOTES — all critical/major resolved; 10 minor notes (PF4-1…10) handled
> **Artifact**: Implementation plan at `plans/setup-repo/` — 10 documents (the nine plan documents + this report)
> **Audited revision**: `265478b` (iteration 4); iterations 1–3 audited `9aa4078` … `4a45e77`
> **Codebase Grounded**: 30+ source, skill, and test files examined; every cited code claim checked
> **Independence**: uniform-effort — five blind cluster auditors, all same-model; the plan was authored in the same session (⚠️ same-session review, mitigated by independent cluster packets)
> **Scope**: strict — audit target is the plan folder; RD-08, RD-07, and the code are context
> **Last Updated**: 2026-12-01 23:10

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
`00-ambiguity-register.md` rows 1–59 (the plan-local design) and in the RD-08 interpretations table
in `01-requirements.md` (repair semantics, true mixed-version behavior, Azure 4.1.0).

**Normal-mode authority.** The 2026-12-01 directive (“do everything that is needed for us to start
with the next RD”) delegated the recommended technical resolutions; the two additive read-only
RD-07 flags are recorded as delegated scope (AR #19/#20). The product scope remains RD-08 as written.
No finding was waived.

## Iteration 2 — Re-scan After Fixes

> **Status**: ✅ All 24 findings resolved; iteration 3 (scoped to these fixes) pending

**Verification of PF-001 … PF-030:** 28 confirmed fixed at iteration 2; the iteration-3 re-scan found 7 PF2 fixes incomplete (PF2-2, PF2-5, PF2-6, PF2-10, PF2-11, PF2-12, PF2-17), all corrected in the iteration-3 pass.

| PF2 | Severity | Finding | Resolution |
|-----|----------|---------|------------|
| PF2-1 | 🟠 | Host/remote resolution ordered backwards; overrides not composed on reruns; GHE question on a configured repo; repair probe loses host/remote | Remote is chosen first, the host comes from it, `--host`/`--remote` are composed on every rerun (including `--ignore-repo-config`), the GHE question is skipped when the config has provider/host; ST-26 asserts the composed commands |
| PF2-2 | 🟠 | `repo.remote` persistence undefined; a no-op re-run can drop it | The git default is upstream-else-origin (ignoring `repo.remote`); persist when it differs or when a stored remote is kept (AR #59); re-run case added |
| PF2-3 | 🟠 | ST-21 expects `provider: null` for Azure; the adapter returns `azure` | Row split: GitLab null/warning, Azure `azure`/4.1.0 warning, both provider commands exit 3 |
| PF2-4 | 🟠 | “Keep the three negative cases negative” conflicts with the missing-remote fallback | The missing-remote case is reclassified as a behaviour/fallback case; the provider-mismatch and host-contradiction negatives stay; the 5+3 split is removed |
| PF2-5 | 🟠 | `{name, host, owner, name}` has two `name` keys | `{name, host, owner, repository}` everywhere (skill, integration, register, ST-20) |
| PF2-6 | 🟠 | The manual smoke has no procedure or pass criteria; the release checklist does not exist | A six-step private-repo smoke with pass criteria added to 07; 5.1.2 records the evidence; the release-checklist claim is removed |
| PF2-7 | 🟠 | Scaffold fresh-write bypasses `write-config`; no symlink rule; “change nothing” order impossible | Validate the existing config first; fresh write through `write-config --create`; symlink/containment refusal; ST-27 assertions |
| PF2-8 | 🟠 | `analyze-project` is only reworded, not routed through `write-config` | It builds the complete payload, previews with `--dry-run`, writes with `--create` when absent; ST-27 covers it |
| PF2-9 | 🟠 | No Azure stop in the skill; the label fallback could write an Azure config | Azure stops after detect/doctor; `unsupported-host` is excluded from the fallback; content + E2E assertions |
| PF2-10 | 🟡 | AR #2/02 omit `write-config` | Added to the row, note, and 02 |
| PF2-11 | 🟡 | `read`/`validate --config` have no consumer/ST case | `validate --config` dropped; `read` is used by the re-run/preview and covered by ST-2 |
| PF2-12 | 🟡 | Claimed host/whitespace/boundary tests absent; ST-10 wording ambiguous | ST-4 host/remote table, not-git/mode/key/boundary cases, ST-10 clarified |
| PF2-13 | 🟡 | “skip mutations” reads as skipping the config write; wrong row named | Reworded: config write happens, label creation skipped; `label-write` named |
| PF2-14 | 🟡 | `www` normalization has no owner | The adapter’s `detect`/`--host` owns it; AR #4 wording fixed; ST-20 case |
| PF2-15 | 🟡 | A schema host with `:port` cannot match `urlparse().hostname` | Port dropped from the host pattern; `h:8443` is rejected in ST-4 |
| PF2-16 | 🟡 | Containment error names the file-size registry | `config path is not contained` |
| PF2-17 | 🟡 | ST-29 claims to assert the release subject from the CHANGELOG | ST-29 asserts the CHANGELOG fact only; the subject is recorded at 5.1.4 |
| PF2-18 | 🟡 | Untracked `_preflight-notes.md` in the plan folder | Deleted |
| PF2-19 | 🟡 | Approved-complexity sentence misses #49/#52 | Named |
| PF2-20 | 🟡 | No test that `require_capture` does not gate `label create` | ST-19 covers `enabled:false` and no-`repo` creation |
| PF2-21 | 🟡 | Several 02 citations off by a few lines; `:217-226` mislabeled | Refreshed; `forkFixture()` named |
| PF2-22 | 🟡 | Dry-run returns before the containment checks | Read-only containment/symlink checks run before the preview; ST-9/ST-13 |
| PF2-23 | 🟡 | Toggle dry-run path undefined | `write-config --dry-run`; ST-32 |
| PF2-24 | 🟡 | Consent recommendation contradicts AR #45 | The skill recommends “no” |

## Iteration 3 — Scoped Re-scan

> **Status**: ✅ All 16 findings resolved; iteration 4 (fresh-session, scoped) pending

**Verification:** 17 of 24 PF2 fixes confirmed; 7 incomplete; 9 new findings (3 MAJOR, 6 MINOR).

| PF3 | Severity | Finding | Resolution |
|-----|----------|---------|------------|
| PF3-1 | 🟠 | `repository` (owner/name) was expanded into `host/owner/repository`, doubling the owner; the consent key contradicted AC-9 | `<host>/<repository>` with `repository = owner/name` everywhere; AR note shape fixed |
| PF3-2 | 🟠 | Scaffold writes before the config check; a symlinked `codeops/` could escape; a failed config write left a marker | Step 0 refuses symlinks/non-directories; order is features → config (`write-config --create`) → marker last; ST-27 |
| PF3-9 | 🟠 | A stored third remote was dropped on a no-op re-run | On a re-run the stored `repo.remote` is the chosen remote and is persisted unless changed; AR #59 note |
| PF3-3 | 🟡 | The Azure stop precedes `doctor`, unlike RD-08 FR-3 | Recorded as an RD interpretation (the doctor table is uninformative on Azure; AC-3 only needs the message); wording aligned |
| PF3-4 | 🟡 | “Reuse the stored host” can contradict the chosen remote | Skip the GHE question only when the stored host equals the chosen remote’s host; otherwise ask/confirm |
| PF3-5 | 🟡 | `analyze-project --without-discovery` was routed through `--create` | Scoped to `--with-discovery`; `--without-discovery` writes nothing when absent |
| PF3-6 | 🟡 | `--create` could not create an absent `codeops/` before the temp write | The checks allow an absent `codeops/` with `--create`; the directory is created after agreement, never in dry-run |
| PF3-7 | 🟡 | AR #52 still scoped `--ignore-repo-config` to `detect`/`doctor` | Row updated to `label list` only |
| PF3-8 | 🟡 | No dry-run symlink case | ST-13 gains the `--dry-run` variants |
| PF2-2 | 🟡 | AR #59 outside the table; header/ledger counts stale; no stored-remote case | Row moved into the table; header 59; AR-59 note; PF3-9 covers the case |
| PF2-5 | 🟡 | AR-19/20 note still showed two `name` keys | Shape fixed to `{name, host, repository}` |
| PF2-6 | 🟡 | AR #16 still claimed a release checklist | Replaced with the six-step smoke and its pass criteria |
| PF2-10 | 🟡 | 02’s helper row omitted `write-config` | Added |
| PF2-11 | 🟡 | AR-2 note/AR #49 still named `validate --config`; `read` unused in the skill/ST | Dropped `--config`; `read` is used by the re-run and ST-26 |
| PF2-12 | 🟡 | No not-a-git ST case | Added to ST-1 |
| PF2-17 | 🟡 | 4.2.4 / AC-9 still put the release subject in the CHANGELOG | Subject/owner moved to 5.1.4; ST-29 asserts only the CHANGELOG fact |

## Iteration 4 — Fresh-Session Scoped Re-scan

> **Status**: ✅ PASSED WITH NOTES — no critical/major; 10 minor notes handled

**Fix verification:** 20 of 22 iteration-3 items confirmed; 2 minor remnants (AR-2 `--config`, `read`
not in the re-run), fixed here. The iteration-3 MAJOR fixes (remotes/consent key, scaffold
containment/order, stored remote) are substantively in place.

| PF4 | Severity | Finding | Handling |
|-----|----------|---------|----------|
| PF4-1 | 🟡 | AR-2 still advertised `validate --config` | Removed; `validate --root` only |
| PF4-2 | 🟡 | The re-run did not invoke `read` | `codeops_config.py read --root .` added to the re-run |
| PF4-3 | 🟡 | Marker “last → roadmap” was self-contradictory | Order is features → config → roadmap → marker last |
| PF4-4 | 🟡 | ST-27 did not pin step 0 / marker order | ST-27 extended |
| PF4-5 | 🟡 | The `analyze-project --without-discovery` writer was unstated | Both flags use `write-config`; `--create` only for with-discovery |
| PF4-6 | 🟡 | A stored remote missing in a clone had no skill/error row | Step 2 qualifies “when it exists”; fallback + error row |
| PF4-7 | 🟡 | Report ledger said rows 1–58; AR timestamp stale | Ledger 1–59; timestamp refreshed |
| PF4-8 | 🟡 | ST-30/ST-32 placement overlapped spec/impl and content/toggle | ST-30 is content-only; ST-32 is the toggle spec; 3.3.1 is code-level |
| PF4-9 | 🟡 | Report audited revision was stale | `265478b` (range recorded) |
| PF4-10 | 🟡 | AR-57 still said `host/owner/name` | `{name, host, repository}` |

