---
name: upgrade-plan
description: >-
  Use when the user wants an existing CodeOps requirements set, specification, plan, or project
  brought from a legacy artifact format to the current schema — upgrade my plan, upgrade
  requirements, migrate CodeOps artifacts, bring project artifacts up to date. Not for moving to the
  nested layout (use setup-codeops).
---

# Upgrade CodeOps artifacts

The current CodeOps artifact schema is `1`. Historical Claude CodeOps `3.x` stamps describe the producing skill release, not this schema. Treat them as legacy input requiring assessment, not as numeric predecessors of schema 1.

## Auto-effort option

Automatic effort is on by default at `high`. Bare `--auto-effort` requests the same normal policy;
`--auto-effort=<level>` forces the level for the whole run. Accept `low`, `medium`, `high`,
`xhigh`, and `max`; canonical `max` requires explicit selection.
Parse at most one exact standalone effort option before the first `--` sentinel and remove it
before resolving targets. Repeated or conflicting switches, empty assignments, invalid levels
and invalid value forms are argument errors before any state mutation. Tokens at or after `--`
remain target content.
`--no-auto-effort` is contribution-only: neither set nor clear shared state at entry or exit.
Suppress automatic child dispatch markers; preserve independently explicit markers and routing.
Its notice must state that shared concurrent state can still influence effective effort.
Track successful activation in a local invocation record. Clear at completion only if this run
successfully set state; an opted-out run must not clear.
Every set, status and clear helper call requires both `--root "$REPO_ROOT"` and `--dir "$CODEOPS_TMPDIR"`.
Do not adapt the command to an older helper or let mismatched shared resources override this block.
If the required form is rejected, continue advise-only without activation or completion clear.
Announce `Automatic effort requested: <level>`; report recording separately, not as application.
Use plugin capability evidence for applied mapping; without that evidence, application is unknown.
If scratch or the helper fails, announce automatic effort unavailable and continue advise-only,
with no OS-temp fallback. Read and apply the full command, lifecycle and accepted shared-clear
limit in [../../_shared/reasoning-effort.md](../../_shared/reasoning-effort.md) §Auto-effort option.

## Scope

Upgrade content and structure in place. Layout moves belong to `setup-codeops`. Never combine a layout migration and semantic/schema upgrade into one irreversible operation.

Targets may be a requirements set, one feature plan, one feature, or the whole CodeOps project. Resolve flat/nested paths via [../../_shared/layout-convention.md](../../_shared/layout-convention.md).

## Phase 1 — Read-only assessment

1. Read every target artifact and its links.
2. Detect `CodeOps Artifact Schema: 1`, legacy `CodeOps Skills Version`, partial migrations,
   obsolete `traceability.json` files, missing RD-to-plan declarations, and contradictory stamps.
3. Run current requirement, specification, plan, domain-lens, and content-quality checks.
4. Inventory user-owned semantics, completed/in-progress task marks, custom notes, identifiers, and links that must survive byte-for-byte or meaning-for-meaning.
5. Produce an upgrade report listing additions, structural changes, semantic gaps, preserved content, risks, and rollback/recovery method.

If current semantic gates pass, every plan declares its implemented RDs, and every execution plan
uses the four checklist markers, report no upgrade needed. Treat obsolete traceability files as
deletion candidates after confirming no external consumer depends on them; do not migrate their
graph state into a replacement platform.

For a whole nested `codeops/` project, preview the deterministic structural portion with:

```bash
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_plan_migrate.py" ./codeops
```

If the preview has no `BLOCKED` entries and the user approves it, rerun with `--apply`. The
migrator never resolves content ambiguities: return blocked mappings or legacy blocker semantics
to this skill before applying.

## Phase 2 — Approval and content-quality gate

Present the report before writing. The user may approve all, request details, narrow scope, or decline.

After approval, run [content-quality-gate.md](content-quality-gate.md). Structural modernization must not hide vague or contradictory content. Record every material gap as an ambiguity, resolve it explicitly, and update its authoritative owner before migration.

## Phase 3 — Structural migration

Follow [upgrade-checklists.md](upgrade-checklists.md):

- add `> **CodeOps Artifact Schema**: 1` where artifact stamps belong;
- add or update each plan's single `> **Implements**:` declaration;
- preserve completed `[x]` and implemented `[~]` task states;
- convert a blocked legacy task to `[!]` with a short visible reason;
- preserve technical decisions, requirements, criteria, rationale, and notes;
- update renamed skill/project-guidance references;
- mark every existing copy (`00-index.md` `## Planning Coverage` and
  `00-ambiguity-register.md` `## Coverage Map`) stale when the change touches the plan: replace
  each `> **Freshness**:` line
  with `> **Freshness**: STALE — plan changed by upgrade-plan on <date>; re-run the coverage
  hunt.`;
- add missing ambiguity, domain, security, verification, and project-tracking sections; and
- never silently renumber identifiers that external artifacts reference.

Use small recoverable edits. Git history is the rollback and recovery mechanism.

## Phase 4 — Verification

Run the plan parser and the project's verification commands:

```bash
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_plan.py" --root . --json
```

Then verify document/task/requirement counts and user semantics are preserved; material
ambiguities are resolved or explicitly approved deferrals; tests precede implementation; no task
is marked `[x]` without passing verification; roadmap lifecycle state is unchanged except for
approved drift repair; and the Git diff contains only the approved migration.

Report old formats, new schema, files changed, ambiguities resolved, RD-to-plan coverage, preserved
progress, and residual risk. Do not auto-advance lifecycle stages.

---

> **Workspace hygiene (non-negotiable):** put every temporary artifact this run creates in
> the validated `$CODEOPS_TMPDIR` in the owning worktree's `codeops/tmp/<runtime-id>/`.
> Without ready runtime scratch, warn, continue output-only work and report file-backed steps
> unavailable; do not select an OS-temp fallback. Delete them
> all before reporting completion. Never delete user files, versioned artifacts, worktrees, or
> another session's temporary files. Full rules:
> [_shared/workspace-hygiene.md](../../_shared/workspace-hygiene.md).
