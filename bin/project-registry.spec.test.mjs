/**
 * Specification tests for the per-user project registry and `register-projects`.
 *
 * The registry lists the CodeOps projects on a machine so one install or
 * update can refresh them all. These cases pin what counts as a CodeOps
 * project, how a folder scan fills and cleans the registry, and how the file is
 * protected. Every case uses a temporary home and real throwaway Git
 * repositories; nothing touches the real `~/.codeops`.
 *
 * @module project-registry.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, it } from "node:test"

import { dispatch } from "./index.mjs"
import * as registry from "./lib/project-registry.mjs"

/** Temporary directories created by a test, removed after each test. */
const created = []

afterEach(() => {
  while (created.length > 0) rmSync(created.pop(), { recursive: true, force: true })
})

/** Creates a throwaway directory and returns its canonical path. */
function tempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  created.push(dir)
  return realpathSync.native(dir)
}

/** Runs Git without inherited repository redirects and fails loudly. */
function git(cwd, args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)))
  const result = spawnSync("git", args, { cwd, env, encoding: "utf8" })
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trim()
}

/** Creates a Git repository at a path (parents included). */
function repo(path) {
  mkdirSync(path, { recursive: true })
  git(path, ["init", "--quiet"])
  return path
}

/** A project-scope CodeOps install: repository plus skills and agents markers. */
function installed(path, version = "5.0.0") {
  repo(path)
  mkdirSync(join(path, ".opencode", "skills"), { recursive: true })
  mkdirSync(join(path, ".opencode", "agents"), { recursive: true })
  writeFileSync(
    join(path, ".opencode", "skills", ".opencode-codeops.json"),
    JSON.stringify({ schema: 1, source: "opencode-codeops", version, skills: [], shared: [] }),
  )
  writeFileSync(
    join(path, ".opencode", "agents", ".opencode-codeops.json"),
    JSON.stringify({ schema: 1, source: "opencode-codeops", version, agents: [] }),
  )
  return path
}

/** A global-scope CodeOps project: repository plus `codeops/codeops.json`. */
function configured(path) {
  repo(path)
  mkdirSync(join(path, "codeops"), { recursive: true })
  writeFileSync(join(path, "codeops", "codeops.json"), "{}\n")
  return path
}

/** A plain OpenCode repository: an empty `.opencode/` only. */
function plain(path) {
  repo(path)
  mkdirSync(join(path, ".opencode"), { recursive: true })
  return path
}

/** Path of the registry file inside a home. */
function registryFile(home) {
  return join(home, ".codeops", "project-registry.json")
}

/** Registered paths, read straight from the file. */
function registeredPaths(home) {
  return JSON.parse(readFileSync(registryFile(home), "utf8")).projects.map((entry) => entry.path)
}

/** Writes a registry file with the given paths. */
function seedRegistry(home, paths) {
  mkdirSync(join(home, ".codeops"), { recursive: true })
  const now = new Date().toISOString()
  writeFileSync(
    registryFile(home),
    JSON.stringify({ schema: 1, projects: paths.map((path) => ({ path, registeredAt: now, lastSeen: now })) }),
  )
}

/** Runs a function while capturing console output and the returned exit code. */
async function capture(fn) {
  const lines = []
  const log = console.log
  const error = console.error
  console.log = (...args) => lines.push(args.join(" "))
  console.error = (...args) => lines.push(args.join(" "))
  try {
    const code = await fn()
    return { code, output: lines.join("\n"), lines }
  } finally {
    console.log = log
    console.error = error
  }
}

/** Runs `register-projects` with a temporary home. */
function registerProjects(home, args) {
  return capture(() => dispatch(["register-projects", ...args], { home, cwd: home }))
}

