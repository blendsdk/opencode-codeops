# Ambiguity Register: repository-local scratch and installer template roots

> **Status**: ✅ GATE PASSED — all 17 items resolved (AR-13–17 added during execution)
> **Implements**: gh:8, gh:5
> **CodeOps Artifact Schema**: 1
> **Last Updated**: 2026-12-07 15:26

## Planning boundaries

| Boundary | Authorised scope |
|---|---|
| Planning target | Issues #8 and #5, including default-on automatic effort for the seven existing supporting skills. |
| Context artifacts | Issue reports, source, tests, current requirements, shared contracts, standards, skills, installed SDK declarations, and official OpenCode V2 plugin documentation. |
| Modification set now | This plan directory and its roadmap link. The original boundary was plan-only with no commits; the subsequent preflight request authorised local audit commits, and the user's later “I approve” authorises the six bounded plan corrections and checklist consolidation. No implementation, release, push or tracker mutation. |
| Modification set at execution | The directly affected source, tests, shipped instructions and generated artifacts identified by the component specifications. Update only the current RD-03 default-effort clause; preserve historical decision records. |

## Decisions

| ID | Category | Decision | Authority | Status |
|---|---|---|---|---|
| AR-1 | Scope; naming | Use `<current-repository-or-worktree>/codeops/tmp/<runtime-id>/`, not the installed package or OS-temp root. | User selected “codeops/tmp (Recommended)”. | ✅ Resolved |
| AR-2 | Behavior; failure | No repository or unavailable/unsafe scratch: warn, disable scratch-dependent automatic effort, use no OS-temp fallback, and continue ordinary work where possible. | User selected “Warn, disable auto-effort (Recommended)”. | ✅ Resolved |
| AR-3 | Feature; behavior | Automatic effort is on by default for exactly the seven existing supporting skills, with an explicit opt-out. | User selected “On by default (Recommended)”. | ✅ Resolved |
| AR-4 | Technical; provenance | Prefer templates beside the actual running installer; use `CODEOPS_PLUGIN_ROOT` only as fallback and disclose the selected source. | User selected “Own package first (Recommended)”. | ✅ Resolved |
| AR-5 | Data protection | Scratch must be effectively Git-ignored without ignoring other CodeOps artifacts. | User explicitly requested Git exclusion and confirmed. | ✅ Resolved |
| AR-6 | Scope | Create a detailed plan only. | Original request, enhanced prompt and subsequent confirmation. | ✅ Resolved |
| AR-7 | Integration; ownership | Reuse an effective ignore rule, otherwise safely create `codeops/tmp/.gitignore` containing `*`. Preserve existing files; verify exclusion; disable scratch on conflict. Add `/codeops/tmp/` to this project's root `.gitignore` during implementation. | User selected “Scratch-local ignore (Recommended)”. | ✅ Resolved |
| AR-8 | Data; concurrency | Keep runtime-shared, last-writer effort state. `--no-auto-effort` contributes no automatic state or child markers and does not clear others' state. Explicit markers/routing remain valid. Disclose concurrent influence and the existing completion-clear limitation. Do not promise isolation. | User selected “Keep bounded scope (Recommended)” after independent challenge. | ✅ Resolved |
| AR-9 | Artifact scope | Save the standard plan in `plans/fix-repo-temp-and-template-roots/` and link it in the roadmap. | User selected “Repo CodeOps plan (Recommended)” after leaving Plan mode. | ✅ Resolved |
| AR-10 | Technical; behavior; verification | Required explicit repository inputs; Git worktree-root discovery; matching plugin/Python paths; `--no-auto-effort`; reject duplicate/conflicting switches; preserve sentinel handling, schema and provider mappings; honest request/application notices; inherit for a phase without a suggestion. Update contradictory current instructions and specific RD-03 wording, plus explicitly superseded path/default assertions. Full gate: `npm run verify`. | User approved the complete bounded design through “Repo CodeOps plan (Recommended)”. | ✅ Resolved |
| AR-11 | Security; retention | Conservative cleanup: per-task cleanup remains; never delete the shared runtime directory on unload; do not delete other runtimes whose inactivity is unproved. Document manual crash-leftover cleanup. No heartbeat or locking system. | User selected “Conservative cleanup (Recommended)”. | ✅ Resolved |
| AR-12 | Error behavior; provenance | Environment fallback only when the local `agent-templates` directory is absent. A present local source with required missing/unreadable/invalid templates fails before output writes. Validate only templates needed by the invocation; resolve a symlinked script to its actual package; never mix sources. | User selected “Only when absent (Recommended)”. | ✅ Resolved |
| AR-13 | Technical (runtime); API names | Pin the bounded repository-helper signatures in 03-01 before independent Phase 2 test authoring. Root discovery returns the canonical worktree root or undefined; required-context path/provision/validation helpers reject invalid inputs with errors. | AI — delegated by the user's runtime `--auto-design`; full provenance below. | ✅ Resolved |
| AR-14 | Scope (runtime); necessary test-gate correction | Add the new security specification to the existing `bin.runtime` group in `codeops/test-map/bin.json`; replace only the obsolete seven-day-sweep phrase in `scripts/issue-capture-content.spec.test.mjs` with owner-reviewed manual cleanup. No new group, harness, feature or skipped check. | User selected “Approve both (Recommended)” for these exact two paths. | ✅ Resolved |
| AR-15 | Technical (runtime); parity fixture | Generate all catalog copies in an owned fixture before byte comparisons; also compare checkout-local copies when present. Preserve every package/template/golden assertion. | AI — delegated testing strategy; independent correctness and specialist reviews agree on the clean-checkout defect. | ✅ Resolved |
| AR-16 | Technical (runtime); detectable replacement | Recheck descendant safety and directory device/inode after Git calls; pin Python command identity before allocation, replacement and cleanup. Keep missing-runtime errors distinct from absent state. | AI — delegated security/concurrency mechanism within the existing helpers; auditor supplied concrete bounded reproductions. | ✅ Resolved |
| AR-17 | Technical (runtime); skewed instruction resources | Pin required root/dir arguments and rejection behavior directly in all seven new option blocks; mismatched shared resources must not override them. No compatibility retry or shim. | AI — delegated instruction mechanism implementing the already-approved mismatch contract. | ✅ Resolved |

