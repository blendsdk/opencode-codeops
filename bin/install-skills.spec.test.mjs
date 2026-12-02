/**
 * Specification tests for the CodeOps skills installer.
 *
 * These tests describe the installer's contract, not its internals: it installs
 * every packaged skill, records ownership in a marker, replaces managed skills
 * on upgrade, never touches skills it does not own, and removes only what it
 * owns. All filesystem work happens in throwaway temporary directories.
 *
 * @module install-skills.spec.test
 */

import assert from "node:assert/strict"
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, it } from "node:test"

import {
  MARKER_FILE,
  installSkills,
  listSkills,
  main,
  parseArgs,
  readMarker,
  uninstallSkills,
  writeMarker,
} from "./install-skills.mjs"

/** Temporary directories created by a test, removed after each test. */
const created = []

/** Creates a throwaway directory that is cleaned up after the test. */
function tempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  created.push(dir)
  return dir
}

afterEach(() => {
  while (created.length > 0) {
    rmSync(created.pop(), { recursive: true, force: true })
  }
})

/** Creates a minimal skill directory with a SKILL.md and one reference file. */
function makeSkill(root, name, body = `# ${name}\n`) {
  const dir = join(root, name)
  mkdirSync(join(dir, "references"), { recursive: true })
  writeFileSync(join(dir, "SKILL.md"), body, "utf-8")
  writeFileSync(join(dir, "references", "index.md"), "index\n", "utf-8")
  return dir
}

/** Creates a packaged-skills tree containing the given skill names. */
function makeSource(names = ["make-plan", "exec-plan"]) {
  const dir = tempDir("codeops-source-")
  for (const name of names) makeSkill(dir, name)
  return dir
}

/** Runs a function while suppressing console output. */
function silence(fn) {
  const log = console.log
  const error = console.error
  console.log = () => {}
  console.error = () => {}
  try {
    return fn()
  } finally {
    console.log = log
    console.error = error
  }
}

describe("listSkills", () => {
  it("lists only directories that contain SKILL.md", () => {
    const source = makeSource(["make-plan"])
    mkdirSync(join(source, "not-a-skill"))

    assert.deepEqual(listSkills(source), ["make-plan"])
  })

  it("ignores symlinked skill directories", () => {
    const source = makeSource(["make-plan"])
    symlinkSync(source, join(source, "linked-skill"), "dir")

    assert.deepEqual(listSkills(source), ["make-plan"])
  })
})

describe("installSkills", () => {
  it("installs every packaged skill and writes a marker", () => {
    const source = makeSource()
    const target = tempDir("codeops-target-")

    const counts = silence(() =>
      installSkills({ sourceDir: source, targetDir: target, version: "9.9.9" })
    )

    assert.equal(counts.installed, 2)
    assert.ok(existsSync(join(target, "make-plan", "SKILL.md")))
    assert.ok(existsSync(join(target, "exec-plan", "references", "index.md")))

    const marker = readMarker(target)
    assert.equal(marker.version, "9.9.9")
    assert.deepEqual(marker.skills, ["exec-plan", "make-plan"])
  })

  it("replaces a managed skill on upgrade", () => {
    const source = makeSource(["make-plan"])
    const target = tempDir("codeops-target-")
    silence(() => installSkills({ sourceDir: source, targetDir: target, version: "1.0.0" }))

    writeFileSync(join(source, "make-plan", "SKILL.md"), "# version two\n", "utf-8")
    const counts = silence(() =>
      installSkills({ sourceDir: source, targetDir: target, version: "2.0.0" })
    )

    assert.equal(counts.replaced, 1)
    assert.equal(readMarker(target).version, "2.0.0")
  })

  it("preserves skills it does not own", () => {
    const source = makeSource()
    const target = tempDir("codeops-target-")
    makeSkill(target, "user-skill")

    silence(() => installSkills({ sourceDir: source, targetDir: target, version: "1.0.0" }))

    assert.ok(existsSync(join(target, "user-skill", "SKILL.md")))
  })

  it("skips a same-named unmanaged directory unless forced", () => {
    const source = makeSource()
    const target = tempDir("codeops-target-")
    makeSkill(target, "make-plan", "# hand written\n")
    writeMarker(target, { version: "1.0.0", skills: ["exec-plan"] })

    const skipped = silence(() =>
      installSkills({ sourceDir: source, targetDir: target, version: "2.0.0" })
    )
    assert.equal(skipped.skipped, 1)

    const forced = silence(() =>
      installSkills({ sourceDir: source, targetDir: target, version: "2.0.0", force: true })
    )
    assert.equal(forced.skipped, 0)
  })

  it("writes nothing during a dry run", () => {
    const source = makeSource()
    const target = tempDir("codeops-target-")

    const counts = silence(() =>
      installSkills({ sourceDir: source, targetDir: target, version: "1.0.0", dryRun: true })
    )

    assert.equal(counts.installed, 2)
    assert.ok(!existsSync(join(target, "make-plan")))
    assert.ok(!existsSync(join(target, MARKER_FILE)))
  })
})

