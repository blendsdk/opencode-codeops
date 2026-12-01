/**
 * Implementation tests for `scripts/codeops_file_size.py`.
 *
 * These cases exercise internals and edge conditions the public specification suite does not pin:
 * rename chains, sparse checkouts, encoding round-trips, containment, platform behavior, and the
 * Python 3.8 compatibility guard. They may use knowledge of the implementation; they never weaken
 * the specification suite.
 *
 * @module codeops_file_size.impl.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const SCRIPT = join(ROOT, "scripts", "codeops_file_size.py")
const SNAPSHOT_SCRIPT = join(ROOT, "scripts", "codeops_worktree_snapshot.py")
const REGISTRY = "codeops/file-size-decisions.md"

/** Throwaway directories created by the tests, removed afterward. */
const bases = []

after(() => {
  for (const base of bases) rmSync(base, { recursive: true, force: true })
})

/**
 * Create a temporary directory inside the approved temp location.
 *
 * @param {string} prefix - Directory name prefix.
 * @returns {string} Absolute path.
 */
function tempDir(prefix = "file-size-impl-") {
  const base = mkdtempSync(join(process.env.CODEOPS_TMPDIR || tmpdir(), prefix))
  bases.push(base)
  return base
}

/**
 * Run one git command and fail loudly on a non-zero exit.
 *
 * @param {string} repo - Repository path.
 * @param {string[]} args - Arguments after `git -C <repo>`.
 * @param {NodeJS.ProcessEnv} [env] - Extra environment variables.
 * @returns {string} Standard output.
 */
function git(repo, args, env = {}) {
  const result = spawnSync("git", ["-C", repo, ...args], { encoding: "utf8", env: { ...process.env, ...env } })
  assert.equal(result.status, 0, `git ${args.join(" ")} failed: ${result.stderr}`)
  return result.stdout
}

/**
 * Create an empty git repository with deterministic commit metadata.
 *
 * @returns {string} Repository path.
 */
function initRepo() {
  const repo = tempDir()
  git(repo, ["init", "-q", "-b", "main"])
  git(repo, ["config", "user.email", "impl@example.com"])
  git(repo, ["config", "user.name", "Impl"])
  git(repo, ["config", "commit.gpgsign", "false"])
  return repo
}

/**
 * Write a file, creating parent directories.
 *
 * @param {string} repo - Repository path.
 * @param {string} path - Repository-relative path.
 * @param {string|Buffer} content - File content.
 */
function write(repo, path, content) {
  const full = join(repo, path)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, content)
}

/**
 * Build N distinct lines for a tagged file.
 *
 * @param {string} tag - Content tag.
 * @param {number} count - Line count.
 * @returns {string} File content.
 */
function tagged(tag, count) {
  return Array.from({ length: count }, (_, index) => `${tag} ${index + 1}`).join("\n") + "\n"
}

/**
 * Stage everything and commit it.
 *
 * @param {string} repo - Repository path.
 * @param {string} [message] - Commit message.
 * @param {string} [isoDate] - Author and committer date.
 */
function commit(repo, message = "commit", isoDate) {
  git(repo, ["add", "-A"])
  const env = isoDate ? { GIT_AUTHOR_DATE: isoDate, GIT_COMMITTER_DATE: isoDate } : {}
  git(repo, ["commit", "-q", "-m", message], env)
}

/**
 * Run the helper and return the raw result.
 *
 * @param {string} repo - Repository path.
 * @param {string[]} args - Helper arguments.
 * @returns {import("node:child_process").SpawnSyncReturns<string>} Spawn result.
 */
function run(repo, args) {
  return spawnSync("python3", [SCRIPT, ...args], { cwd: repo, encoding: "utf8" })
}

/**
 * Run the helper, require success, and parse its JSON.
 *
 * @param {string} repo - Repository path.
 * @param {string[]} args - Helper arguments.
 * @returns {Record<string, unknown>} Parsed object.
 */
