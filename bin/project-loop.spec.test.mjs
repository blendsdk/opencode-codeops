/**
 * Specification tests for updating every registered project.
 *
 * After a successful install or update, CodeOps walks the project registry,
 * drops projects whose folder is gone, asks once, and updates the project-scope
 * installs that are behind — never downgrading and never writing through a
 * symbolic link. `upgrade` asks in its own terminal and hands the answer to the
 * new version. Every case uses a temporary home and real throwaway projects;
 * project installs run as real child processes unless a failure must be forced.
 *
 * @module project-loop.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, it } from "node:test"

import { dispatch } from "./index.mjs"
import * as upgradeModule from "./lib/upgrade.mjs"

/** Version of the running package. */
const V = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version

/** Temporary directories created by a test, removed after each test. */
const created = []

afterEach(() => {
  while (created.length > 0) rmSync(created.pop(), { recursive: true, force: true })
  delete process.env.CODEOPS_PROJECT_LOOP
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
}

/** A project-scope CodeOps install at a version: repository plus skills and agents markers. */
function installed(path, version) {
  mkdirSync(path, { recursive: true })
  git(path, ["init", "--quiet"])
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
  mkdirSync(join(path, "codeops"), { recursive: true })
  git(path, ["init", "--quiet"])
  writeFileSync(join(path, "codeops", "codeops.json"), "{}\n")
  return path
}

/** Installed version recorded in a project's skills marker. */
function markerVersion(path) {
  return JSON.parse(readFileSync(join(path, ".opencode", "skills", ".opencode-codeops.json"), "utf8")).version
}

/** Path of the registry file inside a home. */
function registryFile(home) {
  return join(home, ".codeops", "project-registry.json")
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

/** Registered paths, read straight from the file. */
function registeredPaths(home) {
  return JSON.parse(readFileSync(registryFile(home), "utf8")).projects.map((entry) => entry.path)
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
    return { code, output: lines.join("\n") }
  } finally {
    console.log = log
    console.error = error
  }
}

/** The five standard registered projects and a home that lists them. */
function standardSetup() {
  const home = tempDir("loop-home-")
  const work = tempDir("loop-work-")
  const older = installed(join(work, "older"), "0.0.1")
  const current = installed(join(work, "current"), V)
  const newer = installed(join(work, "newer"), "99.0.0")
  const global = configured(join(work, "global"))
  const missing = join(work, "missing")
  seedRegistry(home, [current, global, missing, newer, older])
  return { home, work, older, current, newer, global, missing, outside: tempDir("loop-outside-") }
}

/** Runs a global install with a temporary home and extra options. */
function globalInstall(setup, args = [], io = {}) {
  return capture(() =>
    dispatch(["install", "--global", "--no-plugin", ...args], { cwd: setup.outside, home: setup.home, ...io }),
  )
}

describe("update loop", () => {
  it("updates behind projects, keeps current and newer ones, and drops missing folders", async () => {
    const setup = standardSetup()
    const { code, output } = await globalInstall(setup, ["--all-projects"])
    assert.equal(code, 0, output)
    assert.match(output, new RegExp(`updated ${setup.older} \\(0\\.0\\.1 → ${V.replace(/\./g, "\\.")}\\)`))
    assert.match(output, new RegExp(`current ${setup.current}(\\n|$)`))
    assert.match(output, new RegExp(`skipped ${setup.newer} \\(newer: 99\\.0\\.0\\)`))
    assert.match(output, new RegExp(`current ${setup.global} \\(global scope\\)`))
    assert.match(output, new RegExp(`removed ${setup.missing} \\(missing\\)`))
    assert.match(output, /Projects: 1 updated, 2 current, 1 skipped, 0 failed, 1 removed/)
    assert.equal(markerVersion(setup.older), V)
    assert.equal(markerVersion(setup.newer), "99.0.0")
    assert.ok(!registeredPaths(setup.home).includes(setup.missing))
  })

  it("only lists behind projects without a terminal and without --all-projects", async () => {
    const setup = standardSetup()
    const { code, output } = await globalInstall(setup, [], { interactive: false })
    assert.equal(code, 0, output)
    assert.match(output, new RegExp(`behind ${setup.older} \\(0\\.0\\.1 → `))
    assert.match(output, /Projects: 1 need an update — re-run with --all-projects/)
    assert.equal(markerVersion(setup.older), "0.0.1")
    assert.ok(!registeredPaths(setup.home).includes(setup.missing))
  })

  it("updates after an empty answer in a terminal", async () => {
    const setup = standardSetup()
    const { code, output } = await globalInstall(setup, [], { interactive: true, ask: async () => "" })
    assert.equal(code, 0, output)
    assert.equal(markerVersion(setup.older), V)
  })

  it("skips every behind project when the answer is no, after naming the .opencode folder", async () => {
    const setup = standardSetup()
    const questions = []
    const { output } = await globalInstall(setup, [], {
      interactive: true,
      ask: async (question) => {
        questions.push(question)
        return "n"
      },
    })
    assert.match(output, new RegExp(`skipped ${setup.older} \\(declined\\)`))
    assert.equal(markerVersion(setup.older), "0.0.1")
    assert.equal(questions.length, 1)
    assert.match(questions[0], /\.opencode/)
  })

  it("changes nothing in a dry run", async () => {
    const setup = standardSetup()
    const before = readFileSync(registryFile(setup.home), "utf8")
    const { code, output } = await globalInstall(setup, ["--all-projects", "--dry-run"])
    assert.equal(code, 0, output)
    assert.match(output, new RegExp(`\\[dry-run\\] would update ${setup.older}`))
    assert.equal(markerVersion(setup.older), "0.0.1")
    assert.equal(readFileSync(registryFile(setup.home), "utf8"), before)
  })

  it("never writes through a symbolic link in a project's .opencode folder", async () => {
    const home = tempDir("loop-home-")
    const work = tempDir("loop-work-")
    const elsewhere = tempDir("loop-elsewhere-")
    const project = installed(join(work, "linked"), "0.0.1")
    rmSync(join(project, ".opencode", "skills"), { recursive: true, force: true })
    mkdirSync(join(elsewhere, "skills"))
    writeFileSync(join(elsewhere, "skills", "keep.txt"), "untouched")
    symlinkSync(join(elsewhere, "skills"), join(project, ".opencode", "skills"), "dir")
    seedRegistry(home, [project])

    const { output } = await capture(() =>
      dispatch(["install", "--global", "--no-plugin", "--all-projects"], { cwd: tempDir("loop-outside-"), home }),
    )
    assert.match(output, new RegExp(`skipped ${project} \\(.*symbolic link.*\\)`))
    assert.equal(readFileSync(join(elsewhere, "skills", "keep.txt"), "utf8"), "untouched")
    assert.deepEqual(readdirSync(join(elsewhere, "skills")), ["keep.txt"])
  })

  it("reports a failed project, still updates the others, and exits 1", async () => {
    const home = tempDir("loop-home-")
    const work = tempDir("loop-work-")
    const bad = installed(join(work, "a-bad"), "0.0.1")
    const good = installed(join(work, "b-good"), "0.0.1")
    seedRegistry(home, [bad, good])
    const installProject = (root) => (root === bad ? { status: 3, output: "first\nsecond" } : { status: 0, output: "" })

    const { code, output } = await capture(() =>
      dispatch(["install", "--global", "--no-plugin", "--all-projects"], {
        cwd: tempDir("loop-outside-"),
        home,
        installProject,
      }),
    )
    assert.equal(code, 1)
    assert.match(output, new RegExp(`failed ${bad} \\(exit 3\\)\\n  first\\n  second`))
    assert.match(output, new RegExp(`updated ${good}`))
  })

  it("leaves an unreadable registry alone and keeps the install result", async () => {
    const home = tempDir("loop-home-")
    mkdirSync(join(home, ".codeops"))
    writeFileSync(registryFile(home), "{not json")
    const { code, output } = await capture(() =>
      dispatch(["install", "--global", "--no-plugin", "--all-projects"], { cwd: tempDir("loop-outside-"), home }),
    )
    assert.equal(code, 0, output)
    assert.match(output, /warning: cannot read .*project-registry\.json/)
    assert.equal(readFileSync(registryFile(home), "utf8"), "{not json")
  })

  it("points to register-projects when nothing is registered", async () => {
    const home = tempDir("loop-home-")
    const { code, output } = await capture(() =>
      dispatch(["install", "--global", "--no-plugin"], { cwd: tempDir("loop-outside-"), home }),
    )
    assert.equal(code, 0, output)
    assert.match(
      output,
      /Projects: none registered — run npx opencode-codeops register-projects --scan-folder <folder>/,
    )
  })

  it("does not run inside a guarded child install", async () => {
    const setup = standardSetup()
    const before = readFileSync(registryFile(setup.home), "utf8")
    process.env.CODEOPS_PROJECT_LOOP = "off"
    const { code, output } = await globalInstall(setup, ["--all-projects"])
    assert.equal(code, 0, output)
    assert.doesNotMatch(output, /Projects:/)
    assert.equal(readFileSync(registryFile(setup.home), "utf8"), before)
  })

  it("skips a development link install", async () => {
    const home = tempDir("loop-home-")
    const work = tempDir("loop-work-")
    const project = installed(join(work, "dev"), "0.0.1")
    symlinkSync(tempDir("loop-skill-source-"), join(project, ".opencode", "skills", "some-skill"), "dir")
    seedRegistry(home, [project])
    const { output } = await capture(() =>
      dispatch(["install", "--global", "--no-plugin", "--all-projects"], { cwd: tempDir("loop-outside-"), home }),
    )
    assert.match(output, new RegExp(`skipped ${project} \\(link install\\)`))
    assert.equal(markerVersion(project), "0.0.1")
  })
})

describe("status and uninstall", () => {
  it("reports how many projects are registered", async () => {
    const setup = standardSetup()
    const { output } = await capture(() =>
      dispatch(["status", "--global"], { cwd: setup.outside, home: setup.home, run: () => ({ status: 1, stdout: "" }) }),
    )
    assert.match(output, /projects: 5 registered \(/)
  })

  it("leaves the registry alone on uninstall", async () => {
    const setup = standardSetup()
    const before = readFileSync(registryFile(setup.home), "utf8")
    await capture(() => dispatch(["uninstall", "--global"], { cwd: setup.outside, home: setup.home }))
    assert.equal(readFileSync(registryFile(setup.home), "utf8"), before)
  })
})

/**
 * Recording runner for `upgrade`: every command succeeds; the global install
 * child prints project summary lines mixed with installer output.
 */
function upgradeRun() {
  const calls = []
  function run(command, args, options = {}) {
    calls.push({ command, args, options })
    if (command === "git") return { status: 1, stdout: "", stderr: "" }
    if (command === "opencode" && args[0] === "debug") return { status: 0, stdout: "[]", stderr: "" }
    if (command === "npx" && args.includes("--global")) {
      return {
        status: 0,
        stdout: "install: skills\nskipped (not managed by opencode-codeops): /x\nupdated /p (1.0.0 → 2.0.0)\nProjects: 1 updated, 0 current, 0 skipped, 0 failed, 0 removed\n",
        stderr: "",
      }
    }
    return { status: 0, stdout: "", stderr: "" }
  }
  const globalChild = () => calls.find((call) => call.command === "npx" && call.args.includes("--global"))
  return { calls, run, globalChild }
}

describe("upgrade", () => {
  it("forwards --all-projects to the new version and echoes only its project summary", () => {
    const fake = upgradeRun()
    const lines = []
    const result = upgradeModule.upgrade({
      cwd: tempDir("loop-outside-"),
      allProjects: true,
      run: fake.run,
      log: (line) => lines.push(String(line)),
    })
    assert.equal(result.code, 0)
    assert.equal(fake.globalChild().args.at(-1), "--all-projects")
    assert.ok(lines.includes("updated /p (1.0.0 → 2.0.0)"))
    assert.ok(lines.some((line) => line.startsWith("Projects: 1 updated")))
    assert.ok(!lines.some((line) => line.startsWith("skipped (not managed")))
  })

  it("reports a failed registered project without stopping the upgrade of the current project", () => {
    const cwd = tempDir("loop-upgrade-project-")
    mkdirSync(join(cwd, ".opencode"))
    const calls = []
    const run = (command, args, options = {}) => {
      calls.push({ command, args, options })
      if (command === "git") return { status: 0, stdout: `${cwd}\n`, stderr: "" }
      if (command === "opencode") return { status: 0, stdout: "[]", stderr: "" }
      if (command === "npx" && args.includes("--global")) {
        return {
          status: 1,
          stdout: "failed /broken (exit 2)\n  boom\n  more\nProjects: 0 updated, 0 current, 0 skipped, 1 failed, 0 removed\n",
          stderr: "",
        }
      }
      return { status: 0, stdout: "", stderr: "" }
    }
    const lines = []
    const result = upgradeModule.upgrade({ cwd, allProjects: true, run, log: (line) => lines.push(String(line)) })
    assert.equal(result.code, 1)
    assert.match(result.message, /1 registered project/)
    assert.ok(lines.includes("failed /broken (exit 2)"))
    assert.ok(lines.includes("  boom"))
    assert.ok(calls.some((call) => call.command === "npx" && call.args.includes("--project")))
    assert.ok(lines.some((line) => line.startsWith("Upgrade complete")))
  })

  it("asks in the terminal and forwards the answer", async () => {
    const setup = standardSetup()
    for (const [answer, forwarded] of [["y", true], ["n", false]]) {
      const fake = upgradeRun()
      await capture(() =>
        dispatch(["upgrade"], { cwd: setup.outside, home: setup.home, run: fake.run, interactive: true, ask: async () => answer }),
      )
      assert.equal(fake.globalChild().args.includes("--all-projects"), forwarded, answer)
    }
  })

  it("turns the loop off and asks nothing with --no-project", async () => {
    const setup = standardSetup()
    const fake = upgradeRun()
    let asked = false
    await capture(() =>
      dispatch(["upgrade", "--no-project"], {
        cwd: setup.outside,
        home: setup.home,
        run: fake.run,
        interactive: true,
        ask: async () => {
          asked = true
          return "y"
        },
      }),
    )
    assert.equal(asked, false)
    assert.equal(fake.globalChild().options.env?.CODEOPS_PROJECT_LOOP, "off")
  })

  it("asks nothing when the registry is empty or unreadable", async () => {
    for (const content of [null, "{not json"]) {
      const home = tempDir("loop-home-")
      if (content !== null) {
        mkdirSync(join(home, ".codeops"))
        writeFileSync(registryFile(home), content)
      }
      const fake = upgradeRun()
      let asked = false
      await capture(() =>
        dispatch(["upgrade"], {
          cwd: tempDir("loop-outside-"),
          home,
          run: fake.run,
          interactive: true,
          ask: async () => {
            asked = true
            return "y"
          },
        }),
      )
      assert.equal(asked, false)
      assert.ok(!fake.globalChild().args.includes("--all-projects"))
      assert.ok(existsSync(home))
    }
  })
})