describe("a folder scan registers only CodeOps projects", () => {
  it("registers installed and configured projects and nothing else", async () => {
    const home = tempDir("registry-home-")
    const scan = tempDir("registry-scan-")
    const a = installed(join(scan, "a"))
    const b = configured(join(scan, "b"))
    plain(join(scan, "c"))
    mkdirSync(join(scan, "d", "codeops"), { recursive: true })
    writeFileSync(join(scan, "d", "codeops", "codeops.json"), "{}\n")
    installed(join(scan, "node_modules", "e"))
    installed(join(scan, ".hidden", "f"))

    const { code, output } = await registerProjects(home, ["--scan-folder", scan])
    assert.equal(code, 0, output)
    assert.deepEqual(registeredPaths(home), [a, b])
    assert.match(output, new RegExp(`added ${a}`))
    assert.match(output, new RegExp(`added ${b}`))
    assert.match(output, /Registry: 2 added, 0 kept, 0 removed, 2 total/)
  })

  it("skips linked worktrees", async () => {
    const home = tempDir("registry-home-")
    const scan = tempDir("registry-scan-")
    const a = installed(join(scan, "a"))
    git(a, ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
      "-c", "commit.gpgsign=false", "commit", "--quiet", "--allow-empty", "-m", "fixture"])
    git(a, ["worktree", "add", "--quiet", "--detach", join(scan, "a-wt")])

    const { code, output } = await registerProjects(home, ["--scan-folder", scan])
    assert.equal(code, 0, output)
    assert.deepEqual(registeredPaths(home), [a])
  })

  it("stops at the default depth and goes deeper with --depth", async () => {
    const home = tempDir("registry-home-")
    const scan = tempDir("registry-scan-")
    const deep = installed(join(scan, "l1", "l2", "l3", "l4", "p"))

    await registerProjects(home, ["--scan-folder", scan])
    assert.ok(!existsSync(registryFile(home)) || !registeredPaths(home).includes(deep))

    const { code, output } = await registerProjects(home, ["--scan-folder", scan, "--depth", "5"])
    assert.equal(code, 0, output)
    assert.ok(registeredPaths(home).includes(deep))
  })

  it("does not follow symbolic links", async () => {
    const home = tempDir("registry-home-")
    const scan = tempDir("registry-scan-")
    const other = tempDir("registry-other-")
    const a = installed(join(scan, "a"))
    const p = installed(join(other, "p"))
    symlinkSync(other, join(scan, "link"), "dir")

    const { code, output } = await registerProjects(home, ["--scan-folder", scan])
    assert.equal(code, 0, output)
    assert.ok(registeredPaths(home).includes(a))
    assert.ok(!registeredPaths(home).includes(p))
  })
})

describe("a re-scan cleans only what it scanned", () => {
  it("keeps entries elsewhere and removes gone or non-CodeOps entries under the scanned folder", async () => {
    const home = tempDir("registry-home-")
    const scan = tempDir("registry-scan-")
    const elsewhere = tempDir("registry-elsewhere-")
    const keep = installed(join(elsewhere, "keep"))
    const gone = join(scan, "gone")
    const nowPlain = plain(join(scan, "now-plain"))
    seedRegistry(home, [keep, gone, nowPlain])

    const { code, output } = await registerProjects(home, ["--scan-folder", scan])
    assert.equal(code, 0, output)
    assert.deepEqual(registeredPaths(home), [keep])
    assert.match(output, new RegExp(`removed ${gone}`))
    assert.match(output, new RegExp(`removed ${nowPlain}`))
  })

  it("keeps a registered project the scan did not reach", async () => {
    const home = tempDir("registry-home-")
    const scan = tempDir("registry-scan-")
    const deep = installed(join(scan, "l1", "l2", "l3", "l4", "p"))
    seedRegistry(home, [deep])

    const { code, output } = await registerProjects(home, ["--scan-folder", scan])
    assert.equal(code, 0, output)
    assert.deepEqual(registeredPaths(home), [deep])
    assert.doesNotMatch(output, /removed /)
  })

  it("accepts several scan folders in one run", async () => {
    const home = tempDir("registry-home-")
    const first = tempDir("registry-scan-")
    const second = tempDir("registry-scan-")
    const a = installed(join(first, "a"))
    const b = installed(join(second, "b"))

    const { code, output } = await registerProjects(home, ["--scan-folder", first, "--scan-folder", second])
    assert.equal(code, 0, output)
    assert.deepEqual(registeredPaths(home).sort(), [a, b].sort())
  })

  it("stores the real path once when scanning through a symbolic link", async () => {
    const home = tempDir("registry-home-")
    const scan = tempDir("registry-scan-")
    const links = tempDir("registry-links-")
    const a = installed(join(scan, "a"))
    const alias = join(links, "alias")
    symlinkSync(scan, alias, "dir")

    await registerProjects(home, ["--scan-folder", alias])
    const { output } = await registerProjects(home, ["--scan-folder", scan])
    assert.deepEqual(registeredPaths(home), [a])
    assert.match(output, /Registry: 0 added, 1 kept, 0 removed, 1 total/)
  })

  it("lists entries and removes missing ones when run without a scan folder", async () => {
    const home = tempDir("registry-home-")
    const elsewhere = tempDir("registry-elsewhere-")
    const present = installed(join(elsewhere, "present"))
    const missing = join(elsewhere, "missing")
    seedRegistry(home, [missing, present])

    const { code, output } = await registerProjects(home, [])
    assert.equal(code, 0, output)
    assert.match(output, new RegExp(present))
    assert.match(output, new RegExp(`removed ${missing}`))
    assert.deepEqual(registeredPaths(home), [present])
  })

  it("removes entries under a scan folder that no longer exists", async () => {
    const home = tempDir("registry-home-")
    const scan = tempDir("registry-scan-")
    const vanished = join(scan, "missing-dir")
    const inside = join(vanished, "p")
    seedRegistry(home, [inside])

    const { code, output } = await registerProjects(home, ["--scan-folder", vanished])
    assert.equal(code, 0, output)
    assert.match(output, /note: folder not found: /)
    assert.match(output, new RegExp(`removed ${inside}`))
    assert.deepEqual(registeredPaths(home), [])
  })
})