function runJson(repo, args) {
  const result = run(repo, args)
  assert.equal(result.status, 0, `expected success: ${result.stderr}`)
  return JSON.parse(result.stdout)
}

/**
 * Snapshot the complete worktree into a temporary tree object.
 *
 * @param {string} repo - Repository path.
 * @returns {string} Tree identifier.
 */
function snapshot(repo) {
  const result = spawnSync("python3", [SNAPSHOT_SCRIPT, "snapshot", "--root", repo], { encoding: "utf8" })
  assert.equal(result.status, 0, `snapshot failed: ${result.stderr}`)
  return result.stdout.trim()
}

/**
 * Format a date as the registry's local `YYYY-MM-DD`.
 *
 * @param {Date} date - The date.
 * @returns {string} Formatted date.
 */
function localDate(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Canonical registry preamble shared by the fixtures. */
const PREAMBLE = [
  "# File-size decisions",
  "",
  "> Written only by the `assess-file-size` skill. One row per file; the newest verdict wins.",
  "> **CodeOps Artifact Schema**: 1",
  "",
  "| Path | Verdict | Reason | Lines | Date |",
  "|------|---------|--------|-------|------|",
  "",
].join("\n")

/**
 * Build registry bytes from rows.
 *
 * @param {Array<[string, string, string, number, string]>} rows - Path, verdict, reason, lines, date.
 * @returns {string} Registry content.
 */
function registry(rows) {
  return PREAMBLE + rows.map((row) => `| ${row[0]} | ${row[1]} | ${row[2]} | ${row[3]} | ${row[4]} |\n`).join("")
}

describe("rename handling", () => {
  it("should follow a chain of renames across a commit and the worktree", () => {
    const repo = initRepo()
    write(repo, "src/a.ts", tagged("parser", 750))
    write(repo, "codeops/file-size-decisions.md", registry([["src/a.ts", "keep-whole", "One parser", 750, localDate()]]))
    commit(repo)
    git(repo, ["mv", "src/a.ts", "src/b.ts"])
    commit(repo, "first hop")
    git(repo, ["mv", "src/b.ts", "src/c.ts"])
    const result = runJson(repo, ["measure", "--root", repo, "src/c.ts"])
    assert.equal(result.status, "current")
    assert.equal(result.renamedFrom, "src/a.ts")
  })

  it("should keep the destination row when a rename lands on a path that already has one", () => {
    const repo = initRepo()
    write(repo, "src/a.ts", tagged("a", 750))
    write(repo, "src/b.ts", tagged("b", 750))
    write(repo, "src/other.ts", tagged("other", 750))
    write(
      repo,
      "codeops/file-size-decisions.md",
      registry([
        ["src/a.ts", "keep-whole", "a reason", 750, localDate()],
        ["src/b.ts", "keep-whole", "b reason", 750, localDate()],
      ])
    )
    commit(repo)
    git(repo, ["rm", "-q", "src/a.ts"])
    commit(repo, "remove a")
    git(repo, ["mv", "src/b.ts", "src/a.ts"])
    commit(repo, "move b onto a")
    runJson(repo, ["record", "--root", repo, "--path", "src/other.ts", "--verdict", "keep-whole", "--reason", "other"])
    const text = readFileSync(join(repo, REGISTRY), "utf8")
    assert.equal(text.split("\n").filter((line) => line.startsWith("| src/a.ts |")).length, 1)
    assert.match(text, /\| src\/a\.ts \| keep-whole \| a reason \|/)
    assert.doesNotMatch(text, /\| src\/b\.ts \|/)
  })

  it("should only use committed renames after the oldest row date", () => {    const repo = initRepo()
    write(repo, "src/old.ts", tagged("old", 750))
    write(repo, "src/other.ts", tagged("other", 750))
    commit(repo)
    const old = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()
    git(repo, ["mv", "src/old.ts", "src/new.ts"])
    commit(repo, "old rename", old)
    write(repo, "codeops/file-size-decisions.md", registry([["src/other.ts", "keep-whole", "other", 750, localDate()]]))
    commit(repo, "registry")
    const result = runJson(repo, ["measure", "--root", repo, "src/new.ts"])
    assert.equal(result.status, "assess")
    assert.equal(result.renamedFrom, null)
  })

  it("should follow a rename committed earlier on the row date", () => {
    const repo = initRepo()
    const now = new Date()
    const early = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 5, 0).toISOString()
    const later = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 6, 0).toISOString()
    write(repo, "src/a.ts", tagged("parser", 750))
    write(repo, "codeops/file-size-decisions.md", registry([["src/a.ts", "keep-whole", "One parser", 750, localDate()]]))
    commit(repo, "base", early)
    git(repo, ["mv", "src/a.ts", "src/b.ts"])
    commit(repo, "same-day rename", later)
    const result = runJson(repo, ["measure", "--root", repo, "src/b.ts"])
    assert.equal(result.status, "current")
    assert.equal(result.renamedFrom, "src/a.ts")
  })

  it("should let the newest committed destination win across repeated renames", () => {
    const repo = initRepo()
    write(repo, "src/a.ts", tagged("parser", 750))
    write(repo, "codeops/file-size-decisions.md", registry([["src/a.ts", "keep-whole", "One parser", 750, localDate()]]))
    commit(repo)
    git(repo, ["mv", "src/a.ts", "src/first.ts"])
    commit(repo, "first destination")
    write(repo, "src/a.ts", tagged("parser", 750))
    commit(repo, "recreate source")
    git(repo, ["mv", "src/a.ts", "src/second.ts"])
    commit(repo, "second destination")
    const second = runJson(repo, ["measure", "--root", repo, "src/second.ts"])
    assert.equal(second.status, "current")
    assert.equal(second.renamedFrom, "src/a.ts")
    assert.equal(runJson(repo, ["measure", "--root", repo, "src/first.ts"]).status, "assess")
  })
})

