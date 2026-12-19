#!/usr/bin/env node
/**
 * Per-user registry of the CodeOps projects on this machine.
 *
 * The registry lets one `install`/`update` refresh every project instead of
 * only the current folder. It lives at `~/.codeops/project-registry.json` and
 * is filled by `register-projects --scan-folder`, by the plugin when a project
 * is opened, and by a project-scope install.
 *
 * The file is protected the same way other per-user CodeOps state is: it is
 * versioned, private, never followed through a symbolic link, never
 * overwritten after a failed read, and replaced atomically. Every writer
 * re-reads the file immediately before writing and applies only its own
 * change, so concurrent writers do not drop each other's entries.
 *
 * @module lib/project-registry
 */

import { spawnSync } from "node:child_process"
import {
  closeSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { homedir } from "node:os"
import { isAbsolute, join, resolve, sep } from "node:path"

/** The only registry schema this version reads and writes. */
export const REGISTRY_SCHEMA = 1

/** Default number of folder levels a scan descends below each scan folder. */
export const DEFAULT_SCAN_DEPTH = 4

/** Installer marker file written into project-scope skills and agents folders. */
const MARKER = ".opencode-codeops.json"

/** Files that make a main worktree root a CodeOps project. */
const PROJECT_MARKERS = [
  join(".opencode", "skills", MARKER),
  join(".opencode", "agents", MARKER),
  join("codeops", "codeops.json"),
  join("codeops", ".codeops.yml"),
]

/**
 * Path of the registry file inside a home directory.
 *
 * @param {string} [home] Home directory; defaults to the current user's.
 * @returns {string} Absolute registry path.
 */
export function registryPath(home = homedir()) {
  return join(home, ".codeops", "project-registry.json")
}

/**
 * Return the file type of a path without following symbolic links.
 *
 * @param {string} path Path to inspect.
 * @returns {"missing"|"symlink"|"directory"|"file"|"other"} Entry kind.
 */
function entryKind(path) {
  try {
    const stat = lstatSync(path)
    if (stat.isSymbolicLink()) return "symlink"
    if (stat.isDirectory()) return "directory"
    if (stat.isFile()) return "file"
    return "other"
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") return "missing"
    throw error
  }
}

/**
 * An empty registry.
 *
 * @returns {{schema: number, projects: object[]}} Registry with no projects.
 */
function emptyRegistry() {
  return { schema: REGISTRY_SCHEMA, projects: [] }
}

/**
 * Check that parsed JSON has the registry shape this version understands.
 *
 * @param {unknown} value Parsed file content.
 * @returns {boolean} True for a valid schema-1 registry.
 */
function isRegistry(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    value.schema === REGISTRY_SCHEMA &&
    Array.isArray(value.projects) &&
    value.projects.every((entry) => entry !== null && typeof entry === "object" && typeof entry.path === "string")
  )
}

/**
 * Read the registry.
 *
 * A missing file is an empty registry. Anything this version cannot trust —
 * invalid JSON, an unknown schema, a symbolic link, or a read error — is a
 * failure, and callers must not write after it.
 *
 * @param {string} [home] Home directory.
 * @returns {{ok: true, registry: {schema: number, projects: object[]}}|{ok: false, reason: string}} Read result.
 */
export function readRegistry(home = homedir()) {
  const file = registryPath(home)
  try {
    const folder = entryKind(join(home, ".codeops"))
    if (folder === "missing") return { ok: true, registry: emptyRegistry() }
    if (folder !== "directory") return { ok: false, reason: "the ~/.codeops folder is not a plain directory" }
    const kind = entryKind(file)
    if (kind === "missing") return { ok: true, registry: emptyRegistry() }
    if (kind !== "file") return { ok: false, reason: "the registry is not a plain file" }
    let parsed
    try {
      parsed = JSON.parse(readFileSync(file, "utf8"))
    } catch {
      return { ok: false, reason: "the registry is not valid JSON" }
    }
    if (!isRegistry(parsed)) return { ok: false, reason: "the registry has an unknown format" }
    return { ok: true, registry: parsed }
  } catch (error) {
    return { ok: false, reason: error.code ?? "unreadable" }
  }
}

/**
 * Sort projects by path and keep the first entry for each path.
 *
 * @param {object[]} projects Registry entries.
 * @returns {object[]} Normalized entries.
 */
function normalizeProjects(projects) {
  const byPath = new Map()
  for (const entry of projects) if (!byPath.has(entry.path)) byPath.set(entry.path, entry)
  return [...byPath.values()].sort((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0))
}

