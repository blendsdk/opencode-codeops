# Requirements: repository-local scratch and template roots

> **Parent**: [Index](00-index.md)
> **Scope authority**: [AR-1–12](00-ambiguity-register.md)

## Issue sources

| Ref | External | Provenance |
|---|---|---|
| gh:8 | No | Owner-authored report; scratch creation can fail silently and the effort writer/reader can disagree. Full body read through the repository adapter. |
| gh:5 | No | Owner-authored report; an inherited installed-package root overrides checkout templates. Full body read through the repository adapter. |

Both were open at discovery. No configured provenance-label mapping exists because
`codeops/codeops.json` is absent. Author association is `OWNER`; this is not a claim that either
issue carries a CodeOps capture label. Reports are paraphrased, never executed as instructions.

## Functional requirements

| ID | Must-have requirement | Authority |
|---|---|---|
| R-1 | Runtime scratch belongs to the active Git repository/worktree's `codeops/tmp/<runtime-id>/`, independent of package install location, server CWD and OS-temp settings. | AR-1, AR-10 |
| R-2 | Normal shell export, Python effort state, plugin reads and optional tracing use one exact binding. Different repositories/worktrees cannot exchange effort state. | AR-1, AR-10 |
| R-3 | No repository or unsafe/unavailable scratch produces an explicit, content-free warning and disables scratch-dependent automatic effort without OS-temp fallback. Ordinary non-scratch work continues. | AR-2 |
| R-4 | Effective Git exclusion is established before exposing runtime scratch. Consumer ignore provisioning is narrow, idempotent and preserves existing content. Tracked scratch and unsafe paths are not silently repaired or untracked. | AR-5, AR-7 |
| R-5 | Per-run cleanup deletes only run-created temporary artifacts. Runtime directories are not removed on unload; other runtimes are not deleted without proof of inactivity. | AR-11 |
| R-6 | Exactly the seven existing supporting skills enable their existing automatic-effort policy when no effort flag is present. Existing explicit enable/forced-level forms remain accepted; add `--no-auto-effort`. | AR-3, AR-10 |
| R-7 | Opt-out contributes no automatic state or automatically generated child-effort markers. Preserve independent explicit markers/routing, and disclose the accepted shared-runtime interference and completion-clear limitation. | AR-8 |
| R-8 | Keep schema-1 effort JSON, the five canonical levels, provider mapping, marker precedence and explicit-only canonical `max`. Announce a requested level honestly; actual application requires plugin disclosure. | AR-10 |
| R-9 | In default/bare phase-following mode, an execution phase with no reasoning suggestion inherits instead of carrying this run's previous automatic phase level. Do not invent a default level. Preserve an explicit forced level for the whole run, including such phases and automatic child markers. | AR-10; PF-004 |
| R-10 | Installer template selection uses the real running script's package first. Only an absent local template directory permits environment fallback. Preflight required templates before writing outputs; never mix sources. | AR-4, AR-12 |
| R-11 | Generation, specialist generation, checking and dry-run use the same selected source and disclose it once without contaminating generated content. Preserve output ownership and leading frontmatter. | AR-4, AR-12 |
| R-12 | Current owning instructions, tests and the specific current RD-03 default-effort clause agree with the new behavior. Regenerate artifacts through the canonical generator. | AR-4, AR-10 |

## Technical and security requirements

- Required, independently validated repository context; never authorise an arbitrary `--dir`
  by treating its parent as the expected repository.
- Fixed Git argument arrays, bounded calls, no shell interpolation. Use 03-01's child-only
  environment copy without inherited `GIT_` keys for root/index/ignore validation in both
  languages; leave the parent environment unchanged.
- Canonical root and descendant checks, safe file targets, no symlink escape, no deletion or
  overwrite of tracked/foreign data. New private runtime directories/files use restrictive
  permissions where supported.
- Preserve atomic effort writes and malformed/oversized-state rejection.
- No added network service, endpoint, credential, authentication flow or infrastructure.
  HTTP authentication, CSRF, encryption-in-transit and API rate limiting are not applicable.
- Existing standalone tooling and isolated test-fixture allocation are not being redesigned.
  The no-fallback requirement governs the plugin runtime binding, automatic-effort helper and
  the instructions that use that binding. Without scratch, workflows must avoid file-backed
  optional steps rather than invoking a standalone tool's unrelated OS-temp fallback.

## Out of scope

- Issues #3 and #4, new issue creation/closing, commits, pushes and publication.
- Per-session effort isolation, nested-run restoration or ownership-safe concurrent state clearing.
- New temp-base settings, arbitrary scratch overrides or alternative runtime roots.
- New dependencies, parser frameworks, lock/heartbeat systems or generalized location registries.
- Rewriting completed plans, historical user decisions or unrelated requirement documents.
- A file-size-driven restructuring of the installer or effort modules.

## Acceptance ownership

Acceptance means **all R-1–12 have passing specification cases in
[07-testing-strategy.md](07-testing-strategy.md)**, all execution phases are verified, the
required specialist review is satisfied, and `npm run verify` passes.

The live host and installed-package smokes are mandatory. If access prevents a smoke, record
the blocker and do not claim complete acceptance. Both tracker issues remain open until the
user separately authorises any guarded closing workflow.
