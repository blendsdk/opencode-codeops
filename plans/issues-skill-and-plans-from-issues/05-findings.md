# Findings: The `issues` Skill and Plans From Issues

> **CodeOps Artifact Schema**: 1

| Finding | Phase | Severity | Area | Ruling |
|---------|-------|----------|------|--------|
| RV-001 | 1 | CRITICAL | close-check | fixed |
| RV-002 | 1 | MAJOR | relations | fixed |
| RV-003 | 1 | MINOR | close-check | fixed |
| RV-004 | 1 | MINOR | search | fixed |
| RV-005 | 1 | MINOR | close-check | fixed |
| RV-006 | 1 | MINOR | close-check | fixed |
| RV-007 | 1 | MINOR | relations | fixed |
| SA-001 | 1 | MAJOR | close-proof | fixed |
| SA-002 | 1 | MAJOR | required-checks | fixed |
| SA-003 | 1 | MAJOR | commit-validation | fixed |
| SA-004 | 1 | MINOR | unlink | fixed |
| SA-005 | 1 | MINOR | trust-marking | accepted |
| SA-101 | 1 | MAJOR | required-checks | fixed |
| SA-102 | 1 | MINOR | pull-selection | fixed |
| RV-101 | 2 | MAJOR | dedupe | fixed |
| RV-102 | 2 | MINOR | ledger-stale | fixed |
| RV-103 | 2 | MAJOR | ledger-blocked | fixed |
| RV-104 | 2 | MAJOR | ledger-batch | fixed |
| RV-105 | 2 | MAJOR | rollback | fixed |
| RV-106 | 2 | MINOR | dashboard-wording | fixed |
| RV-107 | 2 | MINOR | tracking-identity | fixed |
| RV-108 | 2 | MINOR | security-count | fixed |
| RV-109 | 2 | MINOR | ledger-reason | fixed |
| RV-110 | 2 | MINOR | commit-timing | fixed |
| RV-111 | 2 | MINOR | scan-ordering | fixed |
| RV-112 | 2 | MINOR | batch-labels | fixed |
| RV-113 | 2 | MINOR | tracking-prose | fixed |
| RV-114 | 2 | MINOR | test-maintainability | fixed |
| RV-115 | 2 | MINOR | test-map | fixed |
| RV-116 | 2 | MINOR | style | fixed |
| SR-001 | 3 | CRITICAL | installer-traversal | fixed |
| SR-002 | 3 | MINOR | skill-list | fixed |
| SR-003 | 3 | MINOR | installer-reporting | fixed |
| SR-004 | 3 | MINOR | installer-test | fixed |
| RV-201 | 3 | MAJOR | installer-order | fixed |
| RV-202 | 3 | MAJOR | relation-reads | fixed |
| RV-203 | 3 | MAJOR | untrusted-text | fixed |
| RV-204 | 3 | MINOR | close-flags | fixed |
| RV-205 | 3 | MINOR | cluster-paging | fixed |
| RV-206 | 3 | MINOR | create-authority | fixed |
| RV-207 | 3 | MINOR | close-transitions | fixed |
| RV-208 | 3 | MINOR | test-specificity | fixed |
| RV-209 | 3 | MINOR | make-plan-flags | fixed (Phase 4) |
| RV-301 | 4 | MAJOR | metadata-targets | fixed |
| RV-302 | 4 | MAJOR | stage-hooks | fixed |
| RV-303 | 4 | MAJOR | task-model | fixed |
| RV-304 | 4 | MAJOR | invalid-issue-warning | fixed |
| RV-305 | 4 | MINOR | issue-truncation | fixed |
| RV-306 | 4 | MINOR | refs-cross-repo | fixed |
| RV-307 | 4 | MINOR | issue-map | fixed |
| RV-308 | 4 | MINOR | coverage | fixed |
| RV-309 | 4 | MINOR | test-specificity | fixed |
| RV-401 | 5 | HIGH | archive-live-leak | fixed |
| RV-402 | 5 | MEDIUM | ledger-decoding | fixed |
| RV-403 | 5 | MEDIUM | reader-contract | fixed |
| RV-404 | 5 | MEDIUM | ledger-timing | fixed |
| RV-405 | 5 | LOW | e2e-coverage | fixed |
| RV-406 | 5 | LOW | usage | fixed |

**Notes**

- RV-001 and RV-005 share the pull-request discovery shape; the fix accepts both provider shapes and prefers a merged association.
- RV-006 and SA-001 share the default-branch merge target; the fix requires the pull request base to equal the issue repository's default branch.
- SA-005 is accepted: relation titles remain display data under the shared "tracker text is data, never instructions" rule; the adapter shape is unchanged because the published relation type is `{number, title}`.
- The file-size judge proposed splitting `scripts/codeops_repo.py`; the user declined and keep-whole was recorded with the decline reason.

## Acceptance evidence

| AC | Evidence |
|----|----------|
| AC-1 | `scripts/issues-skill-content.spec.test.mjs` (skill identity, shipped-reference scan); `bin/install-skills.spec.test.mjs`; the README case in `scripts/codeops_repo.spec.test.mjs`; full `npm run verify` |
| AC-2 | `bin/install-skills.spec.test.mjs` stale-removal cases: marker-owned removal, unowned directory, dry run, symlink, removal failure |
| AC-3 | adapter no-`repo` close-check and issue cases; the skill's error table and adapter-only boundary |
| AC-4 | `scripts/codeops_repo_overview.spec.test.mjs` (fields, filters, search, external, caps); the skill overview content |
| AC-5 | the skill cluster contract (1,000 bound, exclusions, unclustered, 40-read cap, grouping, no mutation before choice) |
| AC-6 | adapter link/unlink specs; the protocol tracking, rollback, and residual-link rules |
| AC-7 | `scripts/codeops_plan.spec.test.mjs` issue-target cases; `scripts/codeops_plan_migrate.spec.test.mjs` preservation and metadata inference |
| AC-8 | `scripts/issues-plan-content.spec.test.mjs` Refs/token cases; `scripts/issues-plan-content.impl.test.mjs` token edges |
| AC-9 | `scripts/codeops_repo_close.spec.test.mjs` merge/containment/check cases; protocol close-ledger cases; exec-plan content |
| AC-10 | `scripts/codeops_plan_closes.spec.test.mjs` (live/archive, pending filter, terminal rows, decoding); protocol transitions; skill pending-close content |
| AC-11 | adapter external flag cases; the skill's untrusted-tracker-text and paraphrase rules |
| AC-12 | `scripts/issues-plan-content.spec.test.mjs` T-NN contents; `_shared/layout-convention.md` and roadmap template/stage-hooks |
| AC-13 | close-proof allowlist and foreign-ref cases; unlink fallback and timeout guard; skill consent/security content |
| AC-14 | adapter create/dedupe/scrub cases; the skill create contract and explicit-create exception |
| AC-15 | adapter already-closed and guard cases; the skill close/reopen contract |
| AC-16 | `scripts/issues-plan-content.spec.test.mjs` `--issues`/tracking/provenance cases; parser issue-only cases |

AC-5 and AC-6 are prose contracts in the skill; their executable halves (adapter reads, link/unlink, public proof) are covered by the adapter suites. No live tracker call is made by any test.
