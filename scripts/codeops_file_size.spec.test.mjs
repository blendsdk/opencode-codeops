/**
 * Specification tests for `scripts/codeops_file_size.py`.
 *
 * These cases are the independent oracle for the file-size helper: measurement, classification,
 * line counting, the verdict registry, renames, and the `changed` diff. Every case builds a
 * throwaway git repository, runs the helper's command-line interface, and asserts only the
 * observable JSON, bytes, and exit status the design promises. The helper implementation is never
 * imported, so the tests stay valid if its internals change.
 *
 * @module codeops_file_size.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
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
 * @returns {string} Absolute path of the directory.
 */
function tempDir(prefix = "file-size-spec-") {
  const base = mkdtempSync(join(process.env.CODEOPS_TMPDIR || tmpdir(), prefix))
  bases.push(base)
  return base
}

/**
 * Run one git command in a repository and fail loudly on a non-zero exit.
 *
 * @param {string} repo - Repository working directory.
 * @param {string[]} args - Arguments after `git -C <repo>`.
 * @param {NodeJS.ProcessEnv} [env] - Extra environment variables.
 * @returns {string} Standard output.
 */
function git(repo, args, env = {}) {
  const result = spawnSync("git", ["-C", repo, ...args], {
    encoding: "utf8",
    env: { ...process.env, ...env },
  })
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
  git(repo, ["config", "user.email", "spec@example.com"])
  git(repo, ["config", "user.name", "Spec"])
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
 * Build N physical lines, each ending with a newline.
 *
 * @param {number} count - Line count.
 * @returns {string} File content.
 */
function lines(count) {
  return Array.from({ length: count }, (_, index) => `line ${index + 1}`).join("\n") + (count ? "\n" : "")
}

/**
 * Write a file with exactly N newline-terminated lines.
 *
 * @param {string} repo - Repository path.
 * @param {string} path - Repository-relative path.
 * @param {number} count - Line count.
 */
function lineFile(repo, path, count) {
  write(repo, path, lines(count))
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
  assert.equal(result.stderr, "", `expected no stderr: ${result.stderr}`)
  return JSON.parse(result.stdout)
}

/**
 * Measure one path relative to a repository.
 *
 * @param {string} repo - Repository path.
 * @param {string} path - Path argument.
 * @returns {Record<string, unknown>} Parsed measurement.
 */
function measure(repo, path) {
  return runJson(repo, ["measure", "--root", repo, path])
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

/**
 * Write a registry with the given rows.
 *
 * @param {string} repo - Repository path.
 * @param {Array<[string, string, string, number, string]>} rows - Row values.
 * @returns {string} Written content.
 */
function writeRegistry(repo, rows) {
  const content = registry(rows)
  write(repo, REGISTRY, content)
  return content
}

/**
 * Read the decoded paths of the registry rows.
 *
 * @param {string} repo - Repository path.
 * @returns {string[]} Decoded repository-relative paths.
 */
function registryPaths(repo) {
  const target = join(repo, REGISTRY)
  if (!existsSync(target)) return []
  return readFileSync(target, "utf8")
    .split("\n")
    .filter((line) => line.startsWith("| ") && !line.startsWith("| Path "))
    .map((line) => decodeURIComponent(line.split("|")[1].trim()))
}

/**
 * Run `changed` against a baseline tree.
 *
 * @param {string} repo - Repository path.
 * @param {string} baseline - Baseline tree id.
 * @returns {Record<string, unknown>} Parsed output.
 */
function changed(repo, baseline) {
  return runJson(repo, ["changed", "--root", repo, "--baseline", baseline])
}

/**
 * Assert that a command failed with an `ERROR:` line naming a phrase.
 *
 * @param {import("node:child_process").SpawnSyncReturns<string>} result - Spawn result.
 * @param {string} phrase - Expected stderr fragment.
 */
function assertError(result, phrase) {
  assert.equal(result.status, 1, `expected exit 1, got ${result.status}: ${result.stderr}`)
  assert.match(result.stderr, /^ERROR: /)
  assert.ok(result.stderr.includes(phrase), `expected "${phrase}" in: ${result.stderr}`)
  assert.equal(result.stdout, "")
}

describe("measure and classification", () => {
  it("should treat a source file over 700 lines as an assessment candidate", () => {
    const repo = initRepo()
    lineFile(repo, "src/a.ts", 750)
    commit(repo)
    const result = measure(repo, "src/a.ts")
    assert.equal(result.status, "assess")
    assert.equal(result.kind, "source")
    assert.equal(result.lines, 750)
    assert.equal(result.threshold, 700)
    assert.equal(result.row, null)
    assert.equal(result.excluded, null)
  })

  it("should stop a 450-line source file at the under-threshold status without creating a registry", () => {
    const repo = initRepo()
    lineFile(repo, "src/b.ts", 450)
    commit(repo)
    const result = measure(repo, "src/b.ts")
    assert.equal(result.status, "under-threshold")
    assert.equal(result.lines, 450)
    assert.equal(existsSync(join(repo, "codeops")), false)
  })

  it("should apply the 700-line source boundary exclusively", () => {
    const repo = initRepo()
    lineFile(repo, "src/c.ts", 700)
    lineFile(repo, "src/d.ts", 701)
    commit(repo)
    assert.equal(measure(repo, "src/c.ts").status, "under-threshold")
    assert.equal(measure(repo, "src/d.ts").status, "assess")
  })

  it("should apply the 300-line test boundary exclusively", () => {
    const repo = initRepo()
    lineFile(repo, "src/e.test.ts", 300)
    lineFile(repo, "src/f.test.ts", 301)
    commit(repo)
    const under = measure(repo, "src/e.test.ts")
    assert.equal(under.kind, "test")
    assert.equal(under.threshold, 300)
    assert.equal(under.status, "under-threshold")
    assert.equal(measure(repo, "src/f.test.ts").status, "assess")
  })

  it("should recognise every test-file naming convention", () => {
    const repo = initRepo()
    const paths = ["pkg/x_test.go", "test/helpers.js", "tests/util.py", "__tests__/a.js", "test_b.py", "c.spec.js"]
    for (const path of paths) lineFile(repo, path, 301)
    commit(repo)
    for (const path of paths) {
      const result = measure(repo, path)
      assert.equal(result.kind, "test", `${path} should be a test file`)
      assert.equal(result.status, "assess", `${path} should be assessable`)
    }
  })

  it("should exclude only generated markers inside the first 20 lines", () => {
    const repo = initRepo()
    const head = (count) => Array.from({ length: count }, (_, index) => `line ${index + 1}`)
    const tail = (count) => Array.from({ length: count }, (_, index) => `tail ${index}`)
    const early = [...head(19), "// @generated", ...tail(780)].join("\n") + "\n"
    const late = [...head(20), "// @generated", ...tail(779)].join("\n") + "\n"
    write(repo, "src/g.ts", early)
    write(repo, "src/h.ts", late)
    commit(repo)
    const excluded = measure(repo, "src/g.ts")
    assert.equal(excluded.status, "excluded")
    assert.equal(excluded.excluded, "generated")
    assert.equal(excluded.lines, null)
    assert.equal(measure(repo, "src/h.ts").status, "assess")
  })

  it("should exclude vendor, build, lock, and data paths", () => {
    const repo = initRepo()
    const expected = new Map([
      ["vendor/lib.js", "path-pattern"],
      ["node_modules/m/i.js", "path-pattern"],
      ["dist/out.js", "path-pattern"],
      ["fixtures/f.js", "path-pattern"],
      ["yarn.lock", "lock"],
      ["package-lock.json", "lock"],
      ["data.json", "data"],
      ["t.csv", "data"],
    ])
    for (const path of expected.keys()) lineFile(repo, path, 800)
    commit(repo)
    for (const [path, reason] of expected) {
      const result = measure(repo, path)
      assert.equal(result.status, "excluded", `${path} should be excluded`)
      assert.equal(result.excluded, reason, `${path} exclusion reason`)
    }
  })

  it("should exclude linguist-generated and linguist-vendored files", () => {
    const repo = initRepo()
    write(repo, ".gitattributes", "gen/*.ts linguist-generated\nthird/*.ts linguist-vendored\n")
    lineFile(repo, "gen/a.ts", 800)
    lineFile(repo, "third/b.ts", 800)
    commit(repo)
    assert.equal(measure(repo, "gen/a.ts").excluded, "generated")
    assert.equal(measure(repo, "third/b.ts").excluded, "vendored")
  })

  it("should exclude documentation and configuration files", () => {
    const repo = initRepo()
    for (const path of ["README.md", "notes.txt", "config.yaml", ".env", ".editorconfig"]) {
      lineFile(repo, path, 800)
    }
    commit(repo)
    for (const path of ["README.md", "notes.txt", "config.yaml", ".env", ".editorconfig"]) {
      const result = measure(repo, path)
      assert.equal(result.status, "excluded", `${path} should be excluded`)
      assert.equal(result.excluded, "docs-config", `${path} exclusion reason`)
    }
  })

  it("should exclude binary and git-ignored files", () => {
    const repo = initRepo()
    const binary = Buffer.from(lines(800))
    binary[10] = 0
    write(repo, "src/bin.dat.ts", binary)
    write(repo, ".gitignore", "build.ts\n")
    lineFile(repo, "build.ts", 800)
    commit(repo)
    assert.equal(measure(repo, "src/bin.dat.ts").excluded, "binary")
    assert.equal(measure(repo, "build.ts").excluded, "ignored")
  })

  it("should reject a path outside the repository, a directory, and a missing file", () => {
    const repo = initRepo()
    lineFile(repo, "src/a.ts", 750)
    commit(repo)
    assertError(run(repo, ["measure", "--root", repo, "../outside.ts"]), "outside the repository")
    assertError(run(repo, ["measure", "--root", repo, "src"]), "not a regular file")
    assertError(run(repo, ["measure", "--root", repo, "nope.ts"]), "not found")
  })

  it("should reject a symlink that resolves outside the repository", () => {
    const repo = initRepo()
    const outside = tempDir("file-size-outside-")
    write(outside, "outside.ts", lines(750))
    mkdirSync(join(repo, "src"), { recursive: true })
    symlinkSync(join(outside, "outside.ts"), join(repo, "src/link.ts"))
    commit(repo)
    assertError(run(repo, ["measure", "--root", repo, "src/link.ts"]), "outside the repository")
  })

  it("should count a final unterminated line and an empty file correctly", () => {
    const repo = initRepo()
    write(repo, "src/tail.ts", Array.from({ length: 750 }, (_, index) => `line ${index + 1}`).join("\n"))
    write(repo, "src/empty.ts", "")
    commit(repo)
    assert.equal(measure(repo, "src/tail.ts").lines, 750)
    const empty = measure(repo, "src/empty.ts")
    assert.equal(empty.lines, 0)
    assert.equal(empty.status, "under-threshold")
  })

  it("should reject a root that is not a git repository", () => {
    // Repository scratch lives inside a checkout, so the non-repository root
    // comes from the OS temp directory instead.
    const plain = mkdtempSync(join(tmpdir(), "file-size-plain-"))
    bases.push(plain)
    write(plain, "a.ts", lines(750))
    assertError(run(plain, ["measure", "--root", plain, "a.ts"]), "not a git repository")
  })

  it("should report 90-day and total commit history, treat an untracked file as zero, and respect literal pathspecs", () => {
    const repo = initRepo()
    const old = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString()
    write(repo, "src/a.ts", lines(750))
    commit(repo, "old", old)
    for (const line of ["two", "three", "four"]) {
      write(repo, "src/a.ts", lines(750) + `${line}\n`)
      commit(repo, line)
    }
    write(repo, "pages/[id].tsx", Array.from({ length: 750 }, (_, index) => `route ${index + 1}`).join("\n") + "\n")
    commit(repo, "route")
    write(repo, "pages/i.tsx", Array.from({ length: 750 }, (_, index) => `sibling ${index + 1}`).join("\n") + "\n")
    commit(repo, "sibling")
    lineFile(repo, "src/n.ts", 750)
    assert.deepEqual(measure(repo, "src/a.ts").history, { last90Days: 3, total: 4 })
    assert.deepEqual(measure(repo, "src/n.ts").history, { last90Days: 0, total: 0 })
    assert.deepEqual(measure(repo, "pages/[id].tsx").history, { last90Days: 1, total: 1 })
  })

  it("should report zero history in a repository without commits", () => {
    const repo = initRepo()
    lineFile(repo, "src/n.ts", 750)
    const result = measure(repo, "src/n.ts")
    assert.equal(result.status, "assess")
    assert.deepEqual(result.history, { last90Days: 0, total: 0 })
  })

  it("should set the stronger-justification flag at 1,500 lines", () => {
    const repo = initRepo()
    lineFile(repo, "src/s1499.ts", 1499)
    lineFile(repo, "src/s1500.ts", 1500)
    commit(repo)
    const under = measure(repo, "src/s1499.ts")
    const over = measure(repo, "src/s1500.ts")
    assert.equal(under.strongerJustification, false)
    assert.equal(over.strongerJustification, true)
    assert.equal(under.status, "assess")
    assert.equal(over.status, "assess")
  })

  it("should exclude an old commit from the 90-day window", () => {
    const repo = initRepo()
    const old = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString()
    lineFile(repo, "src/h.ts", 750)
    commit(repo, "old", old)
    write(repo, "src/h.ts", lines(751))
    commit(repo, "recent")
    assert.deepEqual(measure(repo, "src/h.ts").history, { last90Days: 1, total: 2 })
  })
})

describe("registry", () => {
  it("should write the canonical registry bytes for a keep-whole verdict", () => {
    const repo = initRepo()
    mkdirSync(join(repo, "codeops"), { recursive: true })
    lineFile(repo, "src/a.ts", 750)
    commit(repo)
    const result = runJson(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "keep-whole", "--reason", "One parser"])
    assert.equal(result.action, "inserted")
    assert.equal(readFileSync(join(repo, REGISTRY), "utf8"), registry([["src/a.ts", "keep-whole", "One parser", 750, localDate()]]))
  })

  it("should replace an existing row and refresh its line count", () => {
    const repo = initRepo()
    lineFile(repo, "src/a.ts", 750)
    commit(repo)
    runJson(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "keep-whole", "--reason", "One parser", "--create"])
    lineFile(repo, "src/a.ts", 800)
    const result = runJson(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "keep-whole", "--reason", "One parser"])
    assert.equal(result.action, "replaced")
    const text = readFileSync(join(repo, REGISTRY), "utf8")
    const rows = text.split("\n").filter((line) => line.startsWith("| src/a.ts |"))
    assert.equal(rows.length, 1)
    assert.match(rows[0], /\| 800 \|/)
  })

  it("should sort rows by code point", () => {
    const repo = initRepo()
    for (const path of ["a.ts", "b.ts", "B.ts"]) lineFile(repo, path, 750)
    commit(repo)
    runJson(repo, ["record", "--root", repo, "--path", "b.ts", "--verdict", "keep-whole", "--reason", "b", "--create"])
    runJson(repo, ["record", "--root", repo, "--path", "B.ts", "--verdict", "keep-whole", "--reason", "B"])
    runJson(repo, ["record", "--root", repo, "--path", "a.ts", "--verdict", "keep-whole", "--reason", "a"])
    const paths = readFileSync(join(repo, REGISTRY), "utf8")
      .split("\n")
      .filter((line) => line.startsWith("| ") && !line.startsWith("| Path "))
      .map((line) => line.split("|")[1].trim())
    assert.deepEqual(paths, ["B.ts", "a.ts", "b.ts"])
  })

  it("should delete the row when a split verdict is recorded", () => {
    const repo = initRepo()
    lineFile(repo, "src/a.ts", 750)
    commit(repo)
    runJson(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "keep-whole", "--reason", "One parser", "--create"])
    commit(repo, "registry")
    const result = runJson(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "split"])
    assert.equal(result.action, "deleted")
    assert.equal(readFileSync(join(repo, REGISTRY), "utf8"), PREAMBLE)
    assert.equal(git(repo, ["status", "--porcelain"]), " M codeops/file-size-decisions.md\n")
  })

  it("should treat a split with no matching row as a writing-free no-op", () => {
    const repo = initRepo()
    lineFile(repo, "src/a.ts", 750)
    commit(repo)
    const result = runJson(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "split"])
    assert.equal(result.action, "none")
    assert.equal(existsSync(join(repo, "codeops")), false)
    assert.equal(git(repo, ["status", "--porcelain"]), "")
  })

  it("should treat a row as current until 300 lines of growth", () => {
    const repo = initRepo()
    writeRegistry(repo, [["src/a.ts", "keep-whole", "One parser", 900, localDate()]])
    lineFile(repo, "src/a.ts", 1150)
    commit(repo)
    const current = measure(repo, "src/a.ts")
    assert.equal(current.status, "current")
    assert.equal(current.row.lines, 900)
    lineFile(repo, "src/a.ts", 1200)
    assert.equal(measure(repo, "src/a.ts").status, "assess")
  })

  it("should invalidate a row when the file crosses 1,500 lines and use growth above it", () => {
    const repo = initRepo()
    writeRegistry(repo, [["src/a.ts", "keep-whole", "One parser", 1400, localDate()]])
    lineFile(repo, "src/a.ts", 1500)
    commit(repo)
    assert.equal(measure(repo, "src/a.ts").status, "assess")
    writeRegistry(repo, [["src/a.ts", "keep-whole", "One parser", 1600, localDate()]])
    lineFile(repo, "src/a.ts", 1899)
    commit(repo, "second row")
    assert.equal(measure(repo, "src/a.ts").status, "current")
    lineFile(repo, "src/a.ts", 1900)
    assert.equal(measure(repo, "src/a.ts").status, "assess")
  })

  it("should follow a worktree and a committed rename, including non-ASCII paths", () => {
    const repo = initRepo()
    write(repo, "src/a.ts", Array.from({ length: 750 }, (_, index) => `parser ${index + 1}`).join("\n") + "\n")
    write(repo, "src/ä.ts", Array.from({ length: 750 }, (_, index) => `table ${index + 1}`).join("\n") + "\n")
    writeRegistry(repo, [
      ["src/a.ts", "keep-whole", "One parser", 750, localDate()],
      ["src/ä.ts", "keep-whole", "One table", 750, localDate()],
    ])
    commit(repo)
    git(repo, ["mv", "src/a.ts", "src/b.ts"])
    const moved = measure(repo, "src/b.ts")
    assert.equal(moved.status, "current")
    assert.equal(moved.renamedFrom, "src/a.ts")
    git(repo, ["mv", "src/ä.ts", "src/ö.ts"])
    commit(repo, "rename")
    const unicode = measure(repo, "src/ö.ts")
    assert.equal(unicode.status, "current")
    assert.equal(unicode.renamedFrom, "src/ä.ts")
    runJson(repo, ["record", "--root", repo, "--path", "src/b.ts", "--verdict", "keep-whole", "--reason", "One parser"])
    const paths = registryPaths(repo)
    assert.ok(paths.includes("src/b.ts"))
    assert.ok(!paths.includes("src/a.ts"))
    assert.ok(paths.includes("src/ö.ts"))
    assert.ok(!paths.includes("src/ä.ts"))
  })

  it("should keep an uncommitted deletion and prune a committed one", () => {
    const repo = initRepo()
    lineFile(repo, "src/d.ts", 750)
    lineFile(repo, "src/a.ts", 750)
    writeRegistry(repo, [["src/d.ts", "keep-whole", "One table", 750, localDate()]])
    commit(repo)
    rmSync(join(repo, "src/d.ts"))
    const kept = runJson(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "keep-whole", "--reason", "One parser"])
    assert.match(readFileSync(join(repo, REGISTRY), "utf8"), /\| src\/d\.ts \|/)
    assert.deepEqual(kept.pruned, [])
    commit(repo, "delete")
    const pruned = runJson(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "keep-whole", "--reason", "One parser"])
    assert.doesNotMatch(readFileSync(join(repo, REGISTRY), "utf8"), /\| src\/d\.ts \|/)
    assert.ok(pruned.pruned.includes("src/d.ts"))
  })

  it("should fail closed on a malformed registry from measure, record, and changed", () => {
    const malformed = [
      PREAMBLE.replace("| Path | Verdict | Reason | Lines | Date |", "| Path | Verdict | Reason | Lines |"),
      PREAMBLE + "| src/a.ts | keep-whole | One parser | 750 |\n",
      PREAMBLE + "| src/a.ts | keep-whole | One parser | 750 | " + localDate() + " |\n| src/a.ts | keep-whole | One parser | 750 | " + localDate() + " |\n",
      PREAMBLE + "| src/a.ts | split | One parser | 750 | " + localDate() + " |\n",
    ]
    for (const content of malformed) {
      const repo = initRepo()
      lineFile(repo, "src/a.ts", 750)
      commit(repo)
      write(repo, REGISTRY, content)
      const baseline = snapshot(repo)
      assertError(run(repo, ["measure", "--root", repo, "src/a.ts"]), "malformed registry at line")
      assertError(run(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "keep-whole", "--reason", "x"]), "malformed registry at line")
      assertError(run(repo, ["changed", "--root", repo, "--baseline", baseline]), "malformed registry at line")
      assert.equal(readFileSync(join(repo, REGISTRY), "utf8"), content)
    }
  })

  it("should reject unsafe or empty reasons without writing", () => {
    const reasons = [["pipe", "a|b"], ["newline", "a\nb"], ["carriage return", "a\rb"], ["separator", "a\u2028b"], ["long", "x".repeat(201)], ["empty", ""]]
    for (const [label, reason] of reasons) {
      const repo = initRepo()
      lineFile(repo, "src/a.ts", 750)
      commit(repo)
      const result = run(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "keep-whole", "--reason", reason, "--create"])
      assert.equal(result.status, 1, `${label} should be rejected`)
      assert.match(result.stderr, /^ERROR: /)
      assert.equal(existsSync(join(repo, REGISTRY)), false, `${label} must not write`)
      assert.equal(existsSync(join(repo, "codeops")), false, `${label} must not create the directory`)
    }
  })

  it("should require --create before creating the registry directory", () => {
    const repo = initRepo()
    lineFile(repo, "src/a.ts", 750)
    commit(repo)
    assertError(run(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "keep-whole", "--reason", "One parser"]), "registry directory missing")
    assert.equal(existsSync(join(repo, "codeops")), false)
    runJson(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "keep-whole", "--reason", "One parser", "--create"])
    assert.match(readFileSync(join(repo, REGISTRY), "utf8"), /\| src\/a\.ts \| keep-whole \| One parser \| 750 \|/)
  })

  it("should reject records for under-threshold and excluded files", () => {
    const repo = initRepo()
    lineFile(repo, "src/small.ts", 450)
    lineFile(repo, "README.md", 800)
    commit(repo)
    assertError(run(repo, ["record", "--root", repo, "--path", "src/small.ts", "--verdict", "keep-whole", "--reason", "x", "--create"]), "nothing to record: under-threshold")
    assertError(run(repo, ["record", "--root", repo, "--path", "README.md", "--verdict", "keep-whole", "--reason", "x", "--create"]), "nothing to record: excluded")
  })

  it("should reject an unsupported --lines argument as a usage error", () => {
    const repo = initRepo()
    lineFile(repo, "src/a.ts", 750)
    commit(repo)
    const result = run(repo, ["record", "--root", repo, "--path", "src/a.ts", "--verdict", "keep-whole", "--reason", "x", "--lines", "10"])
    assert.equal(result.status, 2)
    assert.match(result.stderr, /usage:/)
  })

  it("should reject unsafe record paths and leave the registry byte-identical", () => {
    const repo = initRepo()
    lineFile(repo, "src/a.ts", 750)
    mkdirSync(join(repo, "src/nested"), { recursive: true })
    const content = writeRegistry(repo, [["src/a.ts", "keep-whole", "One parser", 750, localDate()]])
    commit(repo)
    for (const path of ["../outside.ts", "src/nested", "missing.ts"]) {
      const result = run(repo, ["record", "--root", repo, "--path", path, "--verdict", "keep-whole", "--reason", "x"])
      assert.equal(result.status, 1, `${path} should be rejected`)
      assert.match(result.stderr, /^ERROR: /)
      assert.equal(readFileSync(join(repo, REGISTRY), "utf8"), content)
    }
  })
})

