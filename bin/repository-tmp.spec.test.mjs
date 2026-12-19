/**
 * Repository scratch must use the intended Git worktree, never ambient temp or Git bindings.
 * Real repositories make root discovery and effective ignore rules observable without mocks.
 * @module repository-tmp.spec.test
 */
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, relative } from "node:path"
import { describe, it } from "node:test"
import * as scratch from "./lib/tmp-hygiene.mjs"

/** Check exports per case, so one missing new API cannot prevent unrelated cases from loading. */
function api(name) {
  assert.equal(typeof scratch[name], "function", `${name} must be available`)
  return scratch[name]
}

/** Fixture Git commands must not inherit repository, index or configuration redirects. */
function git(cwd, args, expected = 0) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^git_/i.test(key)))
  const result = spawnSync("git", args, { cwd, env, encoding: "utf8", timeout: 10000, maxBuffer: 1024 * 1024 })
  assert.ifError(result.error)
  assert.equal(result.status, expected, result.stderr)
  return result.stdout
}

/** Allocate only an owned external tree; each test removes its own repositories and worktrees. */
function fixture(t) {
  const base = mkdtempSync(join(process.env.CODEOPS_TMPDIR || tmpdir(), "repository-tmp-spec-"))
  t.after(() => rmSync(base, { recursive: true, force: true }))
  const repositoryRoot = join(base, "repository café")
  mkdirSync(repositoryRoot)
  git(repositoryRoot, ["init", "--quiet"])
  return { base, repositoryRoot: realpathSync(repositoryRoot) }
}

/** Scope hostile ambient values and CWD to one synchronous call, asserting parent preservation. */
function ambient(values, cwd, run) {
  const previous = { ...process.env }
  const previousCwd = process.cwd()
  try {
    Object.assign(process.env, values)
    if (cwd) process.chdir(cwd)
    const expected = { ...process.env }
    try { return run() } finally { assert.deepEqual({ ...process.env }, expected) }
  } finally {
    process.chdir(previousCwd)
    for (const key of Object.keys(process.env)) if (!(key in previous)) delete process.env[key]
    Object.assign(process.env, previous)
  }
}

/** Assert effective Git exclusion for the directory, metadata, state and trace, even before writes. */
function ignored(repositoryRoot, runtime) {
  for (const path of [runtime, join(runtime, "reasoning-effort.json"), join(runtime, "reasoning-effort-trace.jsonl"),
    join(repositoryRoot, "codeops", "tmp", ".gitignore")]) {
    git(repositoryRoot, ["check-ignore", "--quiet", "--no-index", "--", relative(repositoryRoot, path)])
  }
  assert.equal(git(repositoryRoot, ["status", "--porcelain", "--untracked-files=all", "--", "codeops/tmp"]), "")
}