## Coverage Map

> **Coverage**: 4/4 clusters · 12/12 categories · 11 candidates before deduplication · 3 residual limits · Effort: high/xhigh→unavailable · Independence: uniform-effort (declared; applied diversity unverified)
> **Freshness**: Coverage as of 2026-12-07; session scope, current source, component design and final user decisions.

| Cluster | Area | Examined | Not examined / limit | Candidates | Notes / limit | Confidence |
|---|---|---|---|---|---|---|
| C1 | Product and scope | Feature, scope and presentation; consumer ignore ownership; truthful effort notices | Written-plan audit occurs after authoring | 3 | Resolved by AR-2, AR-7, AR-8, AR-10 | High |
| C2 | Behavior and edges | Root binding, unavailable storage, flags, integration boundaries | Real shared-server routing not exercised | 3 | AR-1, AR-2, AR-8, AR-10; proposal to clear others' state rejected | High |
| C3 | Technical and data | Required context, API inputs, Python trust boundary, schema and state lifecycle | New API and permission fixtures not executed | 3 | AR-1, AR-8, AR-10; authoritative repository context must not come solely from `--dir` | High |
| C4 | Risk and stakeholders | Symlinks, tracked/foreign files, cleanup ownership, consumer mutation | Attack fixtures and mixed-version package smoke not executed | 2 | AR-2, AR-7, AR-11; inline recheck after final decisions supersedes the earlier age-sweep assumption | High |

**Source note:** C1 CV-001/002/003 → AR-7/8/10; C2 CV-01/02/03 → AR-1/2/8/10; C3 CV-01/02/03 → AR-1/8/10; C4 CV-001/002 → AR-2/7/11. Source-validity decisions also incorporate the installer specialist's review.

## Resolution notes

### AR-17: explicit argument authority in new skill blocks (runtime)

- **Authority:** AI — delegated by `--auto-design`, policy 1, root
  `exec-plan-ses_daf63a950ffeVBhrnav665m7Ij`.
- **Eligibility / objective:** bounded instruction correction within the seven named blocks;
  enforce existing required arguments and advise-only rejection, not mixed-version support.