describe("changed", () => {
  it("should report added, modified, renamed, deleted, and skipped paths", () => {
    const repo = initRepo()
    const tagged = (tag, count) => Array.from({ length: count }, (_, index) => `${tag} ${index + 1}`).join("\n") + "\n"
    write(repo, "src/big.ts", tagged("big", 100))
    write(repo, "src/small.ts", tagged("small", 100))
    write(repo, "src/old.ts", tagged("old", 100))
    write(repo, "src/r1.ts", tagged("r1", 100))
    write(repo, "src/keep.ts", tagged("keep", 100))
    const subRepo = tempDir("file-size-submodule-")
    git(subRepo, ["init", "-q", "-b", "main"])
    git(subRepo, ["config", "user.email", "spec@example.com"])
    git(subRepo, ["config", "user.name", "Spec"])
    write(subRepo, "index.js", "module.exports = 1\n")
    commit(subRepo)
    git(repo, ["-c", "protocol.file.allow=always", "submodule", "add", "-q", subRepo, "vendor-link"])
    git(join(repo, "vendor-link"), ["config", "user.email", "spec@example.com"])
    git(join(repo, "vendor-link"), ["config", "user.name", "Spec"])
    git(join(repo, "vendor-link"), ["config", "commit.gpgsign", "false"])
    commit(repo, "baseline")
    const baseline = snapshot(repo)
    lineFile(repo, "src/big.ts", 800)
    lineFile(repo, "src/small.ts", 120)
    lineFile(repo, "docs/x.md", 800)
    rmSync(join(repo, "src/old.ts"))
    git(repo, ["mv", "src/r1.ts", "src/r2.ts"])
    write(join(repo, "vendor-link"), "index.js", "module.exports = 2\n")
    commit(join(repo, "vendor-link"), "bump")
    const inRepo = tempDir("file-size-link-target-")
    write(inRepo, "target.ts", lines(10))
    symlinkSync(join(repo, "src/big.ts"), join(repo, "src/link.ts"))
    symlinkSync(join(inRepo, "target.ts"), join(repo, "src/outside-link.ts"))
    const result = changed(repo, baseline)
    const paths = result.files.map((file) => file.path)
    assert.deepEqual(paths, ["docs/x.md", "src/big.ts", "src/r2.ts", "src/small.ts"])
    assert.equal(result.files.find((file) => file.path === "docs/x.md").excluded, "docs-config")
    assert.equal(result.files.find((file) => file.path === "src/big.ts").status, "assess")
    assert.equal(result.files.find((file) => file.path === "src/r2.ts").status, "under-threshold")
    assert.equal(result.files.find((file) => file.path === "src/small.ts").status, "under-threshold")
    assert.deepEqual(result.deleted, ["src/old.ts"])
    assert.deepEqual(result.renamed, [{ from: "src/r1.ts", to: "src/r2.ts" }])
    const skipped = result.skipped.map((entry) => entry.path).sort()
    assert.deepEqual(skipped, ["src/link.ts", "src/outside-link.ts", "vendor-link"])
    for (const entry of result.skipped) assert.ok(entry.reason.length > 0)
  })

  it("should carry a current row status into a changed file", () => {
    const repo = initRepo()
    lineFile(repo, "src/k.ts", 750)
    writeRegistry(repo, [["src/k.ts", "keep-whole", "One parser", 750, localDate()]])
    commit(repo)
    const baseline = snapshot(repo)
    lineFile(repo, "src/k.ts", 760)
    const result = changed(repo, baseline)
    assert.equal(result.files.find((file) => file.path === "src/k.ts").status, "current")
  })

  it("should reject a malformed baseline identifier", () => {
    const repo = initRepo()
    lineFile(repo, "src/a.ts", 10)
    commit(repo)
    assertError(run(repo, ["changed", "--root", repo, "--baseline", "abc"]), "baseline")
    assertError(run(repo, ["changed", "--root", repo, "--baseline", "0".repeat(40)]), "ERROR")
  })
})

describe("command safety", () => {
  it("should never use a shell, os.system, or os.popen, and always pass an argument list", () => {
    const source = readFileSync(SCRIPT, "utf8")
    assert.doesNotMatch(source, /shell\s*=\s*True/)
    assert.doesNotMatch(source, /\bos\.system\s*\(/)
    assert.doesNotMatch(source, /\bos\.popen\s*\(/)
    const calls = [...source.matchAll(/subprocess\.(?:run|check_output|check_call|Popen|call)\s*\(([\s\S]{0,120})/g)]
    assert.ok(calls.length > 0, "the helper must invoke git through subprocess")
    for (const call of calls) {
      assert.equal(call[1].trimStart().charAt(0), "[", `subprocess call must pass a list: ${call[0].slice(0, 60)}`)
    }
  })
})
