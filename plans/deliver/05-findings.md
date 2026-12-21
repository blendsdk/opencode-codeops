# Findings: deliver

| Finding | Phase | Severity | Area | Ruling |
|---------|-------|----------|------|--------|
| RV-001 | 1 | MAJOR | scripts/codeops_repo.py | fixed |
| RV-002 | 1 | MINOR | scripts/codeops_repo.py | fixed |
| RV-003 | 1 | MINOR | scripts/codeops_repo.py | fixed |
| RV-004 | 1 | MINOR | scripts/codeops_repo.py | fixed |
| RV-005 | 1 | MINOR | scripts/codeops_repo.py | fixed |
| RV-006 | 1 | MINOR | scripts/codeops_repo.py | fixed |
| RV-001 | 2 | CRITICAL | scripts/codeops_repo_*.spec.test.mjs | fixed |
| RV-002 | 2 | MAJOR | scripts/codeops_deliver.py | fixed |
| RV-003 | 2 | MINOR | scripts/codeops_deliver.py | fixed |
| RV-004 | 2 | MINOR | scripts/codeops_deliver.py, scripts/codeops_plan.py | fixed |
| RV-005 | 2 | MINOR | scripts/codeops_deliver.py | fixed |
| RV-006 | 2 | MINOR | scripts/codeops_deliver.py | fixed |
| RV-007 | 2 | MINOR | scripts/codeops_deliver.py, scripts/codeops_deliver_workspace.py, scripts/codeops_plan.py | fixed |
| RV-008 | 2 | MINOR | scripts/codeops_deliver.py | fixed |
| RV-009 | 2 | MINOR | scripts/codeops_deliver.py, scripts/codeops_plan.py | fixed |
| RV-010 | 2 | MINOR | scripts/codeops_deliver.py | fixed |
| RV-011 | 2 | MINOR | scripts/codeops_deliver.py, scripts/codeops_plan.py | fixed |
| RV-001 | 3 | MINOR | plugin/deliver-command.impl.test.mjs | fixed |
| RV-002 | 3 | MINOR | plugin/deliver-command.spec.test.mjs | fixed |
| RV-001 | 4 | MAJOR | skills/preflight/report-format.md, scripts/deliver-preflight-content.spec.test.mjs | fixed |
| RV-002 | 4 | MAJOR | skills/make-plan/SKILL.md, skills/preflight/SKILL.md, skills/exec-plan/execution-protocol.md, skills/exec-plan/SKILL.md, _shared/ci-watch.md | fixed |
| RV-003 | 4 | MINOR | README.md, scripts/deliver-docs-content.spec.test.mjs | fixed |
| RV-004 | 4 | MINOR | README.md, scripts/deliver-docs-content.spec.test.mjs | fixed |
| RV-005 | 4 | MINOR | _shared/issue-capture.md, scripts/deliver-shared-contracts-content.spec.test.mjs | fixed |
| RV-006 | 4 | MINOR | scripts/deliver-make-plan-content.spec.test.mjs, scripts/deliver-shared-contracts-content.spec.test.mjs | fixed |
| RV-007 | 4 | MAJOR | README.md, scripts/deliver-docs-content.spec.test.mjs | fixed |
| RV-008 | 4 | MINOR | scripts/deliver-docs-content.spec.test.mjs | fixed |
| RV-001 | 5 | MINOR | skills/deliver/SKILL.md | fixed |
| RV-002 | 5 | MINOR | skills/deliver/SKILL.md | fixed |

## Acceptance evidence

- **Full verify**: `npm run verify` passed with 1,957 tests, 0 failures, version `5.2.0` (typecheck + tests + version parity).
- **Installer dry-run**: `node bin/index.mjs install --dry-run --project` exited 0 and listed `.opencode/skills/deliver`.
- **Map/leak checks**: `node bin/codeops-test.mjs check --strict` → `map ok`; no `${PLUGIN_ROOT}` or `.codex/` leaks in shipped skills/shared/standards; no direct `gh` calls in skills; no `codex` CLI in `bin/codeops-worktree`.

