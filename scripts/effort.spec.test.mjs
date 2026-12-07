/**
 * Specification tests for the CodeOps reasoning-effort session CLI.
 *
 * These tests pin the observable contract of `scripts/codeops_effort.py`:
 * the `set`, `clear`, and `status` commands, the atomic write, the level
 * allowlist, and the independent repository-root path guard. Every case
 * spawns the real Python CLI against an owned temporary Git repository.
 *
 * This is the specification oracle: a failing test means the CLI is wrong,
 * never the test.
 *
 * @module effort.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync,
  symlinkSync, writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

/** Package root; fixture repositories never use the package's own index. */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")

/** The CLI under test. */
const SCRIPT = join(ROOT, "scripts", "codeops_effort.py")

/** Fixture temp bases created by this suite; removed on exit. */
const fixtures = []

after(() => {
  while (fixtures.length > 0) {
    rmSync(fixtures.pop(), { recursive: true, force: true })
  }
})

/**
 * Create an independent Git repository with no inherited Git redirects.
 *
 * @returns {string} Absolute path to the new directory.
 */
function makeBase() {
  const dir = mkdtempSync(join(process.env.CODEOPS_TMPDIR || tmpdir(), "codeops-effort-cli-"))
  fixtures.push(dir)
  git(dir, ["init", "--quiet"])
  return dir
}

/**
 * Run fixture Git commands against the actual index, never an inherited override.
 *
 * @param {string} cwd - Fixture repository.
 * @param {string[]} args - Git argument array.
 * @returns {string} Command output.
 */
function git(cwd, args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)))
  const result = spawnSync("git", args, { cwd, env, encoding: "utf8" })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout
}

/**
 * Create an existing, effectively ignored direct runtime child.
 *
 * @param {string} base - Independent repository root.
 * @param {string} sessionID - Session directory name.
 * @returns {string} Absolute path to the session directory.
 */
function makeSessionDir(base, sessionID) {
  const dir = join(base, "codeops", "tmp", sessionID)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(base, "codeops", "tmp", ".gitignore"), "*\n")
  return dir
}

/**
 * Run the real CLI with repository authority supplied independently of --dir.
 *
 * @param {string} base - Intended repository root.
 * @param {string[]} args - CLI arguments after the script path.
 * @param {object} [env] - Child-only environment additions.
 * @param {string|null} [root] - Explicit repository context; null omits --root.
 * @returns {{status: number, stdout: string, stderr: string}} Spawn result.
 */
function runCli(base, args, env = {}, root = base) {
  return spawnSync("python3", [SCRIPT, ...args, ...(root === null ? [] : ["--root", root])], {
    encoding: "utf8",
    timeout: 10000,
    env: { ...process.env, TMPDIR: base, ...env },
  })
}

describe("codeops_effort.py set", () => {
  it("should write a schema-1 state file and leave no temp file when the level is valid", () => {
    const base = makeBase()
    const dir = makeSessionDir(base, "ses_set")

    const result = runCli(base, ["set", "--dir", dir, "--reasoning", "high"])

    assert.equal(result.status, 0, result.stderr)
    const statePath = join(dir, "reasoning-effort.json")
    const state = JSON.parse(readFileSync(statePath, "utf8"))
    assert.equal(state.schema, 1)
    assert.equal(state.reasoning, "high")
    assert.deepEqual(readdirSync(dir), ["reasoning-effort.json"])
  })

  it("should accept xhigh as a first-class level", () => {
    const base = makeBase()
    const dir = makeSessionDir(base, "ses_xhigh")

    const result = runCli(base, ["set", "--dir", dir, "--reasoning", "xhigh"])

    assert.equal(result.status, 0, result.stderr)
    const state = JSON.parse(readFileSync(join(dir, "reasoning-effort.json"), "utf8"))
    assert.equal(state.schema, 1)
    assert.equal(state.reasoning, "xhigh")
    assert.equal(typeof state.setAt, "string")
  })
})

describe("codeops_effort.py status and clear", () => {
  it("should report, clear, and then report the empty state when a level was set", () => {
    const base = makeBase()
    const dir = makeSessionDir(base, "ses_status")
    const statePath = join(dir, "reasoning-effort.json")

    assert.equal(runCli(base, ["set", "--dir", dir, "--reasoning", "medium"]).status, 0)

    const status = runCli(base, ["status", "--dir", dir])
    assert.equal(status.status, 0)
    assert.match(status.stdout, /medium/)

    const cleared = runCli(base, ["clear", "--dir", dir])
    assert.equal(cleared.status, 0)
    assert.equal(existsSync(statePath), false, "clear must remove the state file")

    const afterClear = runCli(base, ["status", "--dir", dir])
    assert.equal(afterClear.status, 0)
    assert.match(afterClear.stdout, /No session reasoning effort set\./)
  })
})

