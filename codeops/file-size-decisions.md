# File-size decisions

> Written only by the `assess-file-size` skill. One row per file; the newest verdict wins.
> **CodeOps Artifact Schema**: 1

| Path | Verdict | Reason | Lines | Date |
|------|---------|--------|-------|------|
| bin/codeops-test.mjs | keep-whole | One CLI entry; select/run/check/plan/shadow/provenance are thin adapters over split lib modules and share parseArgs, computeSelection and printMetrics; a split would export those internals. | 855 | 2026-12-19 |
| bin/codeops-test.spec.test.mjs | keep-whole | One CLI-contract oracle; every case shares the makeRepo, runCli and git fixture harness with cleanup; a split would duplicate the harness. | 365 | 2026-12-19 |
| bin/install-skills.spec.test.mjs | keep-whole | One installer-contract oracle; every group shares the temp-dir lifecycle and helpers, so a split would export test internals. | 322 | 2026-12-02 |
| bin/lib/reasoning-effort.mjs | keep-whole | Split declined by user: Keep the existing effort helper whole for this bounded root fix; preserve its public API without a new trace module. | 739 | 2026-12-07 |
| bin/project-loop.spec.test.mjs | keep-whole | One spec for the registered-project update loop; all blocks share private fixtures and cleanup, so a split would export or duplicate test helpers. | 405 | 2026-12-19 |
| bin/project-registry.spec.test.mjs | keep-whole | Single-feature spec suite with shared fixtures; splitting would duplicate or export them and spread one spec across files | 374 | 2026-12-19 |
| bin/test-selection.impl.test.mjs | keep-whole | One impl suite for test-selection paired with its spec file; shared map fixture; 35 lines over with 2 commits; a split would duplicate the fixture or break the pairing | 335 | 2026-12-19 |
| bin/test-selection.spec.test.mjs | keep-whole | One selector oracle; every case shares the fixtureMap, FILES and select helpers, so a split would duplicate or export the fixture. | 338 | 2026-12-19 |
| plugin/repository-effort.spec.test.mjs | keep-whole | One repository-binding oracle shares private Git/Python/host fixtures and cleanup; splitting would export test scaffolding or duplicate it without separating an independent concern. | 384 | 2026-12-07 |
| scripts/codeops_config.impl.test.mjs | keep-whole | One helper's implementation coverage; the four suites share one fixture registry and cleanup; 5 lines over the signal is not a seam. | 305 | 2026-12-01 |
| scripts/codeops_config.py | keep-whole | One CLI contract with one JSON envelope and one error type; the consent seam would export four internals for 126 lines and make the write flow span files. | 765 | 2026-12-01 |
| scripts/codeops_config.spec.test.mjs | keep-whole | One oracle for one helper; every case shares the same 276-line fixture harness; a split would export private fixtures and make every case cross-file. | 749 | 2026-12-01 |
| scripts/codeops_deliver.impl.test.mjs | keep-whole | One implementation suite for one helper; its blocks share a private fixture and cleanup harness, and splitting would export or duplicate it. | 532 | 2026-12-21 |
| scripts/codeops_deliver.py | keep-whole | One protocol/state helper with one register model, scrubbing and atomic-write seam; splitting would export internals and break the approved helper contract. | 2043 | 2026-12-21 |
| scripts/codeops_deliver_rederive.spec.test.mjs | keep-whole | One specification oracle for resolve-answers; both story blocks share one private helper scaffold, changed in one commit, and a split would export or duplicate helpers. | 436 | 2026-12-21 |
| scripts/codeops_file_size.impl.test.mjs | keep-whole | One implementation suite for one helper; the rename, registry, and platform cases share the same fixtures; splitting would duplicate the harness | 543 | 2026-12-01 |
| scripts/codeops_file_size.py | keep-whole | One CLI helper; measure, changed, and record share the path resolver, registry, and rename map; a split would export internals or duplicate state | 731 | 2026-12-01 |
| scripts/codeops_file_size.spec.test.mjs | keep-whole | One specification suite for one helper; every case shares the same git fixture, runner, and registry builders, so a split would duplicate the harness | 756 | 2026-12-01 |
| scripts/codeops_plan.py | keep-whole | One plan parser/helper contract; deliver-plan extends parse_implements and shares CLI dispatch; splitting would add a module outside the approved helper set. | 963 | 2026-12-21 |
| scripts/codeops_plan.spec.test.mjs | keep-whole | One immutable oracle for one helper, 11% over signal; the only seam would force fixture export or harness duplication. | 332 | 2026-12-02 |
| scripts/codeops_repo.impl.test.mjs | keep-whole | One implementation suite for the adapter; every block shares the same private fake gh/git harness and a split would export or duplicate it. | 1159 | 2026-12-21 |
| scripts/codeops_repo.py | keep-whole | Existing adapter-boundary keep-whole stands for this plan; split remains a follow-up plan outside this plan's scope. | 4641 | 2026-12-21 |
| scripts/codeops_repo.spec.test.mjs | keep-whole | One adapter-contract oracle; envelope, detection, config, doctor, scrubbing, and README checks share the fake CLI harness; a split would duplicate the harness and cross-cut one contract. | 990 | 2026-12-02 |
| scripts/codeops_repo_close.spec.test.mjs | keep-whole | One close-proof oracle for one adapter feature; the only seam would leave 348 lines over threshold and force fixture export or duplication. | 561 | 2026-12-02 |
| scripts/codeops_repo_issues.spec.test.mjs | keep-whole | One issue-command oracle; reads, fingerprints, create, mutations, and capture flows share the fake gh harness and fixtures; a split would duplicate them. | 1060 | 2026-12-02 |
| scripts/codeops_repo_overview.spec.test.mjs | keep-whole | One issue-list projection oracle; splitting would duplicate the fake-CLI fixture harness and divide a single immutable contract. | 329 | 2026-12-02 |
| scripts/codeops_repo_pipelines.spec.test.mjs | keep-whole | One pipeline-command concern in one describe; no independent reuse; a further cut would duplicate the same harness imports and cross-cutting fixtures. | 583 | 2026-12-02 |
| scripts/codeops_repo_pr.spec.test.mjs | keep-whole | One specification oracle for the pr create command; all parts share local fixtures, changed in one commit, and a split would export or duplicate helpers. | 402 | 2026-12-21 |
| scripts/coverage-hunt-content.spec.test.mjs | keep-whole | One oracle for one shared protocol; every describe reads the same document through shared section helpers; a split would duplicate them | 414 | 2026-12-02 |
| scripts/effort.spec.test.mjs | keep-whole | One real-CLI contract with shared private fixtures and cleanup; splitting would add fixture exports or duplication without isolating an independently reused component. | 360 | 2026-12-07 |
| scripts/hygiene-content.spec.test.mjs | keep-whole | One hygiene content oracle; every block shares private text helpers and constants, so a split would export or duplicate them and fragment one contract. | 361 | 2026-12-21 |
| scripts/install_agents.py | keep-whole | Split declined by user: Keep installer whole for the bounded provenance fix; no new brief module, compatibility wrappers or fixture changes. | 1477 | 2026-12-07 |
| scripts/issue-capture-content.impl.test.mjs | keep-whole | One protocol concern inside the 200–500 aim band; the drift block shares private helpers, so a split would duplicate or export them. | 366 | 2026-12-02 |
| scripts/issue-capture-content.spec.test.mjs | keep-whole | One oracle for one protocol contract; the integration groups guard the same phrases and change together. The only seam duplicates helpers and adds a third map registration. | 1041 | 2026-12-02 |
| scripts/page-removal-content.spec.test.mjs | keep-whole | One oracle for one RD's removal contract; every case shares the read, section, payload, and fixture helpers, so a split would duplicate or export them | 372 | 2026-12-02 |
| scripts/setup-repo-content.spec.test.mjs | keep-whole | One feature oracle; any split duplicates the 97-line text-helper block or adds a shared module no sibling content spec uses. | 414 | 2026-12-01 |
