/**
 * Scratch readiness must preserve the filesystem and index when containment cannot be proved.
 * All outside targets here belong to disposable fixtures, never to the user's files.
 * @module security.repository-scratch.spec.test
 */
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  accessSync, chmodSync, constants, existsSync, lstatSync, mkdirSync, mkdtempSync,
  readFileSync, readdirSync, readlinkSync, realpathSync, rmSync, symlinkSync,
  utimesSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { describe, it } from "node:test"
import * as scratch from "../../bin/lib/tmp-hygiene.mjs"

/** Missing exports must fail the current case, not turn an expected rejection into a false pass. */
function api(name) {
  assert.equal(typeof scratch[name], "function", `${name} must be available`)
  return scratch[name]
}

/** Run actual Git against the fixture, excluding every case-insensitive inherited Git override. */
function git(cwd, args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^git_/i.test(key)))
  const result = spawnSync("git", args, { cwd, env, encoding: "utf8", timeout: 10000, maxBuffer: 1024 * 1024 })
  assert.ifError(result.error)
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}

/** Create independent owning and outside trees, with test-scoped cleanup of only this allocation. */
function fixture(t) {
  const base = mkdtempSync(join(process.env.CODEOPS_TMPDIR || tmpdir(), "scratch-security-spec-"))
  t.after(() => rmSync(base, { recursive: true, force: true }))
  const repositoryRoot = join(base, "repository")
  const outside = join(base, "repository-lookalike")
  for (const path of [repositoryRoot, outside]) mkdirSync(path)
  writeFileSync(join(outside, "keep"), "outside bytes must survive\n")
  git(repositoryRoot, ["init", "--quiet"])
  return { base, repositoryRoot: realpathSync(repositoryRoot), outside }
}

/** Write fixture content without changing the permissions of existing ancestors. */
function put(path, bytes) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, bytes)
}

/** Capture bytes, link text, modes and names without following links; ignore access times. */
function snapshot(path) {
  const stat = lstatSync(path)
  if (stat.isSymbolicLink()) return [stat.mode, "link", readlinkSync(path)]
  if (stat.isDirectory()) return [stat.mode, readdirSync(path).sort().map((name) => [name, snapshot(join(path, name))])]
  assert.ok(stat.isFile(), "fixtures contain only directories, regular files and links")
  return [stat.mode, readFileSync(path).toString("base64")]
}

/** Unsafe operations must throw before modifying fixture bytes, names, modes or the Git index. */
function rejectsUnchanged(f, name, runtimeID = "ses_runtime") {
  const call = api(name)
  const before = snapshot(f.base)
  assert.throws(() => call(runtimeID, { repositoryRoot: f.repositoryRoot }), `${name} must refuse unsafe scratch`)
  assert.deepEqual(snapshot(f.base), before, "rejection must not write, unlink, untrack or chmod")
}

/** Skip only when the platform explicitly cannot create the real link needed for this case. */
function link(t, target, path, type) {
  try { symlinkSync(target, path, type) } catch (error) {
    if (!["EPERM", "EACCES", "ENOSYS", "ENOTSUP", "EOPNOTSUPP"].includes(error.code)) throw error
    t.skip(`symlink capability unavailable: ${error.code}`)
    return false
  }
  return true
}