describe("repository-local scratch context", () => {
  it("should resolve roots and nested locations independently for separate repositories and linked worktrees", (t) => {
    const f = fixture(t)
    const other = join(f.base, "other repository")
    mkdirSync(other)
    git(other, ["init", "--quiet"])
    git(f.repositoryRoot, ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
      "-c", "commit.gpgSign=false", "-c", `core.hooksPath=${f.base}`,
      "commit", "--quiet", "--allow-empty", "-m", "fixture"])
    const worktree = join(f.base, "linked worktree")
    git(f.repositoryRoot, ["worktree", "add", "--quiet", "-b", "fixture-linked", worktree])
    assert.ok(lstatSync(join(worktree, ".git")).isFile(), "linked worktree must use real Git metadata")
    ambient({ GIT_DIR: join(other, ".git"), GIT_WORK_TREE: other, GIT_COMMON_DIR: join(other, ".git") },
      f.base, () => {
        for (const root of [f.repositoryRoot, realpathSync(other), realpathSync(worktree)]) {
          const nested = join(root, "nested", "directory")
          mkdirSync(nested, { recursive: true })
          assert.equal(api("resolveRepositoryRoot")(root), root)
          assert.equal(api("resolveRepositoryRoot")(nested), root)
          assert.equal(api("codeopsTmpRoot")({ repositoryRoot: root }), join(root, "codeops", "tmp"))
          const expected = join(root, "codeops", "tmp", "ses_exact-123")
          assert.equal(api("sessionTmpDir")("ses_exact-123", { repositoryRoot: root }), expected)
          assert.equal(api("ensureSessionTmpDir")("ses_exact-123", { repositoryRoot: root }), expected)
          assert.equal(api("validateSessionTmpDir")("ses_exact-123", { repositoryRoot: root }), expected)
        }
      })
    assert.equal(existsSync(join(f.repositoryRoot, ".git", "codeops")), false)
  })

  it("should canonicalise a checkout reached through a user alias", (t) => {
    const f = fixture(t)
    const alias = join(f.base, "checkout alias")
    try { symlinkSync(f.repositoryRoot, alias, "dir") } catch (error) {
      if (["EPERM", "EACCES", "ENOSYS", "ENOTSUP", "EOPNOTSUPP"].includes(error.code)) {
        return t.skip(`directory links unavailable: ${error.code}`)
      }
      throw error
    }
    assert.equal(api("resolveRepositoryRoot")(alias), f.repositoryRoot)
  })

  it("should reject missing and invalid context without consulting CWD, ambient temp or inherited scratch", (t) => {
    const f = fixture(t)
    // Repository scratch lives inside a checkout, so the unrelated directory
    // comes from the OS temp directory instead.
    const outside = join(mkdtempSync(join(tmpdir(), "repository-tmp-outside-")), "unrelated server")
    t.after(() => rmSync(dirname(outside), { recursive: true, force: true }))
    mkdirSync(outside)
    const file = join(outside, "file")
    writeFileSync(file, "not a repository")
    ambient({ TMPDIR: outside, TMP: outside, TEMP: outside, CODEOPS_TMPDIR: outside }, outside, () => {
      const discover = api("resolveRepositoryRoot")
      for (const input of [undefined, null, "", 7, outside, file, join(outside, "missing")]) {
        assert.equal(discover(input), undefined, `unavailable root: ${String(input)}`)
      }
      const contexts = [undefined, null, {}, { repositoryRoot: "" }, { repositoryRoot: null },
        { repositoryRoot: 7 }, { repositoryRoot: outside }, { repositoryRoot: file },
        { repositoryRoot: join(outside, "missing") }, f.base, f.repositoryRoot]
      const rootPath = api("codeopsTmpRoot")
      for (const context of contexts) {
        assert.throws(() => rootPath(context))
        for (const name of ["sessionTmpDir", "ensureSessionTmpDir", "validateSessionTmpDir"]) {
          const call = api(name)
          assert.throws(() => call("ses_no_fallback", context), `${name} requires a real repository context`)
        }
      }
    })
    ambient({}, f.repositoryRoot, () => assert.equal(api("resolveRepositoryRoot")(), undefined))
    assert.deepEqual(readdirSync(outside), ["file"], "invalid input must not provision fallback scratch")
    assert.equal(existsSync(join(f.repositoryRoot, "codeops")), false)
  })

  it("should use explicit repository context despite unrelated CWD, ambient temp and inherited scratch", (t) => {
    const f = fixture(t)
    const outside = join(f.base, "unrelated")
    mkdirSync(outside)
    ambient({ TMPDIR: outside, TMP: outside, TEMP: outside, CODEOPS_TMPDIR: outside }, outside, () => {
      const expected = join(f.repositoryRoot, "codeops", "tmp", "ses_explicit")
      assert.equal(api("ensureSessionTmpDir")("ses_explicit", f), expected)
      assert.equal(api("validateSessionTmpDir")("ses_explicit", f), expected)
    })
    assert.deepEqual(readdirSync(outside), [])
    assert.equal(existsSync(join(f.repositoryRoot, ".gitignore")), false)
  })

  it("should reject scratch when Git validation is unavailable instead of using an alternate root", (t) => {
    const f = fixture(t)
    const empty = join(f.base, "empty executable path")
    mkdirSync(empty)
    ambient({ PATH: empty, TMPDIR: empty, TMP: empty, TEMP: empty, CODEOPS_TMPDIR: empty }, empty, () => {
      assert.equal(api("resolveRepositoryRoot")(f.repositoryRoot), undefined)
      const rootPath = api("codeopsTmpRoot")
      assert.throws(() => rootPath(f))
      for (const name of ["sessionTmpDir", "ensureSessionTmpDir", "validateSessionTmpDir"]) {
        const call = api(name)
        assert.throws(() => call("ses_no_git", f))
      }
    })
    assert.equal(existsSync(join(f.repositoryRoot, "codeops")), false)
    assert.deepEqual(readdirSync(empty), [])
  })

  it("should validate an existing runtime without creating missing parents or directories", (t) => {
    const f = fixture(t)
    const validate = api("validateSessionTmpDir")
    assert.throws(() => validate("ses_missing", f))
    assert.equal(existsSync(join(f.repositoryRoot, "codeops")), false)
    const runtime = api("ensureSessionTmpDir")("ses_ready", f)
    assert.equal(validate("ses_ready", f), runtime)
    const before = readdirSync(dirname(runtime)).sort()
    assert.throws(() => validate("ses_missing", f))
    assert.deepEqual(readdirSync(dirname(runtime)).sort(), before)
  })

  it("should ignore inherited foreign Git roots without changing the parent environment", (t) => {
    const f = fixture(t)
    const foreign = join(f.base, "foreign")
    mkdirSync(foreign)
    git(foreign, ["init", "--quiet"])
    const nested = join(f.repositoryRoot, "nested")
    mkdirSync(nested)
    ambient({ GIT_DIR: join(foreign, ".git"), GIT_WORK_TREE: foreign, GIT_COMMON_DIR: join(foreign, ".git") },
      foreign, () => {
        assert.equal(api("resolveRepositoryRoot")(nested), f.repositoryRoot)
        const runtime = api("ensureSessionTmpDir")("ses_foreign_env", f)
        assert.equal(runtime, join(f.repositoryRoot, "codeops", "tmp", "ses_foreign_env"))
        assert.equal(api("validateSessionTmpDir")("ses_foreign_env", f), runtime)
      })
    assert.deepEqual(readdirSync(foreign), [".git"])
  })

  for (const channel of ["parameters", "count", "global", "system", "malformed", "mixed-case", "ceiling"]) {
    it(`should filter inherited Git ${channel} overrides for root, index and ignore queries`, (t) => {
      const f = fixture(t)
      const foreign = join(f.base, "foreign")
      mkdirSync(foreign)
      const config = join(f.base, "hostile.gitconfig")
      writeFileSync(config, `[core]\n bare = true\n worktree = "${foreign}"\n`)
      const channels = {
        parameters: { GIT_CONFIG_PARAMETERS: `'core.bare=true' 'core.worktree=${foreign}'` },
        count: { GIT_CONFIG_COUNT: "2", GIT_CONFIG_KEY_0: "core.bare", GIT_CONFIG_VALUE_0: "true",
          GIT_CONFIG_KEY_1: "core.worktree", GIT_CONFIG_VALUE_1: foreign },
        global: { GIT_CONFIG_GLOBAL: config }, system: { GIT_CONFIG_SYSTEM: config },
        malformed: { GIT_CONFIG_COUNT: "not-an-integer", GIT_CONFIG_PARAMETERS: "unterminated '" },
        "mixed-case": { gIt_DiR: foreign, git_CONFIG_COUNT: "invalid", GiT_CONFIG_GLOBAL: config },
        ceiling: { GIT_CEILING_DIRECTORIES: f.repositoryRoot },
      }
      const nested = join(f.repositoryRoot, "nested")
      mkdirSync(nested)
      ambient(channels[channel], foreign, () => {
        assert.equal(api("resolveRepositoryRoot")(nested), f.repositoryRoot)
        const runtime = api("ensureSessionTmpDir")("ses_config", f)
        assert.equal(runtime, join(f.repositoryRoot, "codeops", "tmp", "ses_config"))
        assert.equal(api("validateSessionTmpDir")("ses_config", f), runtime)
      })
      assert.equal(readFileSync(join(f.repositoryRoot, "codeops", "tmp", ".gitignore"), "utf8"), "*\n")
      ignored(f.repositoryRoot, join(f.repositoryRoot, "codeops", "tmp", "ses_config"))
      assert.deepEqual(readdirSync(foreign), [])
    })
  }
})