describe("codeops_effort.py validation", () => {
  it("should reject an unknown level with exit 2 and name the allowed levels", () => {
    const base = makeBase()
    const dir = makeSessionDir(base, "ses_bad_level")

    const result = runCli(base, ["set", "--dir", dir, "--reasoning", "extreme"])

    assert.equal(result.status, 2)
    for (const level of ["low", "medium", "high", "xhigh", "max"]) {
      assert.match(
        result.stderr,
        new RegExp(`\\b${level}\\b`),
        `error must name allowed level ${level}`
      )
    }
    assert.equal(existsSync(join(dir, "reasoning-effort.json")), false)
  })

  it("should reject a directory outside the CodeOps temp root with exit 2 and no write", () => {
    const base = makeBase()
    const outside = join(base, "outside-the-root")
    mkdirSync(outside, { recursive: true })

    const result = runCli(base, ["set", "--dir", outside, "--reasoning", "high"])

    assert.equal(result.status, 2)
    assert.equal(existsSync(join(outside, "reasoning-effort.json")), false)
  })
})

describe("independent repository authority", () => {
  // A plausible scratch path and local ignore file cannot establish Git repository authority.
  it("should reject an existing non-repository root and its plausible runtime child without mutation", () => {
    const root = mkdtempSync(join(process.env.CODEOPS_TMPDIR || tmpdir(), "codeops-effort-nonrepo-"))
    fixtures.push(root)
    const dir = makeSessionDir(root, "runtime")
    const state = join(dir, "reasoning-effort.json")
    const bytes = JSON.stringify({ schema: 1, reasoning: "medium", setAt: "2026-01-01T00:00:00Z" })
    writeFileSync(state, bytes)
    const rootEntries = readdirSync(root).sort()
    for (const command of ["set", "status", "clear"]) {
      const args = [command, "--dir", dir]
      if (command === "set") args.push("--reasoning", "high")
      const result = runCli(root, args)
      assert.equal(result.status, 2, `${command}: ${result.stderr}`)
      assert.equal(readFileSync(state, "utf8"), bytes)
      assert.equal(readFileSync(join(root, "codeops", "tmp", ".gitignore"), "utf8"), "*\n")
      assert.deepEqual(readdirSync(dir), ["reasoning-effort.json"])
      assert.deepEqual(readdirSync(root).sort(), rootEntries, "refusal must not create fallback storage")
    }
  })

  // Every subcommand has the same guard, including commands that could delete state.
  it("should reject missing, foreign, nested, symlinked and invalid contexts without mutation", () => {
    const root = makeBase()
    const foreign = makeBase()
    const dir = makeSessionDir(root, "runtime")
    const foreignDir = makeSessionDir(foreign, "foreign")
    const nested = join(dir, "nested")
    const plain = mkdtempSync(join(process.env.CODEOPS_TMPDIR || tmpdir(), "codeops-effort-nonrepo-"))
    fixtures.push(plain)
    mkdirSync(nested)
    const alias = join(root, "codeops", "tmp", "alias")
    symlinkSync(dir, alias, "dir")
    const candidates = [
      [null, dir], [join(plain, "absent-root"), dir], [foreign, dir], [root, foreignDir],
      [root, root], [root, join(root, "codeops", "tmp")], [root, nested],
      [root, join(root, "codeops", "tmp", "missing")], [root, alias],
    ]
    for (const [context, candidate] of candidates) {
      const state = join(candidate, "reasoning-effort.json")
      const existed = existsSync(candidate)
      if (existed) writeFileSync(state, "preserve rejected candidate\n")
      for (const command of ["set", "status", "clear"]) {
        const args = [command, "--dir", candidate]
        if (command === "set") args.push("--reasoning", "high")
        const result = runCli(root, args, {}, context)
        assert.equal(result.status, 2, `${command}: ${candidate}: ${result.stderr}`)
        if (existed) assert.equal(readFileSync(state, "utf8"), "preserve rejected candidate\n")
        else assert.equal(existsSync(candidate), false, "refusal must not provision the candidate")
      }
    }
  })

  it("should accept nested repository context and all five allowed levels", () => {
    const root = makeBase()
    const dir = makeSessionDir(root, "runtime")
    const nested = join(root, "sources ü with spaces")
    mkdirSync(nested)
    for (const reasoning of ["low", "medium", "high", "xhigh", "max"]) {
      const result = runCli(root, ["set", "--dir", dir, "--reasoning", reasoning], {}, nested)
      assert.equal(result.status, 0, result.stderr)
      const state = JSON.parse(readFileSync(join(dir, "reasoning-effort.json"), "utf8"))
      assert.equal(state.schema, 1)
      assert.equal(state.reasoning, reasoning)
      assert.equal(typeof state.setAt, "string")
    }
  })

  it("should ignore inherited Git redirects and configuration without changing the parent", () => {
    const root = makeBase()
    const foreign = makeBase()
    const dir = makeSessionDir(root, "runtime")
    const parent = { ...process.env }
    const injectedConfig = join(foreign, "injected-config")
    writeFileSync(injectedConfig, "[core]\n bare = true\n")
    const absentIndex = join(root, "absent-index")
    const overrides = [
      { GIT_DIR: join(foreign, ".git"), GIT_WORK_TREE: foreign, GIT_COMMON_DIR: join(foreign, ".git") },
      { GIT_INDEX_FILE: absentIndex },
      { GIT_CONFIG_PARAMETERS: "'core.bare=true'" },
      { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "core.bare", GIT_CONFIG_VALUE_0: "true" },
      { GIT_CONFIG_GLOBAL: injectedConfig }, { GIT_CONFIG_SYSTEM: injectedConfig },
      { git_config_count: "invalid" },
    ]
    for (const poisoned of overrides) {
      for (const args of [
        ["set", "--dir", dir, "--reasoning", "high"],
        ["status", "--dir", dir], ["clear", "--dir", dir],
      ]) {
        const result = runCli(root, args, poisoned)
        assert.equal(result.status, 0, result.stderr)
      }
    }
    const tracked = join(dir, "tracked.txt")
    writeFileSync(tracked, "tracked scratch must survive\n")
    git(root, ["add", "--force", tracked])
    const indexBefore = git(root, ["ls-files", "--stage"])
    const state = join(dir, "reasoning-effort.json")
    writeFileSync(state, "do not replace or clear\n")
    for (const poisoned of overrides) {
      for (const command of ["set", "status", "clear"]) {
        const args = [command, "--dir", dir]
        if (command === "set") args.push("--reasoning", "high")
        const result = runCli(root, args, poisoned)
        assert.equal(result.status, 2, result.stderr)
        assert.equal(readFileSync(state, "utf8"), "do not replace or clear\n")
      }
    }
    assert.equal(git(root, ["ls-files", "--stage"]), indexBefore)
    assert.equal(readFileSync(tracked, "utf8"), "tracked scratch must survive\n")
    assert.equal(existsSync(absentIndex), false)
    assert.deepEqual({ ...process.env }, parent)
  })
})