- **Decision / evidence:** actual old-plugin/new-skill option smoke followed the old package's
  shared command example and adapted to omit root; new-plugin/old-skill did the reverse.
  Direct incompatible helper calls correctly rejected with exit 2, but new skill prose lacked
  an explicit local argument rule. Add that rule and prohibit adaptation.
- **Rejected alternatives:** compatibility retries/shims violate the approved contract;
  changing old packages is not authorised; a new resource resolver or execution harness is
  unnecessary. The existing relative contract link remains.
- **Strongest counterargument:** instruction contracts cannot guarantee all model behavior.
  Keep that limitation honest and repeat the actual smoke rather than infer success from tests.
- **Confidence:** High for the bounded correction. **Hardening:** red content regression before
  edit; independent fix review and actual installed-package smoke required.
- **Reopen triggers:** a new-skill smoke still adapts arguments or falsely claims activation.

### AR-16: bounded replacement refusal (runtime)

- **Authority:** AI — delegated by `--auto-design`, policy 1, root
  `exec-plan-ses_daf63a950ffeVBhrnav665m7Ij`.
- **Eligibility / objective:** implement the approved detectable-replacement safety policy in
  existing helpers, without changing retention, shared-state ownership or public compatibility.
- **Decision / evidence:** concurrency review reproduced an outside trace-file creation during
  the last Git check, foreign regular-directory state replacement, and false clear success.
  Add final path/identity rechecks in Node and an internal Python directory-identity helper;
  retain the command identity through allocation, replace and temporary cleanup.
- **Rejected alternatives:** locks, descriptor-relative cross-platform infrastructure and an
  ownership service exceed this bounded requirement; accepting the failures violates it.
- **Strongest counterargument:** path checks cannot provide full same-user adversarial race
  immunity. No such privilege boundary is promised. These fixes reject the observed detectable
  interleavings before state overwrite or outside trace creation.
- **Confidence:** High for the bounded cases. **Hardening:** independent concurrency audit
  supplied the attacks; red regression probes reproduced them; single fix re-review required.
- **Reopen triggers:** any observed replacement remains accepted, foreign state changes, or
  cleanup targets a replacement directory.

### AR-15: self-contained parity fixture (runtime)

- **Authority:** AI — delegated by `--auto-design`, policy 1, root
  `exec-plan-ses_daf63a950ffeVBhrnav665m7Ij`.
- **Eligibility / objective:** testing strategy within the existing parity specification;
  no product behavior, assertion, modification-set or support-surface expansion.
- **Decision / evidence:** `scripts/hygiene-content.spec.test.mjs:333` requires ignored local
  catalog files absent from clean checkouts. Both independent reviewers reproduced ENOENT.
  Generate fixture copies with the existing canonical generator and compare all roles;
  compare existing local copies as an additional developer-state check.
- **Rejected alternatives:** committing ignored developer installation state changes ownership;
  skipping parity loses the oracle; changing CI to provision developer files adds an unnecessary
  prerequisite. No executable harness is needed.
- **Strongest counterargument:** fixture generation does not inspect absent local files.
  Absence is valid; the contract requires parity only for existing managed local copies.
- **Confidence:** High. **Hardening:** independent correctness and required specialist agree.
- **Reopen triggers:** generator output differs, existing local drift is missed, or clean-checkout
  parity still fails. Preserve all byte comparisons and test both checkout states.

### Independent challenge: shared effort

Two auditors disagreed about clearing shared state on opt-out. The independent challenger
recommended contribution-only opt-out: clearing others' state neither provides isolation nor
respects ownership. The user explicitly accepted the bounded contract and concurrent limitation.

Confidence: High on the source facts and the accepted scope.
Hardening: The review made concurrent influence and completion clearing explicit rather than
describing the current mechanism as session-isolated.
Challenger: converged on contribution-only opt-out; rejected clear-on-entry.

### Scope and support machinery

Reuse the existing helpers, CLI, plugin hooks and instruction-based skill options. No new
dependency, parser framework, session transport, lock/heartbeat service, location registry,
configurable temp-base setting, or schema is approved. Ordinary bounded path-validation helpers
and regression tests are direct implementation work, not a new subsystem.

### Compatibility and history

Current requirements and shipped instructions will describe the new behavior. Do not rewrite
completed plans or the historical requirements ambiguity register. The specific superseded
RD-03 clause receives a scoped correction during execution. Artifact schema 1 remains unchanged.
Product version changes remain the release tool's responsibility.