/**
 * Change the registry safely.
 *
 * The file is re-read here, immediately before writing, and `mutate` receives
 * that fresh copy, so a caller's change is applied on top of whatever another
 * process wrote meanwhile. The result is written to a private temporary file
 * beside the registry and renamed over it.
 *
 * @param {string} home Home directory.
 * @param {(registry: {schema: number, projects: object[]}) => {schema: number, projects: object[]}} mutate Change to apply.
 * @returns {{ok: true, registry: object}|{ok: false, reason: string}} Write result.
 */
export function updateRegistry(home, mutate) {
  const folder = join(home, ".codeops")
  try {
    const kind = entryKind(folder)
    if (kind === "missing") mkdirSync(folder, { mode: 0o700 })
    else if (kind !== "directory") return { ok: false, reason: "the ~/.codeops folder is not a plain directory" }
  } catch (error) {
    return { ok: false, reason: error.code ?? "unwritable" }
  }

  const current = readRegistry(home)
  if (!current.ok) return current
  const next = mutate(current.registry)
  const registry = { schema: REGISTRY_SCHEMA, projects: normalizeProjects(next.projects) }

  const file = registryPath(home)
  const temporary = `${file}.tmp-${process.pid}-${Math.random().toString(36).slice(2)}`
  try {
    const descriptor = openSync(temporary, "wx", 0o600)
    try {
      writeFileSync(descriptor, `${JSON.stringify(registry, null, 2)}\n`, "utf8")
    } finally {
      closeSync(descriptor)
    }
    renameSync(temporary, file)
    return { ok: true, registry }
  } catch (error) {
    rmSync(temporary, { force: true })
    return { ok: false, reason: error.code ?? "unwritable" }
  }
}

/**
 * Run one read-only Git query without inherited repository redirects.
 *
 * @param {string} cwd Directory to run in.
 * @param {string[]} args Git arguments.
 * @returns {string|undefined} Trimmed output, or undefined on failure.
 */
function git(cwd, args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)))
  const result = spawnSync("git", args, { cwd, env, encoding: "utf8", timeout: 5000 })
  if (result.error || result.status !== 0) return undefined
  return result.stdout.trim()
}

/**
 * Resolve the canonical Git top level that contains a directory.
 *
 * @param {string} directory Any directory.
 * @returns {string|undefined} Real path of the top level, or undefined outside Git.
 */
export function projectRoot(directory) {
  try {
    const top = git(directory, ["rev-parse", "--show-toplevel"])
    return top ? realpathSync.native(top) : undefined
  } catch {
    return undefined
  }
}

/**
 * Check that a root is a main worktree rather than a linked one.
 *
 * @param {string} root Git top level.
 * @returns {boolean} True when the Git directory is the common Git directory.
 */
export function isMainWorktree(root) {
  const output = git(root, ["rev-parse", "--git-dir", "--git-common-dir"])
  if (!output) return false
  const [gitDir, commonDir] = output.split(/\r?\n/)
  try {
    return realpathSync.native(resolve(root, gitDir)) === realpathSync.native(resolve(root, commonDir))
  } catch {
    return false
  }
}

/**
 * Check whether any CodeOps marker file exists directly in a root.
 *
 * @param {string} root Candidate root.
 * @returns {boolean} True when a marker is a regular file.
 */
function hasProjectMarker(root) {
  return PROJECT_MARKERS.some((marker) => {
    try {
      return entryKind(join(root, marker)) === "file"
    } catch {
      return false
    }
  })
}

/**
 * Decide whether a folder is a CodeOps project root.
 *
 * A project is a main Git worktree root that holds a CodeOps installer marker
 * or a `codeops/` configuration file. A bare `.opencode/` folder belongs to
 * OpenCode itself and does not count.
 *
 * @param {string} root Candidate folder.
 * @returns {boolean} True for a CodeOps project root.
 */
export function isCodeOpsProject(root) {
  if (!hasProjectMarker(root)) return false
  const top = projectRoot(root)
  if (top === undefined) return false
  let real
  try {
    real = realpathSync.native(root)
  } catch {
    return false
  }
  return top === real && isMainWorktree(top)
}

/**
 * Read the CodeOps version installed into a project's own `.opencode/`.
 *
 * @param {string} root Project root.
 * @returns {{installed: boolean, version: string|undefined}} Whether a marker exists and its version.
 */
export function installedVersion(root) {
  for (const folder of ["skills", "agents"]) {
    const file = join(root, ".opencode", folder, MARKER)
    try {
      if (entryKind(file) !== "file") continue
      const marker = JSON.parse(readFileSync(file, "utf8"))
      return { installed: true, version: typeof marker.version === "string" ? marker.version : undefined }
    } catch {
      return { installed: true, version: undefined }
    }
  }
  return { installed: false, version: undefined }
}