describe("atomic filesystem failures", () => {
  // Inject only standard-library filesystem boundaries; the real CLI still parses and validates.
  for (const failure of ["mkstemp", "write", "replace"]) {
    it(`should preserve old state and bound the diagnostic when ${failure} fails`, () => {
      const root = makeBase()
      const dir = makeSessionDir(root, "runtime")
      assert.equal(runCli(root, ["set", "--dir", dir, "--reasoning", "low"]).status, 0)
      const state = join(dir, "reasoning-effort.json")
      const before = readFileSync(state)
      const outside = join(root, "outside-sentinel")
      writeFileSync(outside, "outside must survive\n")
      const program = `
import builtins, io, os, runpy, sys, tempfile
failure, script, root, directory = sys.argv[1:]
def fail(*args, **kwargs):
    """Simulate an operating-system write failure without touching another file."""
    raise OSError(5, "injected filesystem failure")
original_mkstemp, temporary_directories = tempfile.mkstemp, []
def checked_mkstemp(*args, **kwargs):
    """Record the real atomic allocation boundary, including failed allocations."""
    temporary_directories.append(kwargs.get("dir", args[2] if len(args) > 2 else None))
    if failure == "mkstemp": fail()
    return original_mkstemp(*args, **kwargs)
class FailingWriter:
    """Delegate real file lifetime operations but fail writes deterministically."""
    def __init__(self, stream): self.stream = stream
    def __enter__(self): self.stream.__enter__(); return self
    def __exit__(self, *args): return self.stream.__exit__(*args)
    def __getattr__(self, name): return getattr(self.stream, name)
    def write(self, *args): fail()
    def writelines(self, *args): fail()
def wrap_open(original):
    """Keep actual reads intact and wrap only writable filesystem handles."""
    def opened(*args, **kwargs):
        """Return the real read handle or a write-failing proxy with the same lifetime."""
        stream = original(*args, **kwargs)
        mode = kwargs.get("mode", args[1] if len(args) > 1 else "r")
        return FailingWriter(stream) if any(flag in mode for flag in "wax+") else stream
    return opened
tempfile.mkstemp = checked_mkstemp
if failure == "replace": os.replace = fail
elif failure == "write":
    builtins.open = wrap_open(builtins.open)
    io.open = wrap_open(io.open)
    os.fdopen = wrap_open(os.fdopen)
    os.write = fail
sys.argv = [script, "set", "--root", root, "--dir", directory, "--reasoning", "high"]
try:
    runpy.run_path(script, run_name="__main__")
finally:
    assert all(path is not None and os.path.realpath(path) == os.path.realpath(directory)
               for path in temporary_directories), "atomic temporaries must stay in the validated runtime"
`
      const result = spawnSync("python3", ["-c", program, failure, SCRIPT, root, dir], {
        encoding: "utf8", timeout: 10000, env: { ...process.env, TMPDIR: root },
      })
      assert.equal(result.status, 2, result.stderr)
      assert.ok(result.stderr.length > 0 && result.stderr.length < 2048)
      assert.doesNotMatch(result.stderr, /Traceback/)
      assert.deepEqual(readFileSync(state), before)
      assert.deepEqual(readdirSync(dir), ["reasoning-effort.json"], "failed atomic writes must clean their own files")
      assert.equal(readFileSync(outside, "utf8"), "outside must survive\n")
      assert.deepEqual(readdirSync(root).sort(), [".git", "codeops", "outside-sentinel"])
    })
  }
})