### Approved preflight corrections

After the six findings and the independent proportionality check were presented, the user
replied **“I approve”**. This authorises PF-001–006's target-local plan corrections and the
51-to-19 checklist consolidation, followed by a re-scan. Preserve the twelve decisions above.
The [preflight report](00-preflight-report.md) owns finding history and verification.

Keep the three phases and all original work. Use one implementation-and-green task per phase
with ordered non-completion-gated substeps; retain red-first specifications, reviews and
acceptance. ST-27a/27b separate phase-owned assertions without dropping an oracle.
The Git environment correction is a child-only `GIT_` filter in existing helpers, not an
environment framework. Other corrections are wording, direct propagation and existing-smoke
extensions. No new subsystem or implementation is authorised by this approval.

### Coverage limits

1. Actual OpenCode shared-server location routing must be demonstrated at acceptance.
2. Permission, symlink, tracked-content and partial-failure fixtures must run during implementation.
3. Installed-package behavior and plugin/skill mixed versions require an acceptance smoke.

These are explicit verification obligations, not permission to guess or enlarge the design.
If acceptance contradicts the bounded root-binding design, stop and return to the user.

### AR-13: repository-helper API names (runtime)

- **Authority:** AI — delegated by `--auto-design`.
- **Eligibility:** Internal interface naming and unavailable-result representation within the
  approved existing-helper design; no new product behavior, module or support surface.
- **Objective:** Give the independent specification author concrete public signatures without
  deriving expectations from implementation.
- **Decision:** Preserve existing directory-helper names with required `{ repositoryRoot }`
  context; add `resolveRepositoryRoot(directory)` and `validateSessionTmpDir(runtimeID, context)`
  in the same helper. Discovery returns a canonical string or `undefined`; invalid/unavailable
  path/provision/validation operations throw an error for the owning caller to handle.
- **Evidence:** 03-01 requires explicit Git-root discovery, existing helper names where practical
  and one shared existing-directory validator. Current declarations expose `codeopsTmpRoot`,
  `sessionTmpDir` and `ensureSessionTmpDir`; none currently exposes root discovery or validation.
- **Rejected alternatives:** A new context class or path module adds unauthorised machinery.
  Positional implicit base strings retain the superseded contract. Returning empty/fallback
  paths obscures failure; nullable outcomes for every helper add checks without preserving errors.
- **Strongest counterargument:** Throwing helpers require consistent fail-open handling in the
  plugin and state reader. That is already required by the coordinated Phase 2 migration and
  must be covered by integration tests.
- **Confidence:** High — names and error representation do not alter accepted root or failure policy.
- **Hardening:** Rechecked the existing declarations and approved root/binding specifications;
  simple reversible internal signatures do not require a separate challenger.
- **Policy version:** 1.
- **Root invocation ID:** `exec-plan-ses_daf63a950ffeVBhrnav665m7Ij`.
- **Reopen triggers:** A direct consumer cannot preserve fail-open behavior with these signatures,
  or a proposed implementation adds a new layer rather than extending the existing helper.

### AR-14: full-gate blockers outside the named modification set (runtime)

The first coordinated full gate ran 1,595 tests: 1,591 passed and four failed. Two failures
come from strict map ownership checks (`scripts/test-selection-docs.spec.test.mjs:66–99`):
the new security specification is orphaned. The plan expected this path merely to force full
selection, but the full gate requires every test to have an owner. One existing issue-capture
oracle still requires the explicitly superseded “seven-day temp sweep” at
`scripts/issue-capture-content.spec.test.mjs:724`. Its other privacy/cleanup expectations remain
valid. The fourth failure was the existing installer link checker treating a Markdown fragment
as part of a filename; the in-scope reference now uses a file link plus an explicit section name.

The only minimal compliant correction is one explicit test-path entry in the existing map
group and the one superseded expectation. Skipping map checks, weakening unrelated assertions,
reintroducing the age sweep or moving the security test out of its mandated tree are not viable.
This is a necessary correction, not an optional addition. Auto-design can recommend the
mechanism but cannot approve the two new modification paths. The user then selected
“Approve both (Recommended)”, explicitly authorising these two minimal edits and another full
gate. No broader test-map expansion, new group or weakened privacy expectation is authorised.