/**
 * Check whether a path is a folder or lies inside it, by whole path segments.
 *
 * @param {string} folder Containing folder.
 * @param {string} path Candidate path.
 * @returns {boolean} True when `path` is `folder` or below it.
 */
export function contains(folder, path) {
  const base = folder.endsWith(sep) ? folder.slice(0, -1) : folder
  return path === base || path.startsWith(base + sep)
}

/**
 * Classify whether a registered folder still exists.
 *
 * Only a folder that is really gone counts as missing; a folder that cannot be
 * reached right now (permissions, I/O errors) is kept.
 *
 * @param {string} path Registered path.
 * @returns {string} `present`, `missing`, or `unreachable:<code>`.
 */
export function folderState(path) {
  try {
    lstatSync(path)
    return "present"
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") return "missing"
    return `unreachable:${error.code ?? "unknown"}`
  }
}

/**
 * Canonicalize a folder given on the command line.
 *
 * @param {string} folder Folder as typed.
 * @returns {{path: string, state: string}} Real path when it resolves, else the absolute path, with
 *   `present`, `missing`, or `unreachable:<code>`.
 */
function canonicalFolder(folder) {
  const absolute = resolve(folder)
  try {
    return { path: realpathSync.native(absolute), state: "present" }
  } catch (error) {
    const missing = error.code === "ENOENT" || error.code === "ENOTDIR"
    return { path: absolute, state: missing ? "missing" : `unreachable:${error.code ?? "unknown"}` }
  }
}

/**
 * Find CodeOps projects below scan folders.
 *
 * The walk is breadth-first and bounded by `depth`, never follows symbolic
 * links, skips `node_modules` and hidden folders, and keeps descending below a
 * project so nested projects are found. Folders that cannot be read are
 * counted and skipped.
 *
 * @param {string[]} folders Scan folders.
 * @param {{depth?: number}} [options] Scan options.
 * @returns {{projects: string[], missingFolders: string[], unreachableFolders: string[], unreadable: number, scanned: string[]}} Scan result.
 */
export function scanFolders(folders, { depth = DEFAULT_SCAN_DEPTH } = {}) {
  const projects = new Set()
  const missingFolders = []
  const unreachableFolders = []
  const scanned = []
  let unreadable = 0

  for (const folder of folders) {
    const canonical = canonicalFolder(folder)
    scanned.push(canonical.path)
    if (canonical.state === "missing") {
      missingFolders.push(canonical.path)
      continue
    }
    if (canonical.state !== "present") {
      unreachableFolders.push(`${canonical.path} (${canonical.state.slice("unreachable:".length)})`)
      continue
    }
    let level = [canonical.path]
    for (let current = 0; current <= depth && level.length > 0; current += 1) {
      const nextLevel = []
      for (const directory of level) {
        let hasGit = false
        try {
          hasGit = entryKind(join(directory, ".git")) !== "missing"
        } catch {
          // An unreadable folder is counted below when listing it fails.
        }
        if (hasGit && isCodeOpsProject(directory)) projects.add(directory)
        if (current === depth) continue
        let entries
        try {
          entries = readdirSync(directory, { withFileTypes: true })
        } catch {
          unreadable += 1
          continue
        }
        for (const entry of entries) {
          if (!entry.isDirectory()) continue
          if (entry.name === "node_modules" || entry.name.startsWith(".")) continue
          nextLevel.push(join(directory, entry.name))
        }
      }
      level = nextLevel
    }
  }

  return { projects: [...projects].sort(), missingFolders, unreachableFolders, unreadable, scanned }
}

/**
 * Add one project to the registry when it qualifies and is not listed yet.
 *
 * Used by the plugin when a folder is opened and by project-scope installs.
 * It never removes entries, never writes when nothing changes, and never
 * throws.
 *
 * @param {string|undefined} root Project root.
 * @param {{home?: string}} [options] Registry location.
 * @returns {boolean} True when the project was added.
 */
export function registerProject(root, { home = homedir() } = {}) {
  try {
    if (typeof root !== "string" || !isAbsolute(root)) return false
    const real = realpathSync.native(root)
    const current = readRegistry(home)
    if (!current.ok) return false
    if (current.registry.projects.some((entry) => entry.path === real)) return false
    if (!isCodeOpsProject(real)) return false
    const now = new Date().toISOString()
    const result = updateRegistry(home, (registry) => ({
      ...registry,
      projects: [...registry.projects, { path: real, registeredAt: now, lastSeen: now }],
    }))
    return result.ok
  } catch {
    return false
  }
}