describe("scratch containment and index protection", () => {
  for (const component of ["codeops", "tmp", "ses_runtime"]) {
    it(`should reject a directory symlink at ${component} without touching its outside target`, (t) => {
      const f = fixture(t)
      const parts = ["codeops", "tmp", "ses_runtime"]
      const index = parts.indexOf(component)
      const path = join(f.repositoryRoot, ...parts.slice(0, index + 1))
      mkdirSync(dirname(path), { recursive: true })
      if (!link(t, f.outside, path, "dir")) return
      rejectsUnchanged(f, "ensureSessionTmpDir")
      rejectsUnchanged(f, "validateSessionTmpDir")
    })
  }

  for (const filename of [".gitignore", "reasoning-effort.json", "reasoning-effort-trace.jsonl"]) {
    for (const dangling of [false, true]) {
      it(`should reject a ${dangling ? "dangling" : "live"} ${filename} symlink without outside writes`, (t) => {
        const f = fixture(t)
        const runtime = api("ensureSessionTmpDir")("ses_runtime", f)
        const path = filename === ".gitignore" ? join(dirname(runtime), filename) : join(runtime, filename)
        if (existsSync(path)) rmSync(path)
        if (!link(t, join(f.outside, dangling ? "absent" : "keep"), path, "file")) return
        rejectsUnchanged(f, "ensureSessionTmpDir")
        rejectsUnchanged(f, "validateSessionTmpDir")
      })
    }
  }

  for (const component of ["codeops", "tmp", "ses_runtime"]) {
    it(`should preserve a regular-file collision at ${component}`, (t) => {
      const f = fixture(t)
      const parts = ["codeops", "tmp", "ses_runtime"]
      put(join(f.repositoryRoot, ...parts.slice(0, parts.indexOf(component) + 1)), "user collision\n")
      rejectsUnchanged(f, "ensureSessionTmpDir")
      rejectsUnchanged(f, "validateSessionTmpDir")
    })
  }

  for (const kind of ["incompatible file", "directory"]) {
    it(`should preserve an existing ${kind} at the scratch-local ignore path`, (t) => {
      const f = fixture(t)
      const ignore = join(f.repositoryRoot, "codeops", "tmp", ".gitignore")
      if (kind === "directory") mkdirSync(ignore, { recursive: true })
      else put(ignore, "# owned rule that does not ignore runtime files\n!*\n")
      rejectsUnchanged(f, "ensureSessionTmpDir")
      assert.equal(existsSync(join(dirname(ignore), "ses_runtime")), false)
    })
  }

  it("should refuse an existing ignore rule whose exceptions expose state and trace paths", (t) => {
    const f = fixture(t)
    put(join(f.repositoryRoot, "codeops", "tmp", ".gitignore"),
      "*\n!ses_runtime/\n!ses_runtime/*.json\n!ses_runtime/*.jsonl\n")
    rejectsUnchanged(f, "ensureSessionTmpDir")
  })

  for (const alternateIndex of [false, true]) {
    it(`should refuse indexed scratch${alternateIndex ? " despite an absent inherited alternate index" : ""} without untracking it`, (t) => {
      const f = fixture(t)
      const runtime = join(f.repositoryRoot, "codeops", "tmp", "ses_runtime")
      mkdirSync(runtime, { recursive: true })
      put(join(f.repositoryRoot, "codeops", "tmp", "ses_other", "tracked"), "tracked scratch\n")
      put(join(dirname(runtime), ".gitignore"), "*\n")
      git(f.repositoryRoot, ["add", "--force", "codeops/tmp/ses_other/tracked"])
      const index = git(f.repositoryRoot, ["ls-files", "--stage"])
      const previous = process.env.GIT_INDEX_FILE
      try {
        if (alternateIndex) process.env.GIT_INDEX_FILE = join(f.base, "absent-index")
        const parent = { ...process.env }
        rejectsUnchanged(f, "ensureSessionTmpDir")
        rejectsUnchanged(f, "validateSessionTmpDir")
        assert.deepEqual({ ...process.env }, parent)
      } finally {
        if (previous === undefined) delete process.env.GIT_INDEX_FILE
        else process.env.GIT_INDEX_FILE = previous
      }
      assert.equal(git(f.repositoryRoot, ["ls-files", "--stage"]), index)
      assert.equal(existsSync(join(f.base, "absent-index")), false)
    })
  }

  it("should reject traversal, prefix-lookalike and malformed runtime identifiers rather than sanitising them", (t) => {
    const f = fixture(t)
    const ids = [undefined, null, "", ".", "..", "../repository-lookalike", "../../repository-lookalike",
      "../tmp-lookalike/ses_runtime", "ses/a", "ses\\a", f.outside, "ses\nother", "ses\0other", " ses ", 7, {}]
    const calls = ["sessionTmpDir", "ensureSessionTmpDir", "validateSessionTmpDir"].map(api)
    const before = snapshot(f.base)
    for (const id of ids) {
      for (const call of calls) assert.throws(() => call(id, f), `unsafe identifier: ${String(id)}`)
    }
    assert.deepEqual(snapshot(f.base), before)
    assert.equal(existsSync(join(f.repositoryRoot, "codeops")), false)
  })
})