| AC | Evidence |
|----|----------|
| AC-1 | `skills/deliver/SKILL.md` folded trigger description and links; installer dry-run lists `deliver`; `deliver-skill-entry-content`, `deliver-wiring-content.impl`, and `hygiene-content` suites pass. |
| AC-2 | `plugin/deliver-command.spec.test.mjs`, `plugin/deliver-command.impl.test.mjs`, `plugin/deliver-command-registration.spec.test.mjs`, `plugin/enhance-command.spec.test.mjs` (FR-12 submissions, exact usage line, host guards/warning). |
| AC-3 | `skills/deliver/SKILL.md` §3 intake reasons/no-write rules; `deliver-skill-entry-content` ST-41; `deliver-report`/`deliver-answer` refusal cases; runtime TUI/CLI intake flows recorded as sandbox checklist N/A in automation. |
| AC-4 | `scripts/codeops_deliver_workspace.spec.test.mjs` ST-28…32, `codeops_deliver_workspace_restore.spec.test.mjs` ST-33, `codeops_deliver_workspace.impl.test.mjs`; skill §4; runtime clean-checkout flow in README sandbox checklist (N/A automation). |
| AC-5 | `scripts/deliver-make-plan-content.spec.test.mjs` ST-49; skill §5 trusted scope baseline/linked RD; runtime trusted-author flow in README sandbox checklist (N/A automation). |
| AC-6 | `scripts/codeops_deliver_park.spec.test.mjs` ST-20, `codeops_deliver_park_safety.spec.test.mjs` ST-21, `codeops_deliver_answers`/`rederive` specs; skill §2/§8; runtime headless parking flow in README sandbox checklist (N/A automation). |
| AC-7 | `scripts/codeops_deliver_answers.spec.test.mjs` ST-22, `codeops_deliver_rederive.spec.test.mjs` ST-23…24 (trust, consumed, invalid letter, paraphrase, body hash, tie/fences). |
| AC-8 | `scripts/codeops_deliver_questions.spec.test.mjs`, `codeops_deliver_park_safety.spec.test.mjs`, `codeops_deliver_rederive.spec.test.mjs` security visibility cases; skill §8; runtime public/private source check in sandbox checklist (N/A automation). |
| AC-9 | `scripts/deliver-preflight-content.spec.test.mjs` ST-50; skill §6; `codeops_deliver_report` fixed reason/status; runtime reserved-finding flow in sandbox checklist (N/A automation). |
| AC-10 | `scripts/codeops_deliver_report.spec.test.mjs` ST-26, `codeops_deliver_stage.spec.test.mjs` ST-27, workspace commits; skill §9/§10; runtime completed-delivery flow in sandbox checklist (N/A automation). |
| AC-11 | `scripts/codeops_repo_pr.spec.test.mjs` ST-5…12/ST-16, `scripts/codeops_repo_deliver.impl.test.mjs`; adapter argv/validation/scrub/PR reuse/timeout/gates. |
| AC-12 | Skill §10 follow-up/PR rules and `deliver-skill-finish-content`; `codeops_repo_pr` adapter suite; runtime PR/deploy-instruction flow in sandbox checklist (N/A automation). |
| AC-13 | `scripts/deliver-docs-content.spec.test.mjs` ST-53…54; `scripts/deliver-wiring-content.impl.test.mjs` ST-55; README/CHANGELOG; full verify passes. |
| AC-14 | Adapter comment own-account/forged tests, helper answer trust/scrub/security tests, skill/wiring no-direct-gh scans; live TUI/CLI checks recorded as sandbox N/A. |
| AC-15 | `scripts/codeops_repo_detect.spec.test.mjs` ST-1/2/14/15/16, `scripts/codeops_repo_branch.spec.test.mjs` ST-3/4/16, `codeops_repo_deliver.impl.test.mjs`. |
| AC-16 | `scripts/codeops_deliver_digest.spec.test.mjs` ST-17/18, `codeops_deliver_stage.spec.test.mjs` ST-27, `codeops_plan_deliver.spec.test.mjs` ST-34…36, skill §9; runtime rerun flow in sandbox checklist N/A. |
| AC-17 | `scripts/codeops_deliver_classify.spec.test.mjs` ST-25, skill §2/§7, `deliver-shared-contracts-content` and `deliver-exec-plan-content`; runtime mode flows in sandbox checklist N/A. |
| AC-18 | `scripts/codeops_plan_deliver.spec.test.mjs` ST-36, skill §4/§11, `deliver-make-plan-content`/`deliver-preflight-content` layout rules; runtime flat/nested flow in sandbox checklist N/A. |

## Recorded sandbox checklist outcome

Runtime-only TUI/CLI and live tracker flows (interactive question tool, real branch/skill orchestration, live provider mutations) require external credentials and a model session, so automation records them as **N/A**. The README `Recorded sandbox checklist` documents the 11 user-followable flows with fixtures, commands, observable outputs, and pass criteria; deterministic contracts are covered by the suites above. No residual automated failure remains.

## File-size verdicts

Phase-end keep-whole verdicts were recorded for `scripts/codeops_repo.py`, `scripts/codeops_repo.impl.test.mjs`, `scripts/codeops_repo_pr.spec.test.mjs`, `scripts/codeops_deliver.py`, `scripts/codeops_plan.py`, `scripts/codeops_deliver_rederive.spec.test.mjs`, `scripts/codeops_deliver.impl.test.mjs`, and `scripts/hygiene-content.spec.test.mjs`; no split task remains.