describe("registry upkeep", () => {
  it("should regenerate a hand-edited preamble", () => {
    const repo = initRepo()
    write(repo, "src/a.ts", tagged("parser", 750))
    const handEdited = "# My notes\n\nAnything here.\n\n" + PREAMBLE.split("\n").slice(5).join("\n") +
      "| src/a.ts | keep-whole | One parser | 750 | " + localDate() + " |\n"
    write(repo, REGISTRY, handEdited)
    commit(repo)
    runJson(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "keep-whole", "--reason", "One parser"])
    const text = readFileSync(join(repo, REGISTRY), "utf8")
    assert.ok(text.startsWith("# File-size decisions\n"))
    assert.equal(text, registry([["src/a.ts", "keep-whole", "One parser", 750, localDate()]]))
  })

  it("should round-trip a percent-encoded path cell", () => {
    const repo = initRepo()
    write(repo, "src/a|b.ts", tagged("pipe", 750))
    write(repo, "src/über file.ts", tagged("space", 750))
    commit(repo)
    runJson(repo, ["record", "--root", repo, "--path", "src/a|b.ts", "--verdict", "keep-whole", "--reason", "One parser", "--create"])
    runJson(repo, ["record", "--root", repo, "--path", "src/über file.ts", "--verdict", "keep-whole", "--reason", "One table"])
    const text = readFileSync(join(repo, REGISTRY), "utf8")
    assert.match(text, /\| src\/a%7Cb\.ts \|/)
    assert.match(text, /\| src\/%C3%BCber%20file\.ts \|/)
    const pipe = runJson(repo, ["measure", "--root", repo, "src/a|b.ts"])
    assert.equal(pipe.path, "src/a|b.ts")
    assert.equal(pipe.status, "current")
    const unicode = runJson(repo, ["measure", "--root", repo, "src/über file.ts"])
    assert.equal(unicode.status, "current")
  })

  it("should read an empty-table registry and an unchanged phase", () => {
    const repo = initRepo()
    write(repo, "src/a.ts", tagged("parser", 750))
    write(repo, "codeops/file-size-decisions.md", PREAMBLE)
    commit(repo)
    assert.equal(runJson(repo, ["measure", "--root", repo, "src/a.ts"]).status, "assess")
    const baseline = snapshot(repo)
    const result = runJson(repo, ["changed", "--root", repo, "--baseline", baseline])
    assert.deepEqual(result.files, [])
    assert.deepEqual(result.deleted, [])
    assert.deepEqual(result.renamed, [])
    assert.deepEqual(result.skipped, [])
  })

  it("should read a CRLF registry", () => {
    const repo = initRepo()
    write(repo, "src/a.ts", tagged("parser", 750))
    write(repo, REGISTRY, registry([["src/a.ts", "keep-whole", "One parser", 750, localDate()]]).replace(/\n/g, "\r\n"))
    commit(repo)
    const result = runJson(repo, ["measure", "--root", repo, "src/a.ts"])
    assert.equal(result.status, "current")
    assert.equal(result.row.reason, "One parser")
  })

  it("should leave no temporary file after an atomic write", () => {
    const repo = initRepo()
    write(repo, "src/a.ts", tagged("parser", 750))
    commit(repo)
    runJson(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "keep-whole", "--reason", "One parser", "--create"])
    const names = readdirSync(join(repo, "codeops"))
    assert.deepEqual(names, ["file-size-decisions.md"])
  })

  it("should refuse a symlinked registry directory", () => {
    const repo = initRepo()
    write(repo, "src/a.ts", tagged("parser", 750))
    commit(repo)
    const outside = tempDir("file-size-registry-")
    symlinkSync(outside, join(repo, "codeops"))
    const result = run(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "keep-whole", "--reason", "One parser", "--create"])
    assert.equal(result.status, 1)
    assert.match(result.stderr, /registry path is not contained/)
    assert.deepEqual(readdirSync(outside), [])
  })

  it("should keep a row for a sparse-checkout path", () => {
    const repo = initRepo()
    write(repo, "outside/row.ts", tagged("row", 750))
    write(repo, "keep/file.ts", tagged("keep", 10))
    write(repo, "src/a.ts", tagged("parser", 750))
    write(repo, REGISTRY, registry([["outside/row.ts", "keep-whole", "One table", 750, localDate()]]))
    commit(repo)
    git(repo, ["sparse-checkout", "init", "--no-cone"])
    git(repo, ["sparse-checkout", "set", "--no-cone", "/keep/", "/src/", "/codeops/"])
    assert.equal(existsSync(join(repo, "outside/row.ts")), false)
    const result = runJson(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "keep-whole", "--reason", "One parser"])
    assert.deepEqual(result.pruned, [])
    assert.match(readFileSync(join(repo, REGISTRY), "utf8"), /\| outside\/row\.ts \|/)
  })

  it("should keep a row for an uncommitted deletion", () => {
    const repo = initRepo()
    write(repo, "src/gone.ts", tagged("gone", 750))
    write(repo, "src/a.ts", tagged("parser", 750))
    write(repo, REGISTRY, registry([["src/gone.ts", "keep-whole", "One table", 750, localDate()]]))
    commit(repo)
    rmSync(join(repo, "src/gone.ts"))
    const result = runJson(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "keep-whole", "--reason", "One parser"])
    assert.deepEqual(result.pruned, [])
    assert.match(readFileSync(join(repo, REGISTRY), "utf8"), /\| src\/gone\.ts \|/)
  })

  it("should fail closed when the registry path is a directory", () => {
    const repo = initRepo()
    write(repo, "src/a.ts", tagged("parser", 750))
    mkdirSync(join(repo, "codeops", "file-size-decisions.md"), { recursive: true })
    commit(repo)
    const result = run(repo, ["measure", "--root", repo, "src/a.ts"])
    assert.equal(result.status, 1)
    assert.match(result.stderr, /^ERROR: registry path is not a regular file/)
    assert.doesNotMatch(result.stderr, /Traceback/)
  })

  it("should report a registry read error without a traceback", () => {
    const repo = initRepo()
    write(repo, "src/a.ts", tagged("parser", 750))
    write(repo, REGISTRY, registry([["src/a.ts", "keep-whole", "One parser", 750, localDate()]]))
    commit(repo)
    const driver = [
      "import sys",
      `sys.path.insert(0, ${JSON.stringify(join(ROOT, "scripts"))})`,
      "from pathlib import Path",
      "import codeops_file_size as helper",
      "def boom(self):",
      "    raise PermissionError(13, 'Permission denied')",
      "Path.read_bytes = boom",
      "try:",
      `    helper.load_registry(helper.repository_root(${JSON.stringify(repo)}))`,
      "except helper.FileSizeError as error:",
      "    print(f'ERROR: {error}')",
      "    raise SystemExit(0)",
      "raise SystemExit(1)",
    ].join("\n")
    const result = spawnSync("python3", ["-c", driver], { encoding: "utf8" })
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /^ERROR: cannot read registry: Permission denied/)
    assert.doesNotMatch(result.stderr, /Traceback/)
  })

  it("should report a registry write error without a traceback", () => {
    const repo = initRepo()
    write(repo, REGISTRY, PREAMBLE)
    commit(repo)
    const driver = [
      "import sys, tempfile",
      `sys.path.insert(0, ${JSON.stringify(join(ROOT, "scripts"))})`,
      "import codeops_file_size as helper",
      "def boom(*args, **kwargs):",
      "    raise PermissionError(13, 'Permission denied')",
      "tempfile.mkstemp = boom",
      "try:",
      `    helper.write_registry(helper.repository_root(${JSON.stringify(repo)}), [], True)`,
      "except helper.FileSizeError as error:",
      "    print(f'ERROR: {error}')",
      "    raise SystemExit(0)",
      "raise SystemExit(1)",
    ].join("\n")
    const result = spawnSync("python3", ["-c", driver], { encoding: "utf8" })
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /^ERROR: cannot write registry: Permission denied/)
    assert.doesNotMatch(result.stderr, /Traceback/)
  })

  it("should reject a NUL path cell and a non-ASCII date", () => {
    const fixtures = [
      PREAMBLE + `| src/a%00b.ts | keep-whole | One parser | 750 | ${localDate()} |\n`,
      PREAMBLE + `| src/a.ts | keep-whole | One parser | 750 | ٢٠٢٦-١٢-٠١ |\n`,
    ]
    for (const content of fixtures) {
      const repo = initRepo()
      write(repo, "src/a.ts", tagged("parser", 750))
      write(repo, REGISTRY, content)
      commit(repo)
      const result = run(repo, ["measure", "--root", repo, "src/a.ts"])
      assert.equal(result.status, 1)
      assert.match(result.stderr, /^ERROR: malformed registry at line [0-9]+/)
      assert.doesNotMatch(result.stderr, /Traceback/)
    }
  })

  it("should carry a renamed row into the changed report", () => {
    const repo = initRepo()
    write(repo, "src/a.ts", tagged("parser", 750))
    write(repo, REGISTRY, registry([["src/a.ts", "keep-whole", "One parser", 750, localDate()]]))
    commit(repo)
    const baseline = snapshot(repo)
    git(repo, ["mv", "src/a.ts", "src/b.ts"])
    const result = runJson(repo, ["changed", "--root", repo, "--baseline", baseline])
    const file = result.files.find((entry) => entry.path === "src/b.ts")
    assert.equal(file.status, "current")
    assert.equal(file.renamedFrom, "src/a.ts")
  })
})

