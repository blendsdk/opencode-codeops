#!/usr/bin/env node
/**
 * Update every registered CodeOps project after an install or update.
 *
 * The loop walks the project registry, drops projects whose folder is gone,
 * and refreshes the project-scope installs that are older than the running
 * version. It never downgrades a project, never writes through a symbolic
 * link, and asks once before writing into other repositories unless the user
 * passed `--all-projects`. Each project is installed by a child process of
 * this same CLI so its installer output stays out of the summary and one
 * failure cannot stop the others.
 *
 * @module lib/project-loop
 */

import { spawnSync } from "node:child_process"
import { lstatSync, readdirSync, realpathSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import {
  folderState,
  installedVersion,
  isCodeOpsProject,
  isMainWorktree,
  projectRoot,
  readRegistry,
  registryPath,
  updateRegistry,
} from "./project-registry.mjs"

/** The CLI entry point the per-project child installs run. */
const CLI = join(dirname(dirname(fileURLToPath(import.meta.url))), "index.mjs")

/** Number of output lines shown for a failed project install. */
const FAILURE_TAIL_LINES = 20

/**
 * Split a version into its numeric core and pre-release part.
 *
 * @param {string} version Version such as `5.1.0` or `5.1.0-next.1`.
 * @returns {{core: number[], pre: string}} Parsed parts.
 */
function parseVersion(version) {
  const [core, ...pre] = String(version).split("-")
  return { core: core.split(".").map((part) => Number.parseInt(part, 10) || 0), pre: pre.join("-") }
}

/**
 * Order two versions: numeric `major.minor.patch`, a pre-release before its release.
 *
 * @param {string} left First version.
 * @param {string} right Second version.
 * @returns {number} Negative when `left` is older, positive when newer, 0 when equal.
 */
export function compareVersions(left, right) {
  const a = parseVersion(left)
  const b = parseVersion(right)
  for (let index = 0; index < 3; index += 1) {
    const difference = (a.core[index] ?? 0) - (b.core[index] ?? 0)
    if (difference !== 0) return difference
  }
  if (a.pre === b.pre) return 0
  if (a.pre === "") return 1
  if (b.pre === "") return -1
  return a.pre < b.pre ? -1 : 1
}

/**
 * Keep the last lines of a failed install's output.
 *
 * @param {string} output Captured output.
 * @param {number} [count] Number of lines to keep.
 * @returns {string[]} Trailing non-empty lines.
 */
export function failureTail(output, count = FAILURE_TAIL_LINES) {
  return String(output ?? "")
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
    .slice(-count)
}

/**
 * Install the running version into one project as a guarded child process.
 *
 * @param {string} root Project root.
 * @param {boolean} dryRun Whether to only report what would change.
 * @returns {{status: number, output: string}} Child result.
 */
function defaultInstallProject(root, dryRun) {
  const args = [CLI, "install", "--project", "--no-plugin", ...(dryRun ? ["--dry-run"] : [])]
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    env: { ...process.env, CODEOPS_PROJECT_LOOP: "off" },
    encoding: "utf8",
  })
  return { status: result.status ?? 1, output: `${result.stdout ?? ""}${result.stderr ?? ""}` }
}

/**
 * True when a path is a symbolic link; false when it is anything else or absent.
 *
 * @param {string} path Path to inspect.
 * @returns {boolean} Whether the entry is a symbolic link.
 */
function isLink(path) {
  try {
    return lstatSync(path).isSymbolicLink()
  } catch {
    return false
  }
}

/**
 * Re-check a registered path right before anything is written into it.
 *
 * @param {string} path Registered project root.
 * @returns {string|undefined} Reason to skip it, or undefined when it is safe.
 */
function unsafeReason(path) {
  let real
  try {
    real = realpathSync.native(path)
  } catch {
    return "cannot resolve the path"
  }
  if (real !== path) return "the path now resolves elsewhere"
  for (const part of [".opencode", join(".opencode", "skills"), join(".opencode", "agents")]) {
    if (isLink(join(path, part))) return `${part} is a symbolic link`
  }
  if (projectRoot(path) !== path) return "not a Git repository root"
  if (!isMainWorktree(path)) return "linked worktree"
  if (!isCodeOpsProject(path)) return "not a CodeOps project"
  return undefined
}

/**
 * True when the managed folders hold a symbolically linked entry (a `--link` development install).
 *
 * @param {string} root Project root.
 * @returns {boolean} Whether any direct entry of `.opencode/skills` or `.opencode/agents` is a link.
 */
function isLinkInstall(root) {
  for (const folder of ["skills", "agents"]) {
    try {
      for (const entry of readdirSync(join(root, ".opencode", folder), { withFileTypes: true })) {
        if (entry.isSymbolicLink()) return true
      }
    } catch {
      // A missing folder holds no links.
    }
  }
  return false
}

/**
 * Ask a question, treating an aborted prompt (Ctrl-C or Ctrl-D) as "no".
 *
 * @param {(question: string) => Promise<string>} ask Prompt function.
 * @param {string} question Question to show.
 * @returns {Promise<string>} The answer, or `"n"` when the prompt was aborted.
 */
