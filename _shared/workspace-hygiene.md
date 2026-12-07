# Workspace hygiene (shared convention)

> **CodeOps Artifact Schema**: 1

This is the canonical temporary-artifact protocol for CodeOps workflows. Skills, agents and
scripts follow it without treating durable project deliverables as scratch.

## Temporary artifacts

Verification logs, diffs, patch files, commit-message files, scratch directories, fixture trees
and downloaded intermediates are temporary artifacts. Source, tests, plan documents and other
assigned outputs are durable deliverables and are not deleted by cleanup.

## Runtime scratch

Use the validated `$CODEOPS_TMPDIR` binding exported by the plugin. Its only runtime location is
`<repository-or-worktree>/codeops/tmp/<runtime-id>/`, independent of package location and OS-temp
settings. Several sessions served by one runtime share this directory.

The plugin validates the actual Git worktree and index, rejects symlinks below the canonical
root, and establishes effective Git exclusion before exposing storage. New runtime directories
are owner-only (`0700`); new private state, trace and probe files use `0600`. Existing unrelated
content and permissions are preserved. Other CodeOps artifacts remain trackable.

Preserve the persistent provisioning metadata `codeops/tmp/.gitignore`. It is not a run-owned
temporary file and must not be deleted at completion. Existing effective ignore rules may make
that local file unnecessary.

When the binding is absent, unsafe or unavailable, warn and disable scratch-dependent automatic
effort. There is no OS-temp fallback for runtime work. Continue output-only, in-memory or
advise-only work. Report file-backed optional steps as unavailable instead of creating another
root. Actual verification still runs; unavailable optional log capture is reported explicitly.

### Repository context for effort commands

Resolve `REPO_ROOT` as a local variable from the active worktree. Every relevant Git query uses
a child-only environment copy without inherited case-insensitive `GIT_` keys; do not change the
parent environment or derive authority only from `$CODEOPS_TMPDIR`.

```bash
REPO_ROOT="$(python3 - <<'PY'
import os
import subprocess

env = {key: value for key, value in os.environ.items()
       if not key.upper().startswith("GIT_")}
result = subprocess.run(
    ["git", "rev-parse", "--show-toplevel"], cwd=os.getcwd(), env=env,
    check=True, capture_output=True, text=True, timeout=5,
)
print(result.stdout.rstrip("\r\n"))
PY
)"
```

Only with a ready binding and successful root discovery:

```bash
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_effort.py" set \
  --root "$REPO_ROOT" --dir "$CODEOPS_TMPDIR" --reasoning high
python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_effort.py" clear \
  --root "$REPO_ROOT" --dir "$CODEOPS_TMPDIR"
```

The helper records a request, not proof of an applied model variant. Its existing shared clear
can remove a concurrent contribution; it does not provide per-session ownership or restoration.

## Lifecycle

1. Create owned scratch lazily and use names specific to the run.
2. Keep artifacts only while needed. Delete every run-created temporary artifact, including
   verification logs, before reporting task, phase or session completion.
3. Never delete the shared runtime directory at session end or plugin unload.
4. Never delete another runtime on age alone. There is no startup age-only sweep.
5. A crash may leave artifacts behind. Manual cleanup requires owner review and confirmation
   that no active session needs the exact artifacts. There is no blanket recursive-delete recipe.
6. Report `Cleanup: done`, or name retained artifacts and failed deletions with their reasons.

## Safe deletion

- Delete only run-created temporary artifacts under the validated binding.
- Never delete user files, versioned artifacts, worktrees or durable project content.
  Never delete another session's temporary files.
- Never follow a symlink during cleanup or delete through an empty or unset root.
- Do not write secrets to scratch. If an owned temporary file contains a secret, delete it
  without printing its contents.
- If an artifact must outlive the task, name the exact artifact and explain why it remains.

## Standalone tooling and test fixtures

Standalone tooling and test fixtures retain their own OS-temp allocation when no exported
binding is available. These isolated allocations are not a fallback for plugin runtime scratch
or automatic effort. Keep fixture repositories outside the source repository, use unique owned
directories and delete only artifacts created by the tool or test.
