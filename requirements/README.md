# opencode-codeops — Requirements Documents

> Three feature sets share this flat requirements directory and its register: **Independent
> Planning Coverage** (RD-01 … RD-05, below), **CodeOps 4.0.0 — file-size judge and GitHub repo
> integration and Discovery removal** (RD-06 … RD-12, [further down](#codeops-400--file-size-judge-and-github-repo-integration)),
> and **deliver** (RD-13, [at the end](#deliver--take-a-tracker-issue-through-codeops)).

## Independent Planning Coverage

> **Project**: opencode-codeops — CodeOps plugin for OpenCode
> **Status**: Review
> **Gate**: ✅ Passed — all 26 ambiguity-register items resolved
> **Created**: 2026-11-23
> **Architecture**: OpenCode 2 TypeScript plugin; Markdown skills and shared conventions; Python and Node tooling; `codeops/codeops.json` routing policy
> **CodeOps Artifact Schema**: 1

---

## Overview

CodeOps can pass its Zero-Ambiguity Gate and preflight yet still miss requirements that nobody
imagined. Preflight audits what an artifact says; it cannot reliably find what the artifact never
says. The Independent Planning Coverage feature adds an independent **coverage hunt** before the
requirements and plan gates. Read-only agents inspect separate clusters of the twelve CodeOps
ambiguity categories, return evidence-backed candidates and a coverage map, and the lead
consolidates the material candidates into one user round.

**Effort allocation** is the portable lever. All CodeOps subagents normally inherit the parent
model, and switching models is a deployment constraint. The feature makes independence explicit
across three axes — fresh context, a distinct lens, and a minimum-sufficient effort level — and adds
a fourth optional axis, a different model prior, only when one is genuinely available. CodeOps keeps
a canonical five-level vocabulary and normalizes OpenAI, Anthropic, and DeepSeek naming at the
runtime boundary.

The capability is deliberately read-only and additive. It does not add parallel code writing,
worktrees, a merge queue, an orchestration runtime, a new catalog role, a new artifact, or a new
schema stamp. Existing plans, requirements sets, and configuration remain valid.

## Minimum-Sufficient Baseline

**Original goal:** Catch missing requirements and ambiguities before the Zero-Ambiguity Gate and
the plan gate, using independent judgment so coverage does not depend on the author's blind spots.

**Smallest viable design:** Four read-only auditors, each covering three of the twelve ambiguity
categories, return evidence-backed candidates and a coverage map. The lead filters, asks one
consolidated round, and persists the map in the existing gate artifact. Effort is allocated per
cluster on the current model; a different model is used only when one is available and approved.

**Excluded support machinery:** parallel code writing, git worktrees, a merge queue, an
orchestration runtime, a new `coverage-auditor` catalog role, a new UI, a new artifact file, and a
new artifact-schema version.

**Approved complexity:** None. Every accepted option chose the smallest viable mechanism; no
Complexity Escalation Gate was triggered.

## Domain Glossary

| Term | Definition |
|------|-----------|
| **Coverage Hunt** | A pre-gate, read-only review that asks what the requirements or plan does **not** say, using independent agents and an explicit coverage map. |
| **Coverage Map** | A persisted table of clusters, areas examined, areas not examined, candidate counts, notes, and confidence, with a freshness line and a CV/DQ source note. It makes residual risk visible at the gate. |
| **Verified Provider Table** | A small, evidence-backed mapping keyed by provider and model family; runtime variants always take precedence. |
| **Max Guard** | A resolver rule that prevents a non-`max` request from selecting the provider’s `max` variant, except a verified DeepSeek `xhigh→max` alias. |
| **Freshness Line** | The map line that records the coverage date and the artifacts examined; add/upgrade-plan mark an existing map stale when the artifact changes. |
| **Coverage Cluster** | A default group of three CodeOps ambiguity categories, or a single category in thorough mode; a cluster receives one to three assigned categories. |
| **Coverage Candidate** | A reported gap, ambiguity, or unverified assumption, numbered `CV-NNN` locally. Only material candidates reach the user. |
| **Materiality Filter** | The lead's rule for deciding whether a candidate changes behavior, scope, data, security, architecture, acceptance, or an integration. Non-material candidates do not reach the user. |
| **Coverage Auditor** | A `preflight-auditor` subagent running in coverage-hunt mode. Read-only, evidence-bound, and forbidden to contact the user or decide. |
| **Consolidated Round** | The single user interaction that presents all material candidates after deduplication and filtering. |
| **Judgment Agent** | An agent that decides what counts as a gap or a finding, as opposed to a recon agent that only returns facts. |
| **Author Model** | The model of the parent session that authored the requirements or plan. |
| **Effort Allocation** | Choosing the minimum-sufficient reasoning level for a task on the current model. |
| **Canonical Effort Level** | One of `low`, `medium`, `high`, `xhigh`, `max`; the stable CodeOps vocabulary. |
| **Provider Mapping** | Translating a canonical level to a provider’s actual variant name; for example, DeepSeek `xhigh → max`. |
| **Capability Line** | The content-free system line that reports the model, variants, context limit, requested level, applied variant, and mapping source. |
| **No-variant Compensation** | Keeping the request unchanged when no effort variant applies, then using smaller packets, decomposition, and extra review. |
| **Model Diversity** | An optional fourth independence axis: using a different model for a judgment agent when one is available and approved. |
| **Independence Status** | `mixed-model`, `mixed-effort`, or `uniform-effort`; the strongest axis the run actually achieved. |
| **Residual Limit** | An area the hunt could not examine, or examined only partially. It is recorded in the coverage map, never hidden. |
| **Inline Fallback** | Running a coverage cluster in the lead session when a subagent is unavailable. The fallback is recorded, and no category is skipped. |
| **Provider Policy** | The project's rule for which model providers may receive repository content. Using the current model is the default; a same-provider different-model review is optional; cross-provider review requires explicit approval. |

## Document Index

| # | Document | Description | Depends On |
|---|----------|-------------|------------|
| **AR** | [Ambiguity Register](00-ambiguity-register.md) | Zero-Ambiguity Gate decisions (audit trail) | — |
| **RD-01** | [Coverage Hunt Protocol](RD-01-coverage-hunt-protocol.md) | Canonical cluster partition (default 4×3, thorough 12×1), dispatch packet, result contract, materiality filter, coverage map, budgets, fallback | RD-03 |
| **RD-02** | [Coverage Auditor Mode](RD-02-coverage-auditor-mode.md) | `preflight-auditor` coverage mode, `CV-NNN` output, evidence and refutation rules, enforced read-only boundary, prompt-injection and path constraints | RD-01 |
| **RD-03** | [Independence and Effort Allocation](RD-03-independence-and-effort.md) | Five-level effort scale, `xhigh` ceiling, max guard, small verified provider table, disclosure, optional model diversity | — |
| **RD-04** | [Requirements-Stage Integration](RD-04-requirements-stage.md) | `make-requirements` pre-gate run, diagnostic health check, coverage map in the register, Discovery/explore flags, freshness, compatibility | RD-01, RD-02, RD-03 |
| **RD-05** | [Plan-Stage Integration](RD-05-plan-stage.md) | `make-plan` recon plus pre-gate run, pre-gate map in the register, post-gate copy to `00-index.md`, flags, freshness, compatibility | RD-01, RD-02, RD-03 |

## Dependency Graph

```
RD-03 (Independence and Effort Allocation)
  ├── RD-01 (Coverage Hunt Protocol)
  │     └── RD-02 (Coverage Auditor Mode)
  │           ├── RD-04 (Requirements-Stage Integration)
  │           └── RD-05 (Plan-Stage Integration)
```

RD-03 supplies the five-level vocabulary and `max` guard that RD-01’s C4 dispatch requires, so it
comes first. RD-01 supplies the protocol and packet contract that RD-02 needs. RD-04 and RD-05
require all three.

## Suggested Implementation Order

| Phase | Documents | Description |
|-------|-----------|-------------|
| **A: MVP** | RD-03 → RD-01 → RD-02 → RD-04 | Effort vocabulary, protocol, auditor mode, and the requirements-stage hunt. This delivers the highest-value path: requirements are where missing behavior is cheapest to catch. |
| **B: Complete** | RD-05 | Plan-stage hunt against the RD and the real code, with the pre-gate map in the register and the post-gate copy in `00-index.md`. |

## Key Architecture Decisions

| Decision | Choice | Rationale | AR Ref |
|----------|--------|-----------|--------|
| Where the hunt runs | Requirements and plan pre-gates | Both artifacts authorize downstream work; absence is cheapest to catch before either crystallizes | AR-2 |
| Auditor reuse | Existing `preflight-auditor` with a coverage mode | It is already read-only, evidence-bound, cluster-scoped, and forbidden to contact the user; a new catalog role adds cost without a new capability | AR-9 |
| Artifact placement | Requirements map in the register; plan map in the register pre-gate, copied to `00-index.md` after Phase 1C | Keeps the single-authority model and respects the gate’s blocked-artifact rule | AR-10, AR-26 |
| Independence | Context + lens + effort; model optional | Effort is portable on the current model; model switching is a deployment constraint | AR-19 |
| Effort ceiling | `xhigh` by default; `max` explicit-only | Matches actual usage and controls token cost | AR-24 |
| Provider mapping | Canonical vocabulary; normalize at the boundary | OpenAI/Anthropic use canonical names; DeepSeek needs `medium→high`, `xhigh→max` | AR-23, AR-25 |
| Model diversity | Optional, preferred when available | No model switch requirement; effort is the baseline | AR-19, AR-5 |
| Provider boundary | Same provider by default; cross-provider only with explicit approval | Using the current model avoids cross-provider exposure | AR-6 |
| State ownership | Lead only | Parallel agents must not race on the plan, register, roadmap, or commits | AR-4, AR-8 |
| Failure behavior | Inline fallback, never skip a category | Coverage must remain complete enough to report limits, even when subagents are unavailable | AR-26 |
| Activation | On for full requirements sets and feature plans; off for mini-plans and trivial tasks | Full features justify the token cost; small work does not | AR-1 |
| Requirement decomposition | Five RDs | Keeps the protocol, auditor contract, independence policy, and each workflow integration separately reviewable | AR-16 |
| Canonical scale | Five levels, `xhigh` ceiling | Keeps the public vocabulary stable while matching real provider usage | AR-24 |
| Provider normalization | Small verified table keyed by provider and model; runtime variants win | Handles OpenAI/Anthropic/DeepSeek without an unapproved inference pipeline | AR-23, AR-25 |
| Max guard | Canonical `max` only on an explicit `max` request, except the verified DeepSeek `xhigh→max` alias | Prevents partial sets from over-powering ordinary work | AR-24, AR-25 |
| Specialist default | New generated agents use `xhigh`; existing `max` files are a legacy exception | Makes the no-default-`max` claim true for new work | AR-24 |
| Health check | Diagnostic; reopens the gate only when the user asks to act | Avoids silently changing a passed register | AR-3 |
| Freshness | Every map has a date/artifacts line; add/upgrade-plan mark it stale | Prevents an old map from claiming coverage it never had | AR-13 |
| Add mode and upgrade-plan | Unchanged in v1 | Both are scoped changes to existing artifacts, not full creation runs; their existing gates still apply | AR-17, AR-18 |

## Success Metrics

Recorded only when `metrics.enabled` is `true`, and always content-free.

| Metric | Source | Target |
|--------|--------|--------|
| Candidate acceptance rate | `coverage_hunt.accepted` | Tracked, not forced |
| Coverage limits | `coverage_hunt.completed` | Decreasing over time |
| Default `max` on OpenAI/Anthropic | `coverage_hunt.effort` (explicit flag) | 0 |
| Effort mapping fallbacks | `coverage_hunt.effort` | Decreasing over time |
| Post-gate ambiguity rounds | Manual baseline; not event-recorded in v1 | Same or fewer than today |
| Preflight completeness findings | Manual baseline; not event-recorded in v1 | Fewer than today |
| Token cost per feature | Manual/provider report; not event-recorded in v1 | Tracked; opt-out available |

No prompts, user decisions, file paths, or artifact content enter the metrics store.

## Non-Goals

- Parallel code writing, worktrees, a merge queue, or an orchestration runtime.
- A new `coverage-auditor` catalog role.
- A new coverage-specific UI or Discovery page.
- A new coverage artifact file or artifact-schema version.
- Automatic approval of findings, complexity escalations, or gate decisions.
- Replacing preflight or the Zero-Ambiguity Gate.
- A guarantee that the requirements are complete.
- Requiring a model switch for independent judgment.
- Putting provider-native effort names into the public CodeOps vocabulary.
- A generic alias/settings/ordinal inference pipeline; it is deferred until a real provider/model
  mismatch is demonstrated.

## Specialist Check

**None** — the capability is generic across CodeOps projects. `preflight-auditor` already provides
read-only, evidence-bound, cluster-scoped judgment, and effort allocation plus optional model
diversity are policy rather than standing domain knowledge. No project-specific framework,
invariant, or recurring finding area justifies a new specialist.

The existing `agent-pipeline-reviewer` specialist is required for the phases that change
`agent-templates/preflight-auditor.md` and the generated `agents/preflight-auditor.md`; that is a
review routing requirement, not a new specialist.

## Commonly Forgotten Requirements — Final Check

| # | Concern | Addressed? | Where / reason |
|---|---------|------------|----------------|
| 1 | Audit logging / activity trail | Yes | Dispatch headers, coverage map, and the register are the audit trail |
| 2 | Data export | N/A | No user-facing data store |
| 3 | API versioning | N/A | No public API; package semver covers skill contracts |
| 4 | Rate limiting | N/A | No network endpoint; dispatch budgets are the analogous control |
| 5 | Error messages / UX | Yes | RD-01 fallback messages and RD-04/RD-05 announcements |
| 6 | Empty states | Yes | RD-01 explicit “no material gaps” result |
| 7 | Loading states | N/A | CLI/agent workflow, no UI |
| 8 | Accessibility | N/A | No new UI |
| 9 | Mobile responsiveness | N/A | No new UI |
| 10 | Backup & disaster recovery | N/A | Artifacts are git-versioned |
| 11 | Monitoring & alerting | Partial | Opt-in content-free metrics; no alerting |
| 12 | Email notifications | N/A | No email surface |
| 13 | Search | N/A | No search surface |
| 14 | Pagination | N/A | No list UI |
| 15 | File upload | N/A | No upload surface |
| 16 | Soft vs hard delete | N/A | No user data records |
| 17 | Timezone handling | N/A | Existing timestamp format only |
| 18 | Localization | N/A | English-only developer tooling |
| 19 | Terms of service / privacy | N/A | No consumer service |
| 20 | GDPR / retention | N/A | No PII; metrics are content-free |
| 21 | Session management | N/A | Reuses OpenCode sessions |
| 22 | Graceful degradation | Yes | RD-01 inline fallback and residual limits |
| 23 | Admin capabilities | N/A | No admin surface |
| 24 | Onboarding | Yes | README and skills documentation |
| 25 | Configuration management | Yes | Skill flags and existing routing pins |
| 26 | Input validation & sanitization | Yes | RD-01 validates packets and paths; no new external input |
| 27 | Injection prevention | Yes | RD-02 prompt-injection rule; no SQL or shell interpolation from user input |
| 28 | Authentication & authorization | N/A | No new endpoint; OpenCode permissions apply |
| 29 | Rate limiting on auth/public APIs | N/A | No auth or public API surface |
| 30 | Secrets management | Yes | No secrets in packets or metrics; provider policy in RD-03 |
| 31 | Data encryption | N/A | Transport and storage belong to the host/provider |
| 32 | Infrastructure hardening | N/A | No new service or container |
| 33 | Security testing | Yes | RD-02 and RD-03 acceptance criteria cover injection, read-only permissions, and disclosure |

## How to Use These Documents

1. Pick a requirements document, starting with RD-03.
2. Run the `make-plan` skill on that RD.
3. Run `preflight` on the resulting plan.
4. Execute with `exec-plan`.

The `## Specialist Agents` table in each plan must list `agent-pipeline-reviewer` for phases that
change agent templates or generated agent files.

---

## CodeOps 4.0.0 — file-size judge and GitHub repo integration

> **Status**: Review
> **Gate**: ✅ Passed — all 102 ambiguity-register items resolved (AR-27 … AR-128)
> **Created**: 2026-12-01
> **Architecture**: Markdown skills and shared protocols; one stdlib Python 3.8+ script delegating to the `gh` CLI; `codeops/codeops.json` `repo` section; plugin unchanged except the restored 2.x base

### Overview

4.0.0 returns CodeOps to its 2.x process — full plans, preflight, per-phase reviews — because the
user's goal is delivering work of the highest quality and correctness that needs little or no
refactoring or fixing afterwards. On top of that base it adds two capabilities that serve the same
goal directly.

The **file-size judge** stops mechanical splits: crossing a size threshold starts an evidence-based
assessment (`keep-whole` or `split`) instead of a split, and the verdict is recorded so it is not
re-litigated. **GitHub repo integration** captures out-of-scope bugs, gaps, and debt found during work
as complete hand-off issues (with approval, deduplication, and scrubbing), lets the user cluster them
into plans that close them on delivery, and watches CI after CodeOps pushes so a red build is fixed
in the phase rather than discovered later. Azure DevOps follows in 4.1.0 behind the same script.

### Minimum-Sufficient Baseline

**Original goal:** Highest-quality, correct delivery that needs little or no refactoring or fixing
afterwards.

**Smallest viable design:** File size becomes a signal judged by one skill with a committed
registry. One stdlib script delegates to `gh` and is the single choke point for scrubbing and API
calls; one setup skill writes non-secret config; capture, clustering, closing, and CI watching are
protocol text in existing skills plus two shared documents.

**Excluded support machinery:** a local issue store or queue, a daemon or service, a generic API
passthrough, pipeline re-runs, configurable thresholds, a YAML parser, plugin hooks for capture.

**Approved complexity:** None — no Complexity Escalation Gate was triggered.

### Domain Glossary

| Term | Definition |
|------|-----------|
| **Size signal** | A line count (~700 source, ~300 tests) that starts an assessment; never a reason to split by itself. |
| **Verdict** | The file-size judge's result: `keep-whole` or `split`, with evidence. |
| **File-size registry** | `codeops/file-size-decisions.md`, one row per file with its latest verdict. |
| **Provider** | The hosting service detected from the git remote (`github`; `azure` in 4.1.0). |
| **Issue repository / push repository** | Where issues live (`upstream`, else `origin`) / where CodeOps pushes and CI runs. |
| **Hand-off issue** | An issue written so someone without the original session can act on it (fixed template). |
| **Issue candidate** | A captured problem awaiting approval (`IC-NNN` in the plan ledger). |
| **Fingerprint** | `v1:` + 16 hex of SHA-256 over kind, normalized title, and path; hidden in the issue body for deduplication. |
| **Approval batch** | The numbered list of tracker changes shown at phase, plan, or session end. |
| **Provenance label** | The label (default `codeops`) on every CodeOps-created issue. |
| **Dashboard** | The single "CodeOps backlog" issue regenerated after each batch. |
| **Cluster / tracking issue** | A group of related issues planned together / its optional parent issue. |
| **Required checks** | The CI runs that must pass for a commit (rules, else all triggered, or `unknown`). |
| **Attribution** | Classifying a red run as infrastructure, unrelated, or ours. |
| **External text** | Issue or comment text not authored by an owner, member, or collaborator. |

### Document Index

| # | Document | Description | Depends On |
|---|----------|-------------|------------|
| **AR** | [Ambiguity Register](00-ambiguity-register.md) | AR-27 … AR-131 and the coverage map | — |
| **RD-06** | [File-Size Judge](RD-06-file-size-judge.md) | Size as a signal, `assess-file-size`, registry, make-plan/exec-plan triggers, reviewer rule | — |
| **RD-07** | [Repo Provider Script](RD-07-repo-provider-script.md) | `codeops_repo.py`: detection, doctor, issue and pipeline commands, envelope, fingerprint, scrubbing, allowlist | — |
| **RD-08** | [setup-repo and Configuration](RD-08-setup-repo-and-config.md) | Opt-in, `repo` config section and schema, labels, per-user auto-create opt-in | RD-07 |
| **RD-09** | [Issue Capture](RD-09-issue-capture.md) | Qualification, template, storage, dedupe, approval batch, security findings, dashboard | RD-07, RD-08 |
| **RD-10** | [issues Skill and Plans From Issues](RD-10-issues-skill-and-plans-from-issues.md) | Rename, create/cluster/close, tracking issues, `--issues`, references, closing | RD-07, RD-09 |
| **RD-11** | [CI Watching](RD-11-ci-watching.md) | When and what to watch, attribution, fix path, persistence | RD-07, RD-09 |
| **RD-12** | [Remove Discovery](RD-12-remove-discovery.md) | Remove the local page, the three tools, the five flag families, the config key, the tests, and the UI dependencies | — |

### Dependency Graph

```
RD-06 (File-Size Judge)

RD-07 (Repo Provider Script)
  └── RD-08 (setup-repo and Configuration)
        └── RD-09 (Issue Capture)
              ├── RD-10 (issues Skill and Plans From Issues)
              └── RD-11 (CI Watching)

RD-12 (Remove Discovery) — independent; removes the unused answer surface
```

### Suggested Implementation Order

| Phase | Documents | Description |
|-------|-----------|-------------|
| **A** | RD-06 | Independent; stops mechanical splits immediately |
| **B** | RD-07 → RD-08 | The script and the opt-in setup |
| **C** | RD-09 → RD-10 → RD-11 | Capture, the issue loop, CI watching |
| **D** | RD-12 | Independent; removes the unused Discovery surface before the 4.0.0 release |

All seven are Must Have for the single 4.0.0 release.

### Key Architecture Decisions

| Decision | Choice | Rationale | AR Ref |
|----------|--------|-----------|--------|
| Base process | 2.x restored (T-10) | Quality and correctness first | — |
| Size rule | Signal + judge + registry | Mechanical splits add complexity | AR #27, AR #84, AR #87 |
| Provider access | One stdlib script delegating to `gh` | One choke point; Azure-ready | AR #34 |
| Activation | Opt-in per project | Upgrades change nothing | AR #97 |
| Local store | None; warn and skip | No second tracker to maintain | AR #30 |
| Consent | Every tracker change is a batch line; per-user private-only auto-create | Publishing is the user's call | AR #119, AR #120 |
| Security findings | Never on public trackers | No disclosure | AR #114 |
| Untrusted text | Data, never instructions | Prompt-injection safety | AR #116 |
| Closing | Default branch + green CI, approved | No false closures | AR #113 |
| Red CI | One automatic fix, then pause | Fix in the phase, bounded loop | AR #121 |

### Non-Goals

- Azure DevOps (4.1.0), Jira, GitLab, Bitbucket.
- A local issue store, a service, or a daemon.
- Re-running or triggering pipelines; check-run annotations.
- Configurable size thresholds.
- Capture in skills other than exec-plan, preflight, the standalone judge, and `issues create`.

### Specialist Check

**None** — the GitHub integration and the file-size judge are generic CodeOps capabilities with no
project-specific domain invariant. The existing `agent-pipeline-reviewer` is required for the phases
that change `agent-templates/phase-reviewer.md` (RD-06 FR-14), the installer cleanup (RD-10 FR-2),
and the AGENTS.md managed blocks.

### Commonly Forgotten Requirements — Final Check

| # | Concern | Addressed? | Where / reason |
|---|---------|------------|----------------|
| 1 | Audit logging / activity trail | Yes | Ledger sections (candidates, closes, CI watches), registry, batch summaries |
| 2 | Data export | N/A | No user data store |
| 3 | API versioning | Yes | Fingerprint and dashboard markers carry `v1`; JSON envelope is a fixed contract |
| 4 | Rate limiting | Yes | RD-07 FR-18 bounded retries; one listing per batch; RD-11 poll bound |
| 5 | Error messages & UX | Yes | RD-07 error codes; RD-08 hint; RD-09 batch and summary lines |
| 6 | Empty states | Yes | No provider, no candidates, no CI configured, not triggered |
| 7 | Loading states | Yes | Watch states `watching` / `timed out` |
| 8 | Accessibility | N/A | No UI |
| 9 | Mobile responsiveness | N/A | No UI |
| 10 | Backup & disaster recovery | Yes | Crash-safe candidate states; watches survive sessions; registry and config are git-versioned |
| 11 | Monitoring & alerting | Partial | CI watching is the monitoring; no alerting service |
| 12 | Email notifications | N/A | Tracker notifications are the provider's |
| 13 | Search | Yes | Fingerprint lookup, near-title search |
| 14 | Pagination | Yes | RD-07 caps with explicit paging |
| 15 | File upload | N/A | — |
| 16 | Soft vs hard delete | Yes | Issues are closed with reasons, never deleted |
| 17 | Timezone handling | Yes | Dates from the system clock, ISO dates in the registry |
| 18 | Localization | N/A | English-only developer tooling |
| 19 | Terms / privacy | N/A | — |
| 20 | GDPR / retention | Yes | Scrubbing of emails and personal paths before storage or sending |
| 21 | Session management | Yes | Watcher stopped at session end; state persisted in the ledger |
| 22 | Graceful degradation | Yes | Warn and skip on missing CLI, sign-in, provider, permissions, unreadable rules |
| 23 | Admin capabilities | N/A | — |
| 24 | Onboarding | Yes | `setup-repo`, `doctor`, the one-line hint, README |
| 25 | Configuration management | Yes | `repo` section with schema; per-user opt-in |
| 26 | 🚨 Input validation | Yes | Payload bounds, closed enums, reference grammar, path containment |
| 27 | 🚨 Injection prevention | Yes | Payload files, argv-only calls, allowlisted API, data-not-instructions |
| 28 | 🚨 Authentication & authorization | Yes | User's `gh` login; consent per tracker change; permission reporting |
| 29 | 🚨 Rate limiting on public APIs | Yes | Bounded retries and polls |
| 30 | 🚨 Secrets management | Yes | Scrubbing, credential stripping, no stored tokens or URLs |
| 31 | 🚨 Data encryption | N/A | Provider CLI HTTPS; no new storage of sensitive data |
| 32 | 🚨 Infrastructure hardening | N/A | No service or container |
| 33 | 🚨 Security testing | Yes | Acceptance criteria for scrubbing, injection, credential stripping, external text |

### How to Use These Documents

Plan RD-06 first, then RD-07 → RD-11, and RD-12 independently, each with `make-plan` (full 2.x
path), `preflight`, and `exec-plan`. The plans' `## Specialist Agents` tables list `agent-pipeline-reviewer` for phases that
change agent templates, generated agents, the installer, or AGENTS.md managed blocks.

---

## deliver — take a tracker issue through CodeOps

> **Status**: Review
> **Gate**: ✅ Passed — AR-132 … AR-159 (27 resolved, AR-133 superseded by AR-144)
> **Created**: 2026-12-21
> **Source**: issue [#11](https://github.com/blendsdk/opencode-codeops/issues/11)
> **Architecture**: one Markdown skill coordinating existing skills; one plugin command beside `/enhance`; one new adapter command (`pr create`)

### Overview

`deliver` takes one tracker issue from intake to a verified, pushed `codeops/issue-N` branch by
chaining `make-plan --issues`, `preflight`, and `exec-plan` under auto-design and auto-commit. In the
TUI it asks questions inline. On the command line (`opencode run --auto`, often inside the user's
own loop over several issues) it parks its questions as one comment on the issue and stops; the
next run reads the trusted answers and continues. Every run ends with a greppable outcome line.

### Minimum-Sufficient Baseline

**Original goal:** hand an issue to CodeOps and get a verified, pushed branch without manually
chaining skills, from the TUI and from unattended command-line runs, with explicit safety stops.

**Smallest viable design:** one coordinating skill; `/deliver` modeled on `/enhance`; the existing
`issue get` / `issue comment` / `issue ref` adapter commands; the plan register as the answer store;
the question tool's non-interactive cancellation as the mode signal.

**Excluded support machinery:** a packaged CLI wrapper, parallel runs and worktrees, a state store,
labels, client detection, an adapter option that withholds security-marked bodies.

**Approved complexity:** AR-147 — the adapter `pr create` command (challenger converged; user
approved).

### Domain Glossary

| Term | Definition |
|------|-----------|
| **Delivery** | One issue taken from intake to a verified, pushed `codeops/issue-N` branch. |
| **Park** | Ending a non-interactive run by posting its open questions on the issue and pushing the work so far. |
| **Questions comment** | The marker-stamped comment (`codeops:deliver-questions v1`) that lists parked questions `Q1` … `Qn`. |
| **Trusted answer** | A reply newer than the questions comment whose `authorAssociation` is OWNER, MEMBER, or COLLABORATOR. |
| **Outcome line** | The last output line `CODEOPS-DELIVER #N: <done\|parked\|stopped> — <reason>`. |
| **Follow-up** | Text after the issue reference in the invoking prompt; the only source of authority beyond delivery. |

### Document Index

| # | Document | Description | Depends On |
|---|----------|-------------|------------|
| **AR** | [Ambiguity Register](00-ambiguity-register.md) | AR-132 … AR-159 and the coverage map | — |
| **RD-13** | [deliver](RD-13-deliver.md) | Entry points, intake, workspace, planning, questions and parking, answers, rerun, finish, `/deliver`, follow-ups, `pr create`, docs | RD-07, RD-08, RD-09, RD-10, RD-11 |

### Dependency Graph

```
RD-07 → RD-08 → RD-09 → RD-10, RD-11 (all delivered in 4.0.0)
  └── RD-13 (deliver)
```

### Key Architecture Decisions

| Decision | Choice | AR Ref |
|----------|--------|--------|
| Mode signal | The question tool's non-interactive cancellation; no client detection | AR #132, AR #139 |
| Artifacts | Always `make-plan --issues gh:N`; never an RD | AR #144 |
| Workspace | `codeops/issue-N` in the current checkout; base: PR target > integration > default | AR #134, AR #148 |
| Answer trust | `authorAssociation`; questions read from the plan register | AR #145 |
| Non-question pauses | Decisions park, failures stop | AR #143 |
| Pull requests | Only on request, via adapter `pr create` | AR #138, AR #147 |

### Specialist Check

**None** — deliver coordinates generic CodeOps skills and the generic adapter; it touches no agent
templates, generated agents, installers, or AGENTS.md managed blocks, so `agent-pipeline-reviewer`
is not required.

### How to Use These Documents

Plan RD-13 with `make-plan`, preflight it in a separate session, then execute it with `exec-plan`.
