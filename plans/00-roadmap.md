# Roadmap: opencode-codeops

> **Feature-Set**: opencode-codeops
> **Status**: In Progress
> **Created**: 2026-10-04
> **Last Updated**: 2026-12-21
> **Progress**: 13 / 13 (100%)
> **CodeOps Artifact Schema**: 1

## Legend

⬜ Backlog · ✏️ RD Drafted · 🔎 RD Preflighted · 📋 Plan Created · 🔬 Plan Preflighted · 🔄 Executing · ✅ Done · ⛔ Blocked · ⏸️ Deferred

## Tracker

| ID | Title | RD | Plan | Stage | Status | Last Updated | Depends-on / Blocker |
|----|-------|----|------|-------|--------|--------------|----------------------|
| T-01 | Install `_shared/` and `references/` beside the installed skills | — | [fix-shared-reference-install](fix-shared-reference-install/99-execution-plan.md) | Done | ✅ | 2026-09-24 | — |
| T-02 | Push release tags by creating annotated tags | — | [fix-release-tag-push](fix-release-tag-push/99-execution-plan.md) | Done | ✅ | 2026-09-24 | — |
| REQ-SPECIALIST-AGENTS | Specialist-agent detection, creation, routing, and use | — | [specialist-agents](specialist-agents/00-index.md) | Done | ✅ | 2026-10-04 | — |
| REQ-ADAPTIVE-REASONING-EFFORT | Adaptive per-dispatch reasoning effort with advisory per-phase suggestions | — | [adaptive-reasoning-effort](adaptive-reasoning-effort/00-index.md) | Done | ✅ | 2026-10-04 13:13 | — |
| T-03 | Opt-in reasoning-effort request trace | — | [reasoning-effort-trace](reasoning-effort-trace/99-execution-plan.md) | Done | ✅ | 2026-10-04 14:06 | — |
| T-04 | Note the exposed model variant set (`low`/`high`/`max`) in the effort docs | — | — | Done | ✅ | 2026-10-04 14:08 | — |
| T-05 | Map missing reasoning levels to the nearest exposed variant | — | [effort-level-fallback](effort-level-fallback/99-execution-plan.md) | Done | ✅ | 2026-10-04 14:13 | — |
| T-06 | Fix agent frontmatter layout so mode/hidden/permissions apply (issue #2) | — | [fix-agent-frontmatter](fix-agent-frontmatter/99-execution-plan.md) | Done | ✅ | 2026-10-09 | — |
| T-07 | Specialist awareness: visible checks, proposal split, analyze-project coverage | — | [specialist-awareness](specialist-awareness/99-execution-plan.md) | Done | ✅ | 2026-10-09 | — |
| T-08 | Lean delivery: far fewer tokens, steps, and verification tasks per standard feature (measured per lever) | — | [lean-delivery](lean-delivery/99-execution-plan.md) | Deferred | ⏸️ | 2026-12-01 11:52 | withdrawn in 4.0.0 (quality first; reverted by T-10) |
| T-09 | The /enhance command: improve a question or research prompt, then run it | — | [enhance-command](enhance-command/99-execution-plan.md) | Done | ✅ | 2026-11-28 12:17 | — |
| T-10 | Restore the 2.x process and back-port the quality-neutral 3.x changes (4.0.0 part A) | — | [restore-2x](restore-2x/99-execution-plan.md) | Done | ✅ | 2026-12-01 12:36 | — |
| T-11 | Split the adapter specification suite into focused files (issue #7) | — | [split-adapter-spec](split-adapter-spec/99-execution-plan.md) | Done | ✅ | 2026-12-02 09:51 | — |
| T-12 | Read CI job logs that `gh` 2.103 refuses for terminal escape sequences (found by the 4.0.0 live smoke) | — | — | Done | ✅ | 2026-12-02 19:17 | — |
| T-13 | `install`/`update` replaces an earlier CodeOps plugin pin instead of adding a second one | — | — | Done | ✅ | 2026-12-02 19:40 | — |
| T-14 | T-14 — Repository-local scratch and installer template roots (gh:8, gh:5) | — | [fix-repo-temp-and-template-roots](fix-repo-temp-and-template-roots/00-index.md) | Done | ✅ | 2026-12-07 | — |
| T-15 | Bound adapter fixture output capture and surface subprocess errors | — | — | Done | ✅ | 2026-12-08 | — |
| T-16 | Preserve migration warnings through release changelog generation | — | — | Done | ✅ | 2026-12-08 | — |
| T-17 | T-17 — Keep mandatory tests in task selection and avoid unrelated test fan-out (gh:9) | — | [mandatory-test-selection](mandatory-test-selection/00-index.md) | Done | ✅ | 2026-12-19 | — |
| T-18 | Keep "outside a Git repository" test fixtures outside repository-local scratch | — | — | Done | ✅ | 2026-12-19 | — |
| T-19 | T-19 — Project registry: register every CodeOps project and update them all from one install/update | — | [project-registry](project-registry/00-index.md) | Done | ✅ | 2026-12-19 | — |
| T-20 | T-20 — Test design guidance for selection (gh:10) | — | [issue-10](issue-10/00-index.md) | Done | ✅ | 2026-12-21 | — |
| T-21 | T-21 — Restore the original branch at deliver finish (gh:12) | — | [issue-12](issue-12/00-index.md) | Executing | 🔄 | 2026-12-21 | — |
| REQ-ANALYZE-AGENTS | Active specialist discovery: the analyze-agents skill with durable evidence | — | [analyze-agents](analyze-agents/00-index.md) | Done | ✅ | 2026-10-09 | T-07 |
| REQ-LIVE-TASK-SIDEBAR | Live CodeOps task progress in the sidebar — foundation slices 0–1 (counting fix + TUI spike) | — | [live-task-sidebar](live-task-sidebar/00-index.md) | Done | ✅ | 2026-10-10 | — |
| REQ-LIVE-TASK-PROGRESS | Live CodeOps task progress in the sidebar — the full feature (slice 2: progress tool, live state, sidebar view, exec-plan reporting) | — | [live-task-progress](live-task-progress/00-index.md) | Done | ✅ | 2026-10-10 20:39 | — |
| REQ-DISCOVERY | Discovery — answer CodeOps question rounds in a local Fluent UI page; Submit wakes the agent (opt-in; make-plan + preflight) | — | [discovery](discovery/00-index.md) | Done | ✅ | 2026-10-27 11:58 | — |
| REQ-RIGHT-SIZED-VERIFICATION | Right-sized verification (Wave 1): tiers, verification balance, review calibration + refuter, skill descriptions, compaction note | — | [right-sized-verification](right-sized-verification/00-index.md) | Done | ✅ | 2026-11-25 09:42 | — · reverted in 4.0.0 except descriptions and compaction note (T-10) |
| REQ-WAVE2-ENTRY-AND-FLOWS | Wave 2: router + status CLI, lightweight change path, bug flow, converge pass ([#4](https://github.com/blendsdk/opencode-codeops/issues/4)) | — | — | Backlog | ⬜ | 2026-11-25 09:37 | REQ-RIGHT-SIZED-VERIFICATION |
| REQ-DISCOVERY-UI-REDESIGN | Discovery plan workspace — group navigation, focused questions, decision summary, and theme preference | — | [discovery-ui-redesign](discovery-ui-redesign/00-index.md) | Done | ✅ | 2026-10-29 14:56 | REQ-DISCOVERY |
| REQ-TEST-IMPACT-SELECTION | Opt-in, language-neutral test-impact selection — affected feature-slice gates locally/PR, full suite at release/acceptance | — | [test-impact-selection](test-impact-selection/00-index.md) | Done | ✅ | 2026-11-12 03:05 | — |
| RD-03 | Independence and Effort Allocation | [RD-03](../requirements/RD-03-independence-and-effort.md) | [effort-allocation](effort-allocation/00-index.md) | Done | ✅ | 2026-11-24 01:23 | — |
| RD-01 | Coverage Hunt Protocol | [RD-01](../requirements/RD-01-coverage-hunt-protocol.md) | — | Done | ✅ | 2026-11-24 01:20 | depends on RD-03 |
| RD-02 | Coverage Auditor Mode | [RD-02](../requirements/RD-02-coverage-auditor-mode.md) | — | Done | ✅ | 2026-11-24 01:50 | depends on RD-01 |
| RD-04 | Requirements-Stage Integration | [RD-04](../requirements/RD-04-requirements-stage.md) | — | Done | ✅ | 2026-11-24 09:06 | depends on RD-01, RD-02, RD-03 |
| RD-05 | Plan-Stage Integration | [RD-05](../requirements/RD-05-plan-stage.md) | — | Done | ✅ | 2026-11-24 09:14 | depends on RD-01, RD-02, RD-03 |
| RD-06 | File-Size Judge | [RD-06](../requirements/RD-06-file-size-judge.md) | [file-size-judge](file-size-judge/00-index.md) | Done | ✅ | 2026-12-01 16:45 | — |
| RD-07 | Repo Provider Script (codeops_repo.py) | [RD-07](../requirements/RD-07-repo-provider-script.md) | [repo-provider-script](repo-provider-script/00-index.md) | Done | ✅ | 2026-12-01 19:10 | — |
| RD-08 | setup-repo and Repository Configuration | [RD-08](../requirements/RD-08-setup-repo-and-config.md) | [setup-repo](setup-repo/00-index.md) | Done | ✅ | 2026-12-01 23:49 | depends on RD-07 |
| RD-09 | Issue Capture During Work | [RD-09](../requirements/RD-09-issue-capture.md) | [issue-capture](issue-capture/00-index.md) | Done | ✅ | 2026-12-02 03:48 | depends on RD-07, RD-08 |
| RD-10 | The issues Skill and Plans From Issues | [RD-10](../requirements/RD-10-issues-skill-and-plans-from-issues.md) | [issues-skill-and-plans-from-issues](issues-skill-and-plans-from-issues/00-index.md) | Done | ✅ | 2026-12-02 | depends on RD-07, RD-09 |
| RD-11 | CI Watching After CodeOps Pushes | [RD-11](../requirements/RD-11-ci-watching.md) | [ci-watching](ci-watching/00-index.md) | Done | ✅ | 2026-12-02 17:30 | depends on RD-07, RD-09 |
| RD-12 | Remove the local Discovery page and agent tools | [RD-12](../requirements/RD-12-remove-discovery.md) | [remove-discovery](remove-discovery/00-index.md) | Done | ✅ | 2026-12-02 18:51 | — |
| RD-13 | deliver — take a tracker issue through CodeOps ([#11](https://github.com/blendsdk/opencode-codeops/issues/11)) | [RD-13](../requirements/RD-13-deliver.md) | [deliver](deliver/00-index.md) | Done | ✅ | 2026-12-21 | depends on RD-07 … RD-11 |
