# Task T-11: Split the adapter specification suite (issue #7)

> **Type**: Task (lightweight) · **CodeOps Artifact Schema**: 1
> **Progress**: 6/6 tasks (100%)
> **Reasoning**: medium — mechanical, behavior-preserving split of one test oracle, guarded by a test-body preservation check
> **Phase baseline tree**: `d59299ea1f1fc82440bd2595492f7ad86e15a09b`
> **Scope mode**: strict · **Expected modification set**: `scripts/codeops_repo_fixtures.mjs` (new), `scripts/codeops_repo_issues.spec.test.mjs` (new), `scripts/codeops_repo_pipelines.spec.test.mjs` (new), `scripts/codeops_repo.spec.test.mjs`, `package.json`, `codeops/file-size-decisions.md`, `plans/split-adapter-spec/**`, `plans/00-roadmap.md`
> **Last Updated**: 2026-12-02 09:51

## Objective

Implement [issue #7](https://github.com/blendsdk/opencode-codeops/issues/7): split
`scripts/codeops_repo.spec.test.mjs` (3,173 lines) into one shared fixtures module and three
focused specification files. The split must not change a single test name, assertion, or expected
value — the specification oracle stays byte-identical inside its case bodies.

**Smallest viable design:** move the existing fake `gh`/`git` harness verbatim into
`scripts/codeops_repo_fixtures.mjs` and expose it with named exports. The fixtures module is not
named `*.test.mjs`, so `node --test` does not run it as a suite. Each remaining spec file imports
only the helpers its cases use and keeps its `describe` blocks verbatim. The existing
`scripts.tooling` map group owns `scripts/**/*.test.mjs`, so no test-map change is needed.

**Case placement:** envelope, detection, config, CLI presence, payload transport, doctor, rate
limits, scrubbing, and the README documentation check stay in `codeops_repo.spec.test.mjs`;
issue reads, fingerprints/create, mutations, capture composition, and labels/advisories move to
`codeops_repo_issues.spec.test.mjs`; pipelines, required checks, caps, and logs move to
`codeops_repo_pipelines.spec.test.mjs`. The documentation case belongs with the adapter-level
cases, not the pipeline cases, so it stays in the core file (auto-design decision; issue #7's
line estimate did not place it).

**Safety:** the oracle-preservation task compares every `describe` block's text, brace-matched,
between the pre-split file and the three new files, and fails on any difference. The split adds no
tests, removes no tests, and changes no production file.

**Complexity gate:** not triggered. The split extracts an existing private test harness into one
shared module inside the same suite — no new dependency, framework, service, or production
support surface. The user authorized the split by requesting issue #7.

## Tasks

- [x] T-11.1 Create `scripts/codeops_repo_fixtures.mjs` from the current harness block (lines ✅ (completed: 2026-12-02 09:51; harness moved verbatim; 0 non-export differences)
      35–650): keep the JSDoc and code verbatim, export only the constants and helpers the three
      suites use, and leave the cleanup registry private.
- [x] T-11.2 Create `scripts/codeops_repo_issues.spec.test.mjs` and ✅ (completed: 2026-12-02 09:51; issue + pipeline suites pass)
      `scripts/codeops_repo_pipelines.spec.test.mjs` with an import head and the moved `describe`
      blocks copied verbatim (issues: read/trust, fingerprints/create, mutations, capture
      composition, labels/advisories; pipelines: pipelines/checks/caps/logs).
- [x] T-11.3 Reduce `scripts/codeops_repo.spec.test.mjs` to the adapter-level cases and the ✅ (completed: 2026-12-02 09:51; core suite passes; 991 lines)
      documentation case, importing the harness from the fixtures module; remove the now-unused
      local harness and imports.
- [x] T-11.4 Provenance check: brace-match every `describe` block in the pre-split file at ✅ (completed: 2026-12-02 09:35; 15/15 describe blocks byte-identical; 108/108 tests; task gate scripts.tooling PASS)
      `f726397` and in the three new files; assert identical block text and identical test-name
      sets. Then run the three suites with `node --test scripts/codeops_repo*.test.mjs` and confirm
      108 passing tests.
- [x] T-11.5 Measure the four files, delete the stale `codeops_repo.spec.test.mjs` row, and record ✅ (completed: 2026-12-02 09:51; review findings RV-001/003/004 fixed; RV-002 deferred as pre-existing; 1495/1495; map ok)
      `keep-whole` for each new spec file the judge keeps whole (a judge-returned split is
      reported as a follow-up, not executed). Run `npm run verify` and
      `node bin/codeops-test.mjs check --strict`.
- [x] T-11.6 Commit and push per `--auto-commit`, close issue #7 with a result comment, and mark ✅ (completed: 2026-12-02 09:51; commit 63e6412 pushed; issue #7 closed)
      T-11 Done on the roadmap.

**Task verify**: `node bin/codeops-test.mjs run --gate task --baseline HEAD --include scripts/codeops_repo.spec.test.mjs --include scripts/codeops_repo_issues.spec.test.mjs --include scripts/codeops_repo_pipelines.spec.test.mjs`

**Verify**: `npm run verify`
