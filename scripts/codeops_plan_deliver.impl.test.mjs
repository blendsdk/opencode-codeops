/**
 * Implementation tests for `codeops_plan.py deliver-plan`.
 *
 * Covers sorted deterministic discovery, malformed markers/tables, invalid
 * arguments, ref tree nested plans, completeness lists, and the sanctioned
 * hand-edit restore with no parser mutation state.
 *
 * @module codeops_plan_deliver.impl.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const HELPER = join(ROOT, "scripts", "codeops_plan.py")
const TMP_BASE = process.env.CODEOPS_TMPDIR || tmpdir()
const dirs = []

after(() => {
  while (dirs.length > 0) rmSync(dirs.pop(), { recursive: true, force: true })
})

function tempDir() {
  const dir = mkdtempSync(join(TMP_BASE, "codeops-plan-deliver-impl-"))
  dirs.push(dir)
  return dir
}

function runPlan(args) {
  const result = spawnSync("python3", [HELPER, ...args], { encoding: "utf8" })
  let json = null
  try {
    json = JSON.parse(result.stdout)
  } catch {
    json = null
  }
  return { ...result, json }
}

function writeFiles(root, files) {
  for (const [file, content] of Object.entries(files)) {
    const path = join(root, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, content, "utf8")
  }
}

function git(dir, args) {
  const result = spawnSync("git", args, { cwd: dir, encoding: "utf8" })
  assert.equal(result.status, 0, result.stderr || result.stdout)
  return result.stdout.trim()
}

const MARKER = "<!-- codeops:deliver-plan v1 issue=12 -->"

describe("deliver-plan implementation edges", () => {
  it("should return sorted deterministic matches across flat and nested plans", () => {
    const root = tempDir()
    const index = (issue) => `# Plan\n\n> **Implements**: gh:${issue}\n`
    const register = [
      "# Ambiguity Register: P",
      "",
      "> **Status**: ✅ GATE PASSED — all 0 items resolved",
      "",
      "## Deliver questions",
      "",
      MARKER,
      "Base: develop",
      "",
      "| Q | AR | Question | Options | Status | Answer | Comment |",
      "|---|---|---|---|---|---|---|",
      "| Q1 | AR-1 | Q | [\"a\",\"b\"] | open |  |  |",
      "",
    ].join("\n")
    writeFiles(root, {
      "plans/zeta/00-index.md": index(12),
      "codeops/features/alpha/plans/p1/00-ambiguity-register.md": register,
      "plans/alpha/00-index.md": index(12),
    })
    const first = runPlan(["deliver-plan", "--root", root, "--issue", "12", "--json"])
    assert.equal(first.status, 0, first.stdout + first.stderr)
    assert.deepEqual(first.json.matches.map((m) => m.plan), [
      "codeops/features/alpha/plans/p1",
      "plans/alpha",
      "plans/zeta",
    ])
    const second = runPlan(["deliver-plan", "--root", root, "--issue", "12", "--json"])
    assert.deepEqual(second.json, first.json)
  })

  it("should tolerate malformed deliver markers/tables and list missing documents", () => {
    const root = tempDir()
    writeFiles(root, {
      "plans/malformed/00-ambiguity-register.md": [
        "# Ambiguity Register: Broken",
        "",
        "## Deliver questions",
        "",
        MARKER,
        "| Q | AR |",
        "|---|---|",
        "| Q1 | AR-1 |",
        "",
      ].join("\n"),
      "plans/only-index/00-index.md": "# Plan\n\n> **Implements**: gh:12\n",
    })
    const result = runPlan(["deliver-plan", "--root", root, "--issue", "12", "--json"])
    assert.equal(result.status, 0, result.stdout + result.stderr)
    const malformed = result.json.matches.find((m) => m.plan === "plans/malformed")
    assert.equal(malformed.marker, true)
    assert.equal(malformed.gatePassed, false)
    assert.equal(malformed.base, null)
    assert.equal(malformed.openQuestions, 0)
    const onlyIndex = result.json.matches.find((m) => m.plan === "plans/only-index")
    assert.equal(onlyIndex.complete, false)
    assert.ok(onlyIndex.missing.includes("00-ambiguity-register.md"))
    assert.ok(onlyIndex.missing.includes("03-*.md"))
    assert.ok(onlyIndex.missing.includes("99-execution-plan.md"))
  })

  it("should require the register status header rather than quoted gate wording", () => {
    const root = tempDir()
    writeFiles(root, {
      "plans/quoted/00-ambiguity-register.md": [
        "# Ambiguity Register: Q", "",
        "> **Status**: ❌ GATE BLOCKED — 1 items unresolved",
        "> example: ✅ GATE PASSED",
        "",
        "## Deliver questions", "",
        MARKER, "Base: main", "",
        "| Q | AR | Question | Options | Status | Answer | Comment |",
        "|---|---|---|---|---|---|---|", "",
      ].join("\n"),
    })
    const result = runPlan(["deliver-plan", "--root", root, "--issue", "12", "--json"])
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.equal(result.json.matches[0].gatePassed, false)
    assert.equal(result.json.matches[0].complete, false)
  })

  it("should ignore a fenced fake status header in register discovery", () => {
    const root = tempDir()
    writeFiles(root, {
      "plans/fenced/00-ambiguity-register.md": [
        "# Ambiguity Register: F", "",
        "````markdown",
        "> **Status**: ✅ GATE PASSED — fake",
        "```",
        "````", "",
        "> **Status**: ❌ GATE BLOCKED — real",
        "",
        "## Deliver questions", "",
        MARKER, "Base: main", "",
        "| Q | AR | Question | Options | Status | Answer | Comment |",
        "|---|---|---|---|---|---|---|", "",
      ].join("\n"),
    })
    const result = runPlan(["deliver-plan", "--root", root, "--issue", "12", "--json"])
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.equal(result.json.matches[0].gatePassed, false)
  })

  it("should reject malformed arguments and unresolvable refs", () => {
    const root = tempDir()
    for (const args of [
      ["--root", root, "--issue", "0", "--json"],
      ["--root", root, "--issue", "-1", "--json"],
      ["--root", root, "--issue", "12", "--repository", "bad", "--json"],
      ["--root", join(root, "missing"), "--issue", "12", "--json"],
    ]) {
      const result = runPlan(["deliver-plan", ...args])
      assert.equal(result.status, 1, args.join(" "))
      assert.equal(result.json.code, "invalid-input")
    }
    git(root, ["init", "-q", "-b", "main"])
    git(root, ["config", "user.name", "Alice"])
    git(root, ["config", "user.email", "alice@example.com"])
    writeFiles(root, { "README.md": "x\n" })
    git(root, ["add", "-A"])
    git(root, ["commit", "-q", "-m", "init"])
    const badRef = runPlan(["deliver-plan", "--root", root, "--issue", "12", "--ref", "missing-ref", "--json"])
    assert.equal(badRef.status, 1)
    assert.equal(badRef.json.code, "invalid-input")
  })

  it("should read nested plans at a ref and report a complete matching plan", () => {
    const root = tempDir()
    git(root, ["init", "-q", "-b", "main"])
    git(root, ["config", "user.name", "Alice"])
    git(root, ["config", "user.email", "alice@example.com"])
    writeFiles(root, {
      "codeops/features/alpha/plans/p1/00-index.md": "# P1\n\n> **Implements**: gh:12\n",
      "codeops/features/alpha/plans/p1/00-ambiguity-register.md": [
        "# Ambiguity Register: P1",
        "",
        "> **Status**: ✅ GATE PASSED — all 0 items resolved",
        "",
        "## Deliver questions",
        "",
        MARKER,
        "Base: main",
        "",
        "| Q | AR | Question | Options | Status | Answer | Comment |",
        "|---|---|---|---|---|---|---|",
        "",
      ].join("\n"),
      "codeops/features/alpha/plans/p1/01-requirements.md": "# Req\n",
      "codeops/features/alpha/plans/p1/02-current-state.md": "# State\n",
      "codeops/features/alpha/plans/p1/03-01-design.md": "# Design\n",
      "codeops/features/alpha/plans/p1/07-testing-strategy.md": "# Test\n",
      "codeops/features/alpha/plans/p1/99-execution-plan.md": "- [ ] 1.1.1 Task\n",
    })
    git(root, ["add", "-A"])
    git(root, ["commit", "-q", "-m", "plan"])
    const result = runPlan([
      "deliver-plan", "--root", root, "--issue", "12", "--ref", "main", "--json",
    ])
    assert.equal(result.status, 0, result.stdout + result.stderr)
    const match = result.json.matches[0]
    assert.equal(match.plan, "codeops/features/alpha/plans/p1")
    assert.equal(match.complete, true)
    assert.deepEqual(match.missing, [])
    assert.equal(match.base, "main")
  })

  it("should keep open-state mark rejected and restore blocked tasks only by hand edit", () => {
    const root = tempDir()
    const planDir = join(root, "plans", "demo")
    mkdirSync(planDir, { recursive: true })
    writeFileSync(join(planDir, "00-index.md"), "# Plan\n\n> **Implements**: gh:12\n", "utf8")
    const planFile = join(planDir, "99-execution-plan.md")
    const blocked = "# Plan\n\n- [!] 1.1.1 Task 🚫 (Blocked: needs answer; 2026-12-21 15:00)\n"
    writeFileSync(planFile, blocked, "utf8")
    const open = spawnSync("python3", [HELPER, "mark", "--root", root, "--plan", "plans/demo", "--task", "1.1.1", "--state", "open"], { encoding: "utf8" })
    assert.notEqual(open.status, 0)
    assert.equal(readFileSync(planFile, "utf8"), blocked)

    writeFileSync(planFile, blocked.replace("[!]", "[ ]").replace(" 🚫 (Blocked: needs answer; 2026-12-21 15:00)", ""), "utf8")
    const inspected = runPlan(["--root", root, "--plan", "plans/demo", "--json"])
    assert.equal(inspected.status, 0, inspected.stdout + inspected.stderr)
    assert.equal(inspected.json.plans[0].not_started, 1)
    assert.equal(inspected.json.plans[0].blocked, 0)
    assert.deepEqual(inspected.json.plans[0].problems, [])

    const done = spawnSync("python3", [HELPER, "mark", "--root", root, "--plan", "plans/demo", "--task", "1.1.1", "--state", "done"], { encoding: "utf8" })
    assert.equal(done.status, 0, done.stderr)
    assert.match(readFileSync(planFile, "utf8"), /\[x\] 1\.1\.1 Task ✅/)
    const again = spawnSync("python3", [HELPER, "mark", "--root", root, "--plan", "plans/demo", "--task", "1.1.1", "--state", "done"], { encoding: "utf8" })
    assert.equal(again.status, 0, again.stderr)
    assert.equal(readFileSync(planFile, "utf8").split("1.1.1").length - 1, 1)
  })
})
