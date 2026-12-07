#!/usr/bin/env node
/**
 * Repository-bound scratch paths, effective Git exclusion and conservative readiness checks.
 * Runtime directories are shared storage, never candidates for age-based deletion.
 * @module lib/tmp-hygiene
 */
import { spawnSync } from "node:child_process"
import {
  accessSync, closeSync, constants, lstatSync, mkdirSync, openSync, realpathSync, writeFileSync,
} from "node:fs"
import { isAbsolute, join, relative, sep } from "node:path"

/** Directory identities established by this process; never adopt a pre-existing runtime. */
const createdRuntimes = new Map()
/** Only portable single components are accepted; invalid identifiers are not rewritten. */
const RUNTIME_PATTERN = /^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,127}$/

/** Raise a content-free, stable failure code for the plugin's deduplicated diagnostics. */
function unavailable(code) {
  throw Object.assign(new Error("Repository scratch is unavailable."), { code })
}

/**
 * Run a bounded Git query without ambient repository, index or configuration overrides.
 * Ordinary disk configuration and all non-Git environment keys remain intact.
 */
function git(directory, args, discardOutput = false) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)))
  return spawnSync("git", args, {
    cwd: directory, env, encoding: "utf8", timeout: 5000, maxBuffer: 64 * 1024,
    stdio: discardOutput ? ["ignore", "ignore", "ignore"] : ["ignore", "pipe", "ignore"],
  })
}

/**
 * Discover the canonical worktree root from an explicit directory, including linked worktrees.
 * @param {string} directory - Host location, never an implicit process CWD.
 * @returns {string|undefined} Canonical root, or undefined when Git cannot validate it.
 * @example resolveRepositoryRoot("/workspace/project/src")
 */
export function resolveRepositoryRoot(directory) {
  if (typeof directory !== "string" || directory.length === 0 || directory.includes("\0")) return undefined
  try {
    const cwd = realpathSync(directory)
    if (!lstatSync(cwd).isDirectory()) return undefined
    const result = git(cwd, ["rev-parse", "--show-toplevel"])
    if (result.error || result.status !== 0 || !result.stdout) return undefined
    const root = realpathSync(result.stdout.replace(/\r?\n$/, ""))
    const child = relative(root, cwd)
    if (isAbsolute(child) || child === ".." || child.startsWith(`..${sep}`)) return undefined
    return lstatSync(root).isDirectory() ? root : undefined
  } catch {
    return undefined
  }
}

/** Validate named repository authority rather than reinterpret an old positional temp base. */
function repositoryRoot(context) {
  if (!context || typeof context !== "object" || Array.isArray(context)) unavailable("INVALID_CONTEXT")
  const root = resolveRepositoryRoot(context.repositoryRoot)
  if (root === undefined) unavailable("REPOSITORY_UNAVAILABLE")
  return root
}

/** Inspect one descendant without following links; missing optional paths are harmless. */
function safeEntry(path, directory, required = false) {
  let info
  try {
    info = lstatSync(path)
  } catch (error) {
    if (error.code === "ENOENT" && !required) return undefined
    throw error
  }
  if (info.isSymbolicLink() || (directory ? !info.isDirectory() : !info.isFile())) {
    unavailable("UNSAFE_PATH")
  }
  return info
}

/**
 * Validate a runtime identifier without sanitising it into another runtime's name.
 * @param {string} runtimeID - One nonempty, portable path component.
 * @returns {string} The unchanged identifier.
 * @throws {Error} If the identifier is missing or unsafe.
 * @example sanitizeSessionId("runtime-123") // "runtime-123"
 */
export function sanitizeSessionId(runtimeID) {
  if (typeof runtimeID !== "string" || !RUNTIME_PATTERN.test(runtimeID)) unavailable("INVALID_RUNTIME_ID")
  return runtimeID
}

/** Check all existing ancestors and relevant file targets before performing any write. */
function paths(runtimeID, context) {
  const root = repositoryRoot(context)
  const id = sanitizeSessionId(runtimeID)
  const codeops = join(root, "codeops")
  const tmp = join(codeops, "tmp")
  const dir = join(tmp, id)
  for (const path of [codeops, tmp, dir]) safeEntry(path, true)
  for (const path of [
    join(tmp, ".gitignore"), join(dir, "reasoning-effort.json"), join(dir, "reasoning-effort-trace.jsonl"),
  ]) safeEntry(path, false)
  return { root, codeops, tmp, dir, id }
}

/** Refuse any indexed scratch, including files owned by another runtime. Never untrack it. */
function assertUntracked(root) {
  const result = git(root, ["ls-files", "--error-unmatch", "--", "codeops/tmp"], true)
  if (result.error || (result.status !== 0 && result.status !== 1)) unavailable("GIT_UNAVAILABLE")
  if (result.status === 0) unavailable("TRACKED_SCRATCH")
}