describe("scratch permissions and conservative retention", () => {
  for (const component of ["root", "codeops", "tmp", "runtime"]) {
    it(`should refuse read-only ${component} storage without a fallback or outside mutation`, (t) => {
      if (process.platform === "win32" || process.getuid?.() === 0) {
        return t.skip("POSIX permission denial requires an unprivileged user; privileged runs can bypass mode bits")
      }
      const f = fixture(t)
      const paths = { root: f.repositoryRoot, codeops: join(f.repositoryRoot, "codeops"),
        tmp: join(f.repositoryRoot, "codeops", "tmp") }
      if (component === "runtime") {
        paths.runtime = api("ensureSessionTmpDir")("ses_runtime", f)
        put(join(paths.runtime, "reasoning-effort.json"), '{"schema":1,"reasoning":"high"}\n')
      } else mkdirSync(paths[component], { recursive: true })
      const path = paths[component]
      const mode = lstatSync(path).mode & 0o777
      chmodSync(path, 0o555)
      try {
        let denied = false
        try { accessSync(path, constants.W_OK) } catch (error) {
          if (!["EACCES", "EPERM", "EROFS"].includes(error.code)) throw error
          denied = true
        }
        if (!denied) return t.skip("filesystem does not enforce the requested read-only mode for this user")
        rejectsUnchanged(f, "ensureSessionTmpDir")
        if (component === "runtime") rejectsUnchanged(f, "validateSessionTmpDir")
      } finally { chmodSync(path, mode) }
    })
  }

  it("should give new runtime directories owner-only access without chmod of existing parents or foreign content", (t) => {
    if (process.platform === "win32") return t.skip("POSIX mode assertions are not available on Windows")
    const f = fixture(t)
    const codeops = join(f.repositoryRoot, "codeops")
    const tmp = join(codeops, "tmp")
    mkdirSync(tmp, { recursive: true })
    chmodSync(codeops, 0o751)
    chmodSync(tmp, 0o750)
    put(join(tmp, ".gitignore"), "*\n")
    put(join(tmp, "user-file"), "preserve user content\n")
    chmodSync(join(tmp, "user-file"), 0o640)
    const before = [lstatSync(codeops).mode, lstatSync(tmp).mode, snapshot(join(tmp, "user-file")),
      snapshot(join(tmp, ".gitignore"))]
    const runtime = api("ensureSessionTmpDir")("ses_private", f)
    assert.equal(lstatSync(runtime).mode & 0o777, 0o700)
    // The path helper does not own state/trace creation; only inspect files it actually creates.
    for (const name of readdirSync(runtime)) {
      const stat = lstatSync(join(runtime, name))
      if (stat.isFile()) assert.equal(stat.mode & 0o777, 0o600)
    }
    assert.equal(api("ensureSessionTmpDir")("ses_private", f), runtime)
    assert.deepEqual([lstatSync(codeops).mode, lstatSync(tmp).mode, snapshot(join(tmp, "user-file")),
      snapshot(join(tmp, ".gitignore"))], before)
  })

  it("should preserve old other runtimes, user files and the current runtime during provisioning", (t) => {
    const f = fixture(t)
    const current = api("ensureSessionTmpDir")("ses_current", f)
    put(join(current, "current-owned"), "still active\n")
    const tmp = dirname(current)
    const old = join(tmp, "ses_old")
    put(join(old, "foreign-owned"), "inactivity is not proved\n")
    put(join(tmp, "unexpected-file"), "user file\n")
    const past = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000)
    utimesSync(old, past, past)
    utimesSync(current, past, past)
    const before = snapshot(tmp)
    const preserved = [old, current, join(tmp, "unexpected-file"), join(tmp, ".gitignore")]
    const contents = preserved.map(snapshot)
    assert.equal(api("ensureSessionTmpDir")("ses_current", f), current)
    assert.equal(api("validateSessionTmpDir")("ses_current", f), current)
    assert.deepEqual(snapshot(tmp), before)
    api("ensureSessionTmpDir")("ses_new", f)
    assert.deepEqual(preserved.map(snapshot), contents)
  })
})
