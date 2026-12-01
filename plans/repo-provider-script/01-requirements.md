# Requirements: Repo Provider Script

> **Document**: 01-requirements.md
> **Parent**: [Index](00-index.md)
> **Source**: [RD-07](../../requirements/RD-07-repo-provider-script.md) — the OWNING requirements doc

## Scope of this plan (delta view)

### In this plan

- RD-07 FR-1 — invocation: `python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_repo.py" <command>`, Python 3.8+ stdlib, `--root`.
- RD-07 FR-2/FR-3 — the neutral envelope, the closed error codes, and the exit codes 0/1/2/3/4.
- RD-07 FR-4/FR-5/FR-6/FR-7 — provider detection, the issue/push repositories, Azure skip, `detect`, and `doctor`.
- RD-07 FR-8/FR-9/FR-12/FR-13 — the issue commands, idempotent create, the fingerprint, and fingerprint lookup.
- RD-07 FR-14 — `author_association` trust information and the `external` flag.
- RD-07 FR-10/FR-15/FR-16 — pipelines, required checks, and content caps.
- RD-07 FR-11 — `label list`/`label create`.
- RD-07 FR-17/FR-18 — the `gh` minimum, timeouts, retries, and rate limits.
- RD-07 FR-19/FR-20 — scrubbing and credential stripping.
- RD-07 FR-21/FR-22/FR-23 — the API allowlist, the security advisory draft, and shell safety.

### Deferred / out of this plan

- RD-08 `setup-repo` and the `repo` schema extension — the dependent plan owns the writer and the
  strict schema. RD-07 reads a `repo` section when present and warns that it is an RD-08 extension.
- RD-09 issue capture, RD-10 the provider-neutral `issues` skill, and RD-11 CI watching — the
  dependent plans own their flows and extend the command surface they need.
- The dependent read extensions: default-branch containment, workflow existence, zero-run CI, and
  the `github-issues` overview filters (AR #34). They are recorded as dependent risks, not RD-07
  scope.
- The Azure adapter (4.1.0), Jira/GitLab/Bitbucket, a local issue store, a generic API passthrough,
  and live-network tests.
- The `repo` config schema and the `github-issues` skill rename — RD-08 and RD-10.

## Plan-local decisions

The full ledger, with auto-design provenance and the challenger's hardening, is in the
[Ambiguity Register](00-ambiguity-register.md). The decisions that shape the documents:

| Decision | Chosen | AR Ref |
| -------- | ------ | ------ |
| Scope | RD-07 only; dependent RDs and the read surface out | AR #1, #34 |
| Component docs | CLI/provider · issue operations · pipeline & safety | AR #2 |
| Tests | Fake `gh`/`git` on `PATH`, Node `node:test`, no live network | AR #3 |
| `repo` schema | RD-08 owns; RD-07 validates the committed schema and warns for `repo` | AR #4, #11 |
| `github-issues` | Unchanged; RD-10 makes it provider-neutral | AR #5 |
| Script shape | One `scripts/codeops_repo.py`; new file measured at phase end when RD-06 is installed | AR #6 |
| Verify/docs | `npm run verify`; README note and `gh` prerequisite; CHANGELOG at the 4.0.0 release | AR #7, #33 |
| Doctor output | JSON stdout with ordered `result.checks`; `--format table` returns a pre-rendered `result.table` | AR #8 |
| Activation | `enabled` gates the `--capture` path only; explicit commands run; diagnostics exit 0 | AR #9 |
| Provider/GHE | `provider`/`host`/`remote` override; host pinned; setup writer is RD-08 | AR #10 |
| Issue read | REST issues with `author_association`; page 100; pull-request filtering; display caps | AR #13, #14 |
| Create/dedupe | Fingerprint last body line; label read-back; body-marker fallback and the label-agnostic union on label drop | AR #21, PF-003 |
| Pipelines | Required checks from branch contexts; six-value mapping; watch timeout result | AR #18, #19, #20 |
| Safety | Redacted `scrub` text; credential stripping; log hard gate; closed allowlist | AR #15, #27, #30 |
| Advisory | Closed payload; POST only; 403/404 fallback to `SECURITY.md` | AR #23 |
| Test/release | Timeout/clock seam; Python 3.8 guard; manual live smoke at release | AR #28, #29 |
| Preflight diagnostics | `detect`/`doctor` exit 0 with a report; provider-requiring commands exit 3 (AC-2 narrowed) | PF-001 |
| Preflight payload rule | Issue/comment content payload-only; filters, search text, and label definitions are validated argv control inputs | PF-002 |
| Preflight RD-06 baseline | Record the RD-06 failing-test set; every gate failure must be in it; the exclusion expires when RD-06 lands | PF-009 |

The full preflight findings and dispositions are in
[00-preflight-report](00-preflight-report.md); the auto-design resolutions and the user rulings are
recorded there, not re-litigated here.

## Acceptance Criteria

RD-07 owns acceptance criteria 1–16. This plan is accepted when:

1. [x] RD-07 AC-1 … AC-16 pass through the script and its tests. AC-2 is interpreted per PF-001:
       `detect`/`doctor` exit 0 with a report for Azure/unknown hosts; provider-requiring commands
       exit 3. AC-4 is interpreted per PF-025: a usage error exits 2 with argparse's stderr and no
       JSON object; every non-usage command prints the one envelope object.
2. [x] The plan's Ambiguity Register is `✅ GATE PASSED`; every auto-design row has complete
       provenance; the challenger reconciled; no reserved decision is open. The preflight report
       records the PF-001/PF-002/PF-009 user rulings and the auto-design resolutions.
3. [x] `scripts/codeops_repo.spec.test.mjs` and `scripts/codeops_repo.impl.test.mjs` pass; the test map's
       `scripts.tooling` group selects them through `scripts/**/*.test.mjs`;
       `node bin/codeops-test.mjs check --strict` passes.
4. [x] `README.md` states that `scripts/codeops_repo.py` is the provider adapter and that `gh` is
       required for repository integration, not only for `github-issues`.
5. [x] The three `03` documents publish the per-command `result` shapes and payload schemas, the
       item types, and the doctor check names; `detect`, `doctor`, `issue find/list/get`,
       `pipeline status/watch/logs`, `scrub`, and `issue ref` have no undefined caller contract.
6. [x] The seam is a hidden `--test-clock` plus a clamped `CODEOPS_REPO_TEST_TIMEOUT`; it covers the
       per-call timeout, the backoff, and the watch poll/deadline. Production defaults are 60 s per
       call and 10 s/30 s retries; the spec suite guards Python 3.8 syntax and the 3.9+ API list.
7. [x] The manual live smoke on the private sandbox is recorded as a release checklist item, not a
       plan gate; the release notes record the verified `gh` version (2.103.0).
8. [x] The RD-06 failing-test set is recorded before each gate and every gate failure is in it; the
       exclusion expires when RD-06 lands. `npm run verify` passes once that suite is green.