describe("stale skill removal", () => {
  it("removes a marker-owned skill the package no longer ships", () => {
    const source = makeSource(["issues"])
    const target = tempDir("codeops-target-")
    makeSkill(target, "github-issues")
    writeMarker(target, { version: "1.0.0", skills: ["github-issues"] })

    silence(() => installSkills({ sourceDir: source, targetDir: target, version: "2.0.0" }))

    assert.equal(existsSync(join(target, "github-issues")), false)
    assert.deepEqual(readMarker(target).skills, ["issues"])
  })

  it("never touches a same-named directory the marker does not own", () => {
    const source = makeSource(["issues"])
    const target = tempDir("codeops-target-")
    makeSkill(target, "github-issues")
    writeMarker(target, { version: "1.0.0", skills: ["make-plan"] })

    silence(() => installSkills({ sourceDir: source, targetDir: target, version: "2.0.0" }))

    assert.ok(existsSync(join(target, "github-issues", "SKILL.md")))
  })

  it("reports the stale removal in a dry run and changes nothing", () => {
    const source = makeSource(["issues"])
    const target = tempDir("codeops-target-")
    makeSkill(target, "github-issues")
    writeMarker(target, { version: "1.0.0", skills: ["github-issues"] })

    const lines = []
    const log = console.log
    console.log = (...args) => lines.push(args.join(" "))
    try {
      installSkills({ sourceDir: source, targetDir: target, version: "2.0.0", dryRun: true })
    } finally {
      console.log = log
    }

    assert.ok(lines.some((line) => line.includes("would remove") && line.includes("github-issues")))
    assert.ok(existsSync(join(target, "github-issues", "SKILL.md")))
    assert.deepEqual(readMarker(target).skills, ["github-issues"])
    assert.equal(readMarker(target).version, "1.0.0")
  })

  it("removes a stale symlink itself and keeps its target", () => {
    const source = makeSource(["issues"])
    const target = tempDir("codeops-target-")
    const outside = tempDir("codeops-outside-")
    makeSkill(outside, "github-issues")
    symlinkSync(join(outside, "github-issues"), join(target, "github-issues"))
    writeMarker(target, { version: "1.0.0", skills: ["github-issues"] })

    silence(() => installSkills({ sourceDir: source, targetDir: target, version: "2.0.0" }))

    assert.equal(existsSync(join(target, "github-issues")), false)
    assert.ok(existsSync(join(outside, "github-issues", "SKILL.md")))
  })

  it("refuses a marker entry that escapes the skills directory", () => {
    const source = makeSource(["issues"])
    const sandbox = tempDir("codeops-sandbox-")
    const target = join(sandbox, "skills")
    mkdirSync(target)
    writeFileSync(join(sandbox, "sentinel.txt"), "keep\n", "utf-8")
    mkdirSync(join(sandbox, "escape"))
    writeFileSync(join(sandbox, "escape", "sentinel.txt"), "keep\n", "utf-8")

    for (const entry of ["..", "../escape", "a/b", ""]) {
      writeMarker(target, { version: "1.0.0", skills: [entry] })
      assert.throws(
        () => silence(() => installSkills({ sourceDir: source, targetDir: target, version: "2.0.0" })),
        /unsafe entry/,
      )
      assert.ok(existsSync(join(sandbox, "sentinel.txt")), `${entry} must not delete the parent`)
      assert.ok(existsSync(join(sandbox, "escape", "sentinel.txt")), `${entry} must not delete a sibling`)
    }
  })

  it("reports a retired directory the marker does not own", () => {
    const source = makeSource(["issues"])
    const target = tempDir("codeops-target-")
    makeSkill(target, "github-issues")
    writeMarker(target, { version: "1.0.0", skills: ["make-plan"] })

    const lines = []
    const log = console.log
    console.log = (...args) => lines.push(args.join(" "))
    try {
      installSkills({ sourceDir: source, targetDir: target, version: "2.0.0" })
    } finally {
      console.log = log
    }

    assert.ok(
      lines.some(
        (line) =>
          line.includes("skipped (not managed by opencode-codeops)") && line.includes("github-issues"),
      ),
      "an unowned retired directory must be reported",
    )
  })

  it("keeps the marker and installs nothing when a stale removal fails", () => {
    if (typeof process.getuid === "function" && process.getuid() === 0) return
    const source = makeSource(["issues"])
    const target = tempDir("codeops-target-")
    makeSkill(target, "github-issues")
    writeMarker(target, { version: "1.0.0", skills: ["github-issues"] })
    chmodSync(target, 0o500)
    try {
      assert.throws(() => silence(() => installSkills({ sourceDir: source, targetDir: target, version: "2.0.0" })))
    } finally {
      chmodSync(target, 0o700)
    }
    assert.deepEqual(readMarker(target).skills, ["github-issues"])
    assert.equal(existsSync(join(target, "issues")), false)
  })
})