/** Verify effective exclusion for directory, state, trace and persistent provisioning metadata. */
function ignored(root, id) {
  for (const path of [
    `codeops/tmp/${id}/`, `codeops/tmp/${id}/reasoning-effort.json`,
    `codeops/tmp/${id}/reasoning-effort-trace.jsonl`, "codeops/tmp/.gitignore",
  ]) {
    const result = git(root, ["check-ignore", "--quiet", "--no-index", "--", path], true)
    if (result.error || (result.status !== 0 && result.status !== 1)) unavailable("GIT_UNAVAILABLE")
    if (result.status === 1) return false
  }
  return true
}

/** Create only absent directories, preserving the modes and contents of existing parents. */
function makeDirectory(path) {
  try {
    mkdirSync(path, { mode: 0o700 })
  } catch (error) {
    if (error.code !== "EEXIST") throw error
  }
  return safeEntry(path, true, true)
}

/** Refuse a runtime replaced after this process established its directory identity. */
function assertIdentity(dir, info) {
  const established = createdRuntimes.get(dir)
  if (established && (established.dev !== info.dev || established.ino !== info.ino)) {
    unavailable("REPLACED_RUNTIME")
  }
}

/**
 * Compute this repository's scratch root; never provision or select an OS-temp fallback.
 * @param {{repositoryRoot: string}} context - Independently supplied Git repository context.
 * @returns {string} The canonical worktree's repository-local scratch root.
 * @throws {Error} On invalid context or unsafe existing ancestors.
 * @example codeopsTmpRoot({ repositoryRoot: "/workspace/project" })
 */
export function codeopsTmpRoot(context) {
  const root = repositoryRoot(context)
  const codeops = join(root, "codeops")
  const tmp = join(codeops, "tmp")
  safeEntry(codeops, true)
  safeEntry(tmp, true)
  return tmp
}

/**
 * Compute an exact runtime-child path without creating storage.
 * @param {string} runtimeID - Strict single-component runtime identifier.
 * @param {{repositoryRoot: string}} context - Independently supplied repository authority.
 * @returns {string} Absolute runtime directory.
 * @throws {Error} On invalid context, identifier or unsafe existing targets.
 */
export function sessionTmpDir(runtimeID, context) {
  return paths(runtimeID, context).dir
}

/**
 * Validate existing, writable, ignored runtime storage without provisioning anything.
 * @param {string} runtimeID - Strict runtime identifier.
 * @param {{repositoryRoot: string}} context - Independently supplied repository authority.
 * @returns {string} Exact existing runtime directory.
 * @throws {Error} On unavailable, tracked, redirected or otherwise unsafe storage.
 */
export function validateSessionTmpDir(runtimeID, context) {
  const binding = paths(runtimeID, context)
  const info = safeEntry(binding.dir, true, true)
  assertIdentity(binding.dir, info)
  accessSync(binding.dir, constants.R_OK | constants.W_OK | constants.X_OK)
  assertUntracked(binding.root)
  if (!ignored(binding.root, binding.id)) unavailable("SCRATCH_NOT_IGNORED")
  // Git queries are external calls: reject redirects or replacement that happened while they ran.
  paths(runtimeID, context)
  const current = safeEntry(binding.dir, true, true)
  if (current.dev !== info.dev || current.ino !== info.ino) unavailable("REPLACED_RUNTIME")
  assertIdentity(binding.dir, current)
  accessSync(binding.dir, constants.R_OK | constants.W_OK | constants.X_OK)
  return binding.dir
}

/**
 * Lazily provision private runtime storage only after establishing effective Git exclusion.
 * Existing root ignore rules are reused. Otherwise create scratch-local metadata exclusively.
 * @param {string} runtimeID - Strict runtime identifier, never a shared fallback.
 * @param {{repositoryRoot: string}} context - Independently supplied repository authority.
 * @returns {string} The exact ready runtime directory.
 * @throws {Error} On unsafe inputs, foreign runtime collisions, Git or filesystem failure.
 * @example ensureSessionTmpDir("runtime-123", { repositoryRoot: "/workspace/project" })
 */
export function ensureSessionTmpDir(runtimeID, context) {
  const binding = paths(runtimeID, context)
  assertUntracked(binding.root)
  const existing = safeEntry(binding.dir, true)
  if (existing && !createdRuntimes.has(binding.dir)) unavailable("FOREIGN_RUNTIME")
  if (existing) assertIdentity(binding.dir, existing)
  const excluded = ignored(binding.root, binding.id)
  const metadata = join(binding.tmp, ".gitignore")
  if (!excluded && safeEntry(metadata, false)) unavailable("IGNORE_CONFLICT")
  makeDirectory(binding.codeops)
  makeDirectory(binding.tmp)
  if (!excluded) {
    const descriptor = openSync(metadata,
      constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW ?? 0), 0o600)
    try {
      writeFileSync(descriptor, "*\n", "utf8")
    } finally {
      closeSync(descriptor)
    }
  }
  if (!ignored(binding.root, binding.id)) unavailable("SCRATCH_NOT_IGNORED")
  if (!existing) {
    // Non-recursive creation is exclusive: never adopt another process's collision.
    mkdirSync(binding.dir, { mode: 0o700 })
    createdRuntimes.set(binding.dir, safeEntry(binding.dir, true, true))
  }
  return validateSessionTmpDir(runtimeID, context)
}