/** Usage text for `register-projects`. */
export const REGISTER_USAGE = `Usage: opencode-codeops register-projects [--scan-folder <folder>]... [--depth <n>] [--dry-run]

  --scan-folder <folder>  Find CodeOps projects below a folder (repeatable). Projects
                          found are added; registered projects below it that are gone
                          or no longer CodeOps projects are removed.
  --depth <n>             Folder levels to search below each scan folder (1-10, default 4)
  --dry-run               Show the changes without writing the registry

Without --scan-folder, the registered projects are listed and missing ones removed.`

/**
 * Parse `register-projects` options.
 *
 * @param {string[]} args Arguments after the command.
 * @returns {{folders: string[], depth: number, dryRun: boolean}|{error: string}} Options or a usage error.
 */
function parseRegisterArgs(args) {
  const folders = []
  let depth = DEFAULT_SCAN_DEPTH
  let dryRun = false
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === "--dry-run") {
      dryRun = true
    } else if (arg === "--scan-folder") {
      const value = args[index + 1]
      if (value === undefined || value.startsWith("--")) return { error: "--scan-folder needs a folder" }
      folders.push(value)
      index += 1
    } else if (arg === "--depth") {
      const value = Number(args[index + 1])
      if (!Number.isInteger(value) || value < 1 || value > 10) return { error: "--depth must be an integer from 1 to 10" }
      depth = value
      index += 1
    } else {
      return { error: `unknown option '${arg}'` }
    }
  }
  return { folders, depth, dryRun }
}

/**
 * Run `register-projects`: scan folders into the registry, or list and prune it.
 *
 * @param {string[]} args Arguments after the command.
 * @param {{home?: string, log?: (line: string) => void, error?: (line: string) => void}} [io] Environment.
 * @returns {number} Exit code: 0 success, 1 registry problem, 2 usage error.
 */
export function registerProjectsCommand(args, { home = homedir(), log = console.log, error = console.error } = {}) {
  const options = parseRegisterArgs(args)
  if ("error" in options) {
    error(`error: ${options.error}`)
    error(REGISTER_USAGE)
    return 2
  }

  const file = registryPath(home)
  const current = readRegistry(home)
  if (!current.ok) {
    error(`error: cannot read ${file}: ${current.reason}`)
    return 1
  }

  const prefix = options.dryRun ? "[dry-run] " : ""
  const say = (line) => log(`${prefix}${line}`)
  const existing = current.registry.projects.map((entry) => entry.path)
  const removed = new Set()
  const added = []
  let seen = new Set()

  if (options.folders.length === 0) {
    for (const path of existing) {
      say(path)
      if (folderState(path) === "missing") removed.add(path)
    }
  } else {
    const scan = scanFolders(options.folders, { depth: options.depth })
    const found = new Set(scan.projects)
    seen = found
    for (const path of existing) {
      if (found.has(path)) continue
      // A project the scan did not reach (too deep, hidden, unreadable) is kept;
      // only a folder that is gone, or no longer a CodeOps project, is removed.
      const state = folderState(path)
      const underScan = scan.scanned.some((folder) => contains(folder, path))
      if (state === "missing" || (underScan && state === "present" && !isCodeOpsProject(path))) removed.add(path)
    }
    for (const path of scan.projects) if (!existing.includes(path)) added.push(path)
    for (const folder of scan.missingFolders) say(`note: folder not found: ${folder}`)
    for (const folder of scan.unreachableFolders) say(`note: folder unreachable: ${folder}`)
    if (scan.unreadable > 0) say(`note: ${scan.unreadable} unreadable folders skipped`)
  }

  for (const path of added) say(`added ${path}`)
  for (const path of removed) say(`removed ${path}`)
  const kept = existing.length - removed.size
  say(`Registry: ${added.length} added, ${kept} kept, ${removed.size} removed, ${kept + added.length} total`)

  if (options.dryRun || (added.length === 0 && removed.size === 0 && options.folders.length === 0)) return 0

  const now = new Date().toISOString()
  const result = updateRegistry(home, (registry) => ({
    ...registry,
    projects: [
      ...registry.projects
        .filter((entry) => !removed.has(entry.path))
        .map((entry) => (seen.has(entry.path) ? { ...entry, lastSeen: now } : entry)),
      ...added.map((path) => ({ path, registeredAt: now, lastSeen: now })),
    ],
  }))
  if (!result.ok) {
    error(`error: cannot update ${file}: ${result.reason}`)
    return 1
  }
  return 0
}