describe("register-projects never damages the registry", () => {
  it("writes nothing in a dry run", async () => {
    const home = tempDir("registry-home-")
    const scan = tempDir("registry-scan-")
    installed(join(scan, "a"))

    const { code, lines } = await registerProjects(home, ["--scan-folder", scan, "--dry-run"])
    assert.equal(code, 0)
    assert.ok(lines.length > 0)
    for (const line of lines) assert.ok(line.startsWith("[dry-run] "), line)
    assert.ok(!existsSync(registryFile(home)))
  })

  it("refuses an invalid registry file and leaves it unchanged", async () => {
    const home = tempDir("registry-home-")
    const scan = tempDir("registry-scan-")
    installed(join(scan, "a"))
    mkdirSync(join(home, ".codeops"))
    writeFileSync(registryFile(home), "{not json")

    const { code, output } = await registerProjects(home, ["--scan-folder", scan])
    assert.equal(code, 1)
    assert.match(output, /project-registry\.json/)
    assert.equal(readFileSync(registryFile(home), "utf8"), "{not json")
  })

  it("refuses a registry with an unknown schema", async () => {
    const home = tempDir("registry-home-")
    const scan = tempDir("registry-scan-")
    installed(join(scan, "a"))
    mkdirSync(join(home, ".codeops"))
    const content = JSON.stringify({ schema: 2, projects: [] })
    writeFileSync(registryFile(home), content)

    const { code } = await registerProjects(home, ["--scan-folder", scan])
    assert.equal(code, 1)
    assert.equal(readFileSync(registryFile(home), "utf8"), content)
  })

  it("creates the registry privately", { skip: process.platform === "win32" }, async () => {
    const home = tempDir("registry-home-")
    const scan = tempDir("registry-scan-")
    installed(join(scan, "a"))

    await registerProjects(home, ["--scan-folder", scan])
    assert.equal(statSync(join(home, ".codeops")).mode & 0o777, 0o700)
    assert.equal(statSync(registryFile(home)).mode & 0o777, 0o600)
  })

  it("refuses a registry file that is a symbolic link", async () => {
    const home = tempDir("registry-home-")
    const scan = tempDir("registry-scan-")
    const elsewhere = tempDir("registry-elsewhere-")
    installed(join(scan, "a"))
    const target = join(elsewhere, "target.json")
    const content = JSON.stringify({ schema: 1, projects: [] })
    writeFileSync(target, content)
    mkdirSync(join(home, ".codeops"))
    symlinkSync(target, registryFile(home))

    const { code } = await registerProjects(home, ["--scan-folder", scan])
    assert.equal(code, 1)
    assert.equal(readFileSync(target, "utf8"), content)
  })

  it("rejects malformed options with a usage error", async () => {
    const home = tempDir("registry-home-")
    for (const args of [["--scan-folder"], ["--scan-folder", home, "--depth", "0"],
      ["--scan-folder", home, "--depth", "11"], ["--foo"]]) {
      const { code } = await registerProjects(home, args)
      assert.equal(code, 2, args.join(" "))
    }
  })

  it("keeps an entry another writer added between read and write", () => {
    const home = tempDir("registry-home-")
    const elsewhere = tempDir("registry-elsewhere-")
    const p = installed(join(elsewhere, "p"))
    const q = installed(join(elsewhere, "q"))
    seedRegistry(home, [])

    // This caller read the registry earlier; another process then registered Q.
    const earlier = registry.readRegistry(home)
    assert.equal(earlier.ok, true)
    seedRegistry(home, [q])

    const merged = registry.updateRegistry(home, (current) => ({
      ...current,
      projects: [...current.projects, { path: p, registeredAt: "x", lastSeen: "x" }],
    }))
    assert.equal(merged.ok, true)
    assert.deepEqual(registeredPaths(home).sort(), [p, q].sort())
  })
})

describe("a project-scope install registers its project", () => {
  it("adds the project after a successful top-level project install", async () => {
    const home = tempDir("registry-home-")
    const work = tempDir("registry-work-")
    const project = configured(join(work, "project"))

    const { code, output } = await capture(() =>
      dispatch(["install", "--project", "--no-plugin"], { cwd: project, home }),
    )
    assert.equal(code, 0, output)
    assert.deepEqual(registeredPaths(home), [project])
  })
})