describe("uninstallSkills", () => {
  it("removes only managed skills and the marker", () => {
    const source = makeSource()
    const target = tempDir("codeops-target-")
    silence(() => installSkills({ sourceDir: source, targetDir: target, version: "1.0.0" }))
    makeSkill(target, "user-skill")

    const result = silence(() => uninstallSkills({ targetDir: target }))

    assert.deepEqual(result.removed, ["exec-plan", "make-plan"])
    assert.ok(!existsSync(join(target, "make-plan")))
    assert.ok(existsSync(join(target, "user-skill", "SKILL.md")))
    assert.ok(!existsSync(join(target, MARKER_FILE)))
  })

  it("refuses to guess when no marker is present", () => {
    const target = tempDir("codeops-target-")
    makeSkill(target, "make-plan")

    const result = uninstallSkills({ targetDir: target })

    assert.equal(result.error, "no opencode-codeops marker found")
    assert.ok(existsSync(join(target, "make-plan", "SKILL.md")))
  })
})

describe("parseArgs", () => {
  it("defaults to install and accepts the documented forms", () => {
    const alias = parseArgs(["install-skills", "--project", "--force"])
    assert.equal(alias.command, "install")
    assert.equal(alias.options.project, true)
    assert.equal(alias.options.force, true)

    assert.equal(parseArgs(["status"]).command, "status")
    assert.equal(parseArgs(["uninstall", "--dry-run"]).command, "uninstall")
    assert.equal(parseArgs(["--help"]).options.help, true)
    assert.equal(parseArgs(["bogus"]).error, "unknown command 'bogus'")
  })
})

describe("main", () => {
  it("installs into an explicit target and reports success", () => {
    const source = makeSource()
    const target = tempDir("codeops-target-")

    const code = silence(() => main(["install", "--target", target], { source, version: "1.2.3" }))

    assert.equal(code, 0)
    assert.equal(readMarker(target).version, "1.2.3")
  })
})

describe("symlinked target guard", () => {
  /** Builds a source tree plus a real target and a symlink pointing at it. */
  function makeLinkedTarget() {
    const source = makeSource(["make-plan"])
    const real = tempDir("codeops-real-")
    const link = join(tempDir("codeops-link-"), "skills")
    symlinkSync(real, link, "dir")
    return { source, real, link }
  }

  it("refuses install through a symlinked target unless forced", () => {
    const { source, real, link } = makeLinkedTarget()

    const refused = silence(() =>
      main(["install", "--target", link], { source, version: "1.0.0" })
    )
    assert.equal(refused, 2)
    assert.ok(!existsSync(join(real, MARKER_FILE)))

    const forced = silence(() =>
      main(["install", "--target", link, "--force"], { source, version: "1.0.0" })
    )
    assert.equal(forced, 0)
    assert.ok(existsSync(join(real, MARKER_FILE)))
  })

  it("refuses uninstall through a symlinked target unless forced", () => {
    const { source, real, link } = makeLinkedTarget()
    silence(() => main(["install", "--target", link, "--force"], { source, version: "1.0.0" }))

    const refused = silence(() => main(["uninstall", "--target", link]))
    assert.equal(refused, 2)
    assert.ok(existsSync(join(real, "make-plan")))

    const forced = silence(() => main(["uninstall", "--target", link, "--force"]))
    assert.equal(forced, 0)
    assert.ok(!existsSync(join(real, "make-plan")))
  })

  it("allows status on a symlinked target", () => {
    const { source, link } = makeLinkedTarget()
    silence(() => main(["install", "--target", link, "--force"], { source, version: "1.0.0" }))

    assert.equal(silence(() => main(["status", "--target", link], { source })), 0)
  })
})