describe("narrow effective Git exclusion", () => {
  it("should provision only local persistent ignore metadata and leave other artifacts trackable", (t) => {
    const f = fixture(t)
    const rootIgnore = join(f.repositoryRoot, ".gitignore")
    writeFileSync(rootIgnore, "unrelated.log\n")
    git(f.repositoryRoot, ["add", ".gitignore"])
    const indexBefore = git(f.repositoryRoot, ["ls-files", "--stage"])
    const runtime = api("ensureSessionTmpDir")("ses_fresh", f)
    assert.equal(runtime, join(f.repositoryRoot, "codeops", "tmp", "ses_fresh"))
    assert.ok(lstatSync(runtime).isDirectory())
    const metadata = join(dirname(runtime), ".gitignore")
    assert.equal(readFileSync(metadata, "utf8"), "*\n")
    const before = lstatSync(metadata)
    assert.equal(api("ensureSessionTmpDir")("ses_fresh", f), runtime)
    const after = lstatSync(metadata)
    assert.equal(after.ino, before.ino, "repeat provisioning must not replace ignore metadata")
    assert.equal(after.mtimeMs, before.mtimeMs, "repeat provisioning must not rewrite ignore metadata")
    assert.equal(readFileSync(rootIgnore, "utf8"), "unrelated.log\n")
    assert.equal(git(f.repositoryRoot, ["ls-files", "--stage"]), indexBefore)
    ignored(f.repositoryRoot, runtime)
    writeFileSync(join(runtime, "owned.log"), "temporary")
    rmSync(join(runtime, "owned.log"))
    assert.equal(readFileSync(metadata, "utf8"), "*\n", "ordinary artifact cleanup must preserve metadata")
    const artifact = join(f.repositoryRoot, "codeops", "requirements.md")
    writeFileSync(artifact, "durable artifact\n")
    git(f.repositoryRoot, ["check-ignore", "--quiet", "--", "codeops/requirements.md"], 1)
    assert.equal(git(f.repositoryRoot, ["ls-files", "--others", "--exclude-standard", "--",
      "codeops/requirements.md"]).trim(), "codeops/requirements.md")
  })

  for (const source of ["root", "local", "disk-config"]) {
    it(`should reuse an effective ${source} ignore rule without creating or rewriting another rule`, (t) => {
      const f = fixture(t)
      const tmp = join(f.repositoryRoot, "codeops", "tmp")
      let ignorePath = join(f.repositoryRoot, ".gitignore")
      let rule = "/codeops/tmp/\n"
      if (source === "local") {
        mkdirSync(tmp, { recursive: true })
        ignorePath = join(tmp, ".gitignore")
        rule = "# existing owner rule\n*\n"
      } else if (source === "disk-config") {
        ignorePath = join(f.base, "ordinary excludes")
        git(f.repositoryRoot, ["config", "--local", "core.excludesFile", ignorePath])
      }
      writeFileSync(ignorePath, rule)
      const before = lstatSync(ignorePath)
      const runtime = api("ensureSessionTmpDir")("ses_existing", f)
      assert.equal(api("ensureSessionTmpDir")("ses_existing", f), runtime)
      assert.equal(readFileSync(ignorePath, "utf8"), rule)
      assert.equal(lstatSync(ignorePath).mtimeMs, before.mtimeMs)
      assert.equal(existsSync(join(tmp, ".gitignore")), source === "local")
      ignored(f.repositoryRoot, runtime)
    })
  }
})