describe("symlinks and platform behavior", () => {
  it("should resolve an in-repo symlink for measure and skip it for changed", () => {
    const repo = initRepo()
    write(repo, "src/big.ts", tagged("big", 750))
    commit(repo)
    const baseline = snapshot(repo)
    symlinkSync(join(repo, "src/big.ts"), join(repo, "src/link.ts"))
    const measured = runJson(repo, ["measure", "--root", repo, "src/link.ts"])
    assert.equal(measured.path, "src/big.ts")
    const result = runJson(repo, ["changed", "--root", repo, "--baseline", baseline])
    assert.deepEqual(result.skipped, [{ path: "src/link.ts", reason: "symlink" }])
    assert.deepEqual(result.files.map((file) => file.path), [])
  })

  it("should map a cross-drive commonpath failure to outside the repository", () => {
    const repo = initRepo()
    write(repo, "src/a.ts", tagged("parser", 750))
    commit(repo)
    const driver = [
      "import os, sys",
      `sys.path.insert(0, ${JSON.stringify(join(ROOT, "scripts"))})`,
      "import codeops_file_size as helper",
      "def boom(paths):",
      "    raise ValueError('different drives')",
      "os.path.commonpath = boom",
      "try:",
      `    print(helper.resolve_target(helper.repository_root(${JSON.stringify(repo)}), "src/a.ts"))`,
      "except helper.FileSizeError as error:",
      "    print(f'ERROR: {error}', file=sys.stderr)",
      "    raise SystemExit(1)",
    ].join("\n")
    const result = spawnSync("python3", ["-c", driver], { encoding: "utf8" })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /outside the repository: src\/a\.ts/)
    assert.doesNotMatch(result.stderr, /Traceback/)
  })
})

