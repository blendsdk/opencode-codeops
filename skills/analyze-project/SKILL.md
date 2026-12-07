---
name: analyze-project
description: >-
  Use when the user wants CodeOps-aware AGENTS.md guidance created or refreshed from the
  repository's real manifests, commands, and conventions — analyze project, initialize project
  guidance, refresh AGENTS.md, compact project instructions. Not for the specialist-agent check (use
  analyze-agents).
---

# Analyze project guidance

`/init` can create a basic `AGENTS.md`; this skill adds CodeOps-specific, evidence-grounded guidance without replacing hand-authored policy.

## Protocol

1. Resolve the Git root, current/default branch, and nested `AGENTS.md` files.
2. Inspect manifests, build files, CI, test configuration, formatter/linter settings, source layout, package boundaries, and recent commit conventions; note specialization signals (a specialized framework, DSL, codegen, protocol, or domain invariants a generic agent would miss).
3. Derive commands only from executable configuration or documented scripts. Never invent a plausible command.
4. Prepare a concise managed section between:

```text
<!-- CODEOPS-PROJECT:START -->
<!-- CODEOPS-PROJECT:END -->
```

5. Include project type, principal languages/frameworks, authoritative build/test/verify commands, high-level structure, generated-file warnings, and CodeOps artifact/config locations.
6. If the managed section exists, replace only its generated contents outside the `CODEOPS-TESTING` block. Preserve all other text byte-for-byte.
6b. **Testing block.** Detect `codeops/test-map.json` or `codeops/test-map/` and the project's
   `full` command. The `<!-- CODEOPS-TESTING:START -->` / `<!-- CODEOPS-TESTING:END -->` block
   inside the managed section is owned by the `organize-tests` skill: preserve it byte-for-byte,
   never render or overwrite it, and warn when it is missing or stale. With no map and no block,
   report that no map is present and do not create a block; an existing no-map block is preserved
   as-is. Warn (advisory only) when CI has no full gate on a release/acceptance branch. The block
   contract is in [_shared/test-selection.md](../../_shared/test-selection.md).
7. On a non-integration branch, preview changes to repository-wide guidance and ask before writing unless repository policy explicitly permits branch-local updates.
8. In compact mode, remove duplication and stale generated detail from the managed section only. Flag suspected hand-authored bloat; never silently rewrite it.
9. Validate every recorded command or mark it explicitly unverified.
10. Specialist coverage: read `codeops/specialist-check.json` when present and include a `Specialist coverage:` line in the managed section — `up to date (<YYYY-MM-DD>)` (from `checkedAt`) when the recorded plan set matches the current one; `check due — run analyze-agents` otherwise; when the state is absent or corrupt, render `check due — run analyze-agents (never checked)`. The `analyze-agents` skill runs the check (criteria: [../../_shared/specialist-agents.md](../../_shared/specialist-agents.md)); when a specialization signal is strong and no specialist covers it, report the candidate with evidence and recommend the `setup-routing` creation flow; never write agent files here. Preserve the `<!-- CODEOPS-SPECIALISTS:START -->` / `<!-- CODEOPS-SPECIALISTS:END -->` block byte-for-byte when refreshing the managed section.

11. Legacy line: earlier releases rendered `- Discovery: enabled — question rounds open in the local Discovery page` in the managed section. It is never rendered now, so a refresh drops any copy through the step 6 replacement; the owned sub-blocks stay byte-for-byte. When neither `CODEOPS-PROJECT` marker exists, step 4 creates the section. When the markers are malformed — only one present, either duplicated, or reversed — stop without writing and name the manual fix.

Keep `AGENTS.md` small. Operational routing belongs in `codeops/codeops.json` or `opencode.json`, not prose.

---

> **Workspace hygiene (non-negotiable):** put every temporary artifact this run creates in
> the validated `$CODEOPS_TMPDIR` in the owning worktree's `codeops/tmp/<runtime-id>/`.
> Without ready runtime scratch, warn, continue output-only work and report file-backed steps
> unavailable; do not select an OS-temp fallback. Delete them
> all before reporting completion. Never delete user files, versioned artifacts, worktrees, or
> another session's temporary files. Full rules:
> [_shared/workspace-hygiene.md](../../_shared/workspace-hygiene.md).