export async function askOrDecline(ask, question) {
  try {
    return await ask(question)
  } catch (error) {
    if (error?.name === "AbortError" || error?.code === "ABORT_ERR") return "n"
    throw error
  }
}

/**
 * True for an empty answer or yes.
 *
 * @param {string} answer Line typed by the user.
 * @returns {boolean} Whether the answer confirms.
 */
export function isYes(answer) {
  const value = String(answer ?? "").trim().toLowerCase()
  return value === "" || value === "y" || value === "yes"
}

/**
 * Update the registered projects that are behind the running version.
 *
 * @param {object} options Loop inputs.
 * @param {string} options.home Home directory holding `~/.codeops`.
 * @param {string} options.version Running package version.
 * @param {boolean} [options.allProjects] Update without asking.
 * @param {boolean} [options.dryRun] Report only; write nothing.
 * @param {boolean} [options.interactive] Whether a terminal can answer a question.
 * @param {(question: string) => Promise<string>} [options.ask] Reads one answer line.
 * @param {(line: string) => void} [options.log] Output sink.
 * @param {(root: string, dryRun: boolean) => {status: number, output: string}} [options.installProject] Per-project installer.
 * @returns {Promise<{failed: number}>} Number of projects whose install failed.
 */
export async function runProjectLoop({
  home,
  version,
  allProjects = false,
  dryRun = false,
  interactive = false,
  ask = async () => "",
  log = console.log,
  installProject = defaultInstallProject,
}) {
  const file = registryPath(home)
  const current = readRegistry(home)
  if (!current.ok) {
    log(`warning: cannot read ${file}: ${current.reason}; registered projects were not updated`)
    return { failed: 0 }
  }
  if (current.registry.projects.length === 0) {
    log("Projects: none registered — run npx opencode-codeops register-projects --scan-folder <folder>")
    return { failed: 0 }
  }

  const counts = { updated: 0, current: 0, skipped: 0, failed: 0, removed: 0 }
  const removed = new Set()
  const present = new Set()
  const candidates = []

  for (const { path } of current.registry.projects) {
    const state = folderState(path)
    if (state === "missing") {
      removed.add(path)
      counts.removed += 1
      log(`removed ${path} (missing)`)
      continue
    }
    if (state !== "present") {
      counts.skipped += 1
      log(`skipped ${path} (unreachable: ${state.slice("unreachable:".length)})`)
      continue
    }
    present.add(path)
    const reason = unsafeReason(path)
    if (reason) {
      counts.skipped += 1
      log(`skipped ${path} (${reason})`)
      continue
    }
    const marker = installedVersion(path)
    if (!marker.installed) {
      counts.current += 1
      log(`current ${path} (global scope)`)
      continue
    }
    if (isLinkInstall(path)) {
      counts.skipped += 1
      log(`skipped ${path} (link install)`)
      continue
    }
    const order = marker.version === undefined ? -1 : compareVersions(marker.version, version)
    if (order === 0) {
      counts.current += 1
      log(`current ${path}`)
    } else if (order > 0) {
      counts.skipped += 1
      log(`skipped ${path} (newer: ${marker.version})`)
    } else {
      candidates.push({ path, from: marker.version ?? "unknown" })
    }
  }

  let summary = true
  if (candidates.length > 0) {
    if (dryRun) {
      for (const { path, from } of candidates) log(`[dry-run] would update ${path} (${from} → ${version})`)
    } else {
      let proceed = allProjects
      if (!proceed && interactive) {
        const noun = candidates.length === 1 ? "project" : "projects"
        const answer = await askOrDecline(
          ask,
          `Update ${candidates.length} registered ${noun}? This writes into each project's .opencode/ folder. [Y/n] `,
        )
        proceed = isYes(answer)
        if (!proceed) {
          for (const { path } of candidates) {
            counts.skipped += 1
            log(`skipped ${path} (declined)`)
          }
        }
      } else if (!proceed) {
        for (const { path, from } of candidates) log(`behind ${path} (${from} → ${version})`)
        log(`Projects: ${candidates.length} need an update — re-run with --all-projects`)
        summary = false
      }
      if (proceed) {
        for (const { path, from } of candidates) {
          const result = installProject(path, false)
          if (result.status === 0) {
            counts.updated += 1
            log(`updated ${path} (${from} → ${version})`)
          } else {
            counts.failed += 1
            log(`failed ${path} (exit ${result.status})`)
            for (const line of failureTail(result.output)) log(`  ${line}`)
          }
        }
      }
    }
  }

  if (summary) {
    log(
      `Projects: ${counts.updated} updated, ${counts.current} current, ${counts.skipped} skipped, ` +
        `${counts.failed} failed, ${counts.removed} removed`,
    )
  }

  if (!dryRun) {
    const now = new Date().toISOString()
    const written = updateRegistry(home, (registry) => ({
      ...registry,
      projects: registry.projects
        .filter((entry) => !removed.has(entry.path))
        .map((entry) => (present.has(entry.path) ? { ...entry, lastSeen: now } : entry)),
    }))
    if (!written.ok) log(`warning: cannot update ${file}: ${written.reason}`)
  }

  return { failed: counts.failed }
}