describe("compatibility", () => {
  it("should avoid Python 3.9+ only APIs", () => {
    const source = readFileSync(SCRIPT, "utf8")
    assert.doesNotMatch(source, /\.removeprefix\(/)
    assert.doesNotMatch(source, /\.removesuffix\(/)
    assert.doesNotMatch(source, /\.is_relative_to\(/)
    assert.doesNotMatch(source, /zoneinfo/)
    assert.doesNotMatch(source, /^\s*match\s+.+:\s*$/m)
  })
})

describe("invocation context", () => {
  it("should resolve a relative path against the root, not the process directory", () => {
    const repo = initRepo()
    write(repo, "src/a.ts", tagged("parser", 750))
    commit(repo)
    const elsewhere = tempDir("file-size-cwd-")
    const result = spawnSync("python3", [SCRIPT, "measure", "--root", repo, "src/a.ts"], { cwd: elsewhere, encoding: "utf8" })
    assert.equal(result.status, 0, result.stderr)
    assert.equal(JSON.parse(result.stdout).path, "src/a.ts")
  })

  it("should print JSON for a non-UTF-8 filename without a traceback", () => {
    const repo = initRepo()
    const created = spawnSync(
      "python3",
      ["-c", "import os; os.makedirs('src', exist_ok=True); open(os.fsdecode(b'src/bad\\xffname.ts'), 'w').write('line\\n' * 750)"],
      { cwd: repo, encoding: "utf8" }
    )
    assert.equal(created.status, 0, created.stderr)
    commit(repo)
    const driver = [
      "import json, os, subprocess, sys",
      `script = ${JSON.stringify(SCRIPT)}`,
      `repo = ${JSON.stringify(repo)}`,
      "path = os.fsdecode(b'src/bad\\xffname.ts')",
      "result = subprocess.run([sys.executable, script, 'measure', '--root', '.', path], cwd=repo, capture_output=True)",
      "payload = json.loads(result.stdout)",
      "print(result.returncode, payload['status'], payload['lines'])",
      "print(result.stderr.decode('utf-8', 'replace'), end='')",
    ].join("\n")
    const result = spawnSync("python3", ["-c", driver], { encoding: "utf8" })
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /^0 assess 750/)
    assert.equal(result.stderr, "")
  })
})
