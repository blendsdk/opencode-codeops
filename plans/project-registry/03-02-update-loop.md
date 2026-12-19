# Update Loop: Project Registry

> **Document**: 03-02-update-loop.md
> **Parent**: [Index](00-index.md)

## Overview

`bin/lib/project-loop.mjs` exports `runProjectLoop(options)`; `bin/index.mjs` calls it after a
successful top-level `install`/`update`; `bin/lib/upgrade.mjs` drives it through the new version's
global install (AR-12, AR-14, AR-23).

## `runProjectLoop` (AR-7, AR-8, AR-12, AR-13, AR-16, AR-19, AR-20)

```js
/**
 * @param {object} options
 * @param {string} options.home              Home directory holding ~/.codeops.
 * @param {string} options.version           Running package version.
 * @param {boolean} options.allProjects      --all-projects given.
 * @param {boolean} options.dryRun           --dry-run given.
 * @param {boolean} options.interactive      stdin and stdout are terminals.
 * @param {(question: string) => Promise<string>} options.ask   Reads one answer line.
 * @param {(line: string) => void} options.log
 * @param {(root: string, dryRun: boolean) => {status: number, output: string}} [options.installProject]
 * @returns {Promise<{failed: number}>}
 */
export async function runProjectLoop(options)
```

1. Read the registry. Failed read → log
   `warning: cannot read <registry path>: <reason>; registered projects were not updated`, return
   `{ failed: 0 }` (the file is left untouched). Empty → log
   `Projects: none registered — run npx opencode-codeops register-projects --scan-folder <folder>`.
2. Classify every entry in path order:
   - `folderState` missing → `removed <path> (missing)` (queued removal);
   - unreachable → `skipped <path> (unreachable: <code>)`;
   - re-validation fails (realpath changed, not a Git top level, not a main worktree, not a CodeOps
     project, or `.opencode`/`.opencode/skills`/`.opencode/agents` is a symlink) →
     `skipped <path> (<reason>)`;
   - no installer marker → `current <path> (global scope)`;
   - any direct entry of `.opencode/skills` or `.opencode/agents` is a symlink →
     `skipped <path> (link install)`;
   - marker version equal to `version` → `current <path>`; newer → `skipped <path> (newer: x.y.z)`;
     older or no version → candidate `(<from|unknown> → <version>)`.
   Version order: numeric `major.minor.patch`; a pre-release sorts before its release; pre-release
   identifiers compare as strings.
3. Candidates:
   - `dryRun` → `[dry-run] would update <path> (<from> → <to>)` each;
   - `allProjects` → proceed;
   - `interactive` → ask
     `Update N registered projects? This writes into each project's .opencode/ folder. [Y/n] `;
     empty, `y` or `yes` (any case) proceeds; anything else marks each candidate
     `skipped <path> (declined)`;
   - otherwise → `behind <path> (<from> → <to>)` each, then
     `Projects: N need an update — re-run with --all-projects`; no installs.
4. Proceeding: for each candidate call `installProject(root, false)`. Default implementation:
   `spawnSync(process.execPath, [<package>/bin/index.mjs, "install", "--project", "--no-plugin"],
   { cwd: root, env: { ...process.env, CODEOPS_PROJECT_LOOP: "off" }, encoding: "utf8" })`.
   Status 0 → `updated <path> (<from> → <to>)`; otherwise `failed <path> (exit <code>)` followed by
   the last 20 output lines indented by two spaces.
5. Summary: `Projects: U updated, C current, S skipped, F failed, R removed` (step 3's
   non-interactive branch prints its own line instead).
6. Unless `dryRun`, write back through `updateRegistry`: remove the queued missing entries and set
   `lastSeen` for entries classified present. A write failure logs
   `warning: cannot update <registry path>: <reason>`.
7. Return `{ failed: F }`.

## `bin/index.mjs` changes (AR-12, AR-20, AR-21, AR-24)

- `--all-projects` is removed from the arguments forwarded to the installers.
- After `runCombined("install", …)` returns 0 for `install`/`update`/bare options:
  1. when the scope is `project`, not `--dry-run` and not guarded: `registerProject` for the
     current project (03-01 §Top-level project install registration);
  2. unless `process.env.CODEOPS_PROJECT_LOOP === "off"`: `runProjectLoop({ home: io.home ??
     homedir(), version, allProjects, dryRun, interactive: io.interactive ?? (stdin.isTTY &&
     stdout.isTTY), ask: io.ask ?? <`node:readline/promises` question>, log: console.log,
     installProject: io.installProject })` and await it (`dispatch` is already async);
  3. exit code = `1` when `failed > 0`, else the install code.
- `status`: after the existing output, print `projects: N registered (<registry path>)`, or
  `projects: registry unreadable (<reason>)`.
- `uninstall`: unchanged.
- `register-projects` dispatches to 03-01 §`register-projects`.
- Help text gains `register-projects` with its options and `--all-projects`.

## Upgrade (AR-14, AR-21)

`upgrade()` stays synchronous and gains one input, `allProjects` (boolean). The question is asked
by `dispatch` before it calls `upgrade()`:
- `--no-project`: no registry read, no question; `upgrade` runs the global child with
  `env: { ...process.env, CODEOPS_PROJECT_LOOP: "off" }`.
- Otherwise `dispatch` reads the registry from `io.home ?? homedir()` (failure or zero entries → no
  question, `allProjects = false`). With entries: `--all-projects` → `true`; `io.interactive` →
  await `io.ask("Also update the N registered projects? [Y/n] ")` (same answer rule) → `true` on yes;
  otherwise `false`. It passes `allProjects` to `upgrade()`.
- The global child becomes `npx -y <spec> install --global` plus `--all-projects` when forwarded.
- After the child succeeds, print every child stdout line matching
  `^(updated|current|skipped|failed|removed|behind) [^(]`, or starting with `Projects:` or
  `[dry-run] would update ` — installer lines such as `skipped (not managed …)` are not echoed.
- `--dry-run` prints `[dry-run] would run: npx -y <spec> install --global [--all-projects]`.
- The existing current-project step is unchanged.

## Error Handling

| Error Case | Handling Strategy | AR Ref |
| ---------- | ----------------- | ------ |
| Primary install fails | no registration, no loop, exit as today | AR-12 |
| Registry unreadable | warning, loop skipped, file untouched, exit unchanged | AR-17 |
| Project install fails | `failed` line + tail, continue, exit 1 at the end | AR-20 |
| Re-validation fails | `skipped` with reason, no write | AR-16 |
| Project newer than installer | `skipped (newer)` | AR-13 |
| Registry write-back fails | warning, exit unchanged | AR-17 |

## Testing Requirements

ST cases in [07-testing-strategy.md](07-testing-strategy.md) §Update loop, §Upgrade.
