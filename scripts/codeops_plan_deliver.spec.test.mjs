/**
 * Specification tests for `codeops_plan.py deliver-plan`.
 *
 * Covers marker and Implements discovery in flat and nested layouts,
 * fork-qualified refs, completeness/gate/base/open counts, deterministic
 * ordering, `--ref` tree reads, and existing mark states.
 *
 * This is the specification oracle: a failing case means the parser is
 * wrong, never the test.
 *
 * @module codeops_plan_deliver.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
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
  const dir = mkdtempSync(join(TMP_BASE, "codeops-plan-deliver-"))
  dirs.push(dir)
  return dir
}

function deliverPlan(args) {
  const result = spawnSync("python3", [HELPER, "deliver-plan", ...args], { encoding: "utf8" })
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

function registerFor(issue, base = "develop", { gate = "✅ GATE PASSED", open = 1, answered = 0 } = {}) {
  const rows = []
  for (let index = 1; index <= open; index += 1) {
    rows.push(`| Q${index} | AR-${index} | Question ${index} | ["a","b"] | open |  |  |`)
  }
  for (let index = 1; index <= answered; index += 1) {
    rows.push(`| Q${index + open} | AR-${index + open} | Question ${index} | ["a","b"] | answered | A | https://example.test/c/${index} |`)
  }
  return [
    "# Ambiguity Register: Plan",
    "",
    `> **Status**: ${gate} — items resolved`,
    "",
    "| # | Category | Ambiguity / Gap | Options Presented | Decision | Status |",
    "|---|---|---|---|---|---|",
    "",
    "## Deliver questions",
    "",
    `<!-- codeops:deliver-plan v1 issue=${issue} -->`,
    `Base: ${base}`,
    "",
    "| Q | AR | Question | Options | Status | Answer | Comment |",
    "|---|---|---|---|---|---|---|",
    ...rows,
    "",
  ].join("\n")
}

function completePlan(issueLine, register = null) {
  return {
    "00-index.md": `# Plan\n\n> **Implements**: ${issueLine}\n`,
    "01-requirements.md": "# Requirements\n",
    "02-current-state.md": "# Current State\n",
    "03-01-design.md": "# Design\n",
    "07-testing-strategy.md": "# Testing\n",
    "99-execution-plan.md": "# Execution\n\n- [ ] 1.1.1 Task\n",
    ...(register === null ? {} : { "00-ambiguity-register.md": register }),
  }
}

describe("ST-34/35 flat discovery, refs, and mark states", () => {
  it("should discover marker-only plans with base, gate, completeness, and open counts", () => {
    const root = tempDir()
    writeFiles(root, {
      "plans/parked/00-ambiguity-register.md": registerFor(12, "release", { open: 2, answered: 1 }),
    })
    const result = deliverPlan(["--root", root, "--issue", "12", "--json"])
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.equal(result.json.issue, 12)
    assert.equal(result.json.count, 1)
    const match = result.json.matches[0]
    assert.equal(match.plan, "plans/parked")
    assert.equal(match.marker, true)
    assert.equal(match.implements, false)
    assert.equal(match.gatePassed, true)
    assert.equal(match.complete, false)
    assert.ok(match.missing.includes("99-execution-plan.md"))
    assert.equal(match.base, "release")
    assert.equal(match.openQuestions, 2)
  })

  it("should match gh:N and repository-qualified refs, ignore foreign refs, and count multiple matches", () => {
    const root = tempDir()
    const planTree = (prefix, issueLine) =>
      Object.fromEntries(
        Object.entries(completePlan(issueLine)).map(([name, content]) => [`${prefix}/${name}`, content]),
      )
    writeFiles(root, {
      ...planTree("plans/numeric", "gh:12"),
      ...planTree("plans/qualified", "gh:Org/Proj#12"),
      ...planTree("plans/foreign", "gh:other/proj#12"),
    })
    const numeric = deliverPlan(["--root", root, "--issue", "12", "--json"])
    assert.equal(numeric.json.count, 1)
    assert.equal(numeric.json.matches[0].plan, "plans/numeric")
    assert.equal(numeric.json.matches[0].implements, true)
    assert.equal(numeric.json.matches[0].base, null)
    assert.equal(numeric.json.matches[0].openQuestions, 0)

    const qualified = deliverPlan([
      "--root", root, "--issue", "12", "--repository", "org/proj", "--json",
    ])
    assert.deepEqual(qualified.json.matches.map((m) => m.plan), ["plans/numeric", "plans/qualified"])
    assert.equal(qualified.json.count, 2)
    const foreign = deliverPlan([
      "--root", root, "--issue", "12", "--repository", "org/proj", "--json",
    ])
    assert.equal(foreign.json.matches.some((m) => m.plan === "plans/foreign"), false)

    const none = deliverPlan(["--root", root, "--issue", "13", "--json"])
    assert.equal(none.json.count, 0)
    assert.deepEqual(none.json.matches, [])
  })

  it("should read plans at a ref without checkout, including private refs and recovery", () => {
    const root = tempDir()
    git(root, ["init", "-q", "-b", "main"])
    git(root, ["config", "user.name", "Alice"])
    git(root, ["config", "user.email", "alice@example.com"])
    writeFiles(root, {
      "plans/main-plan/00-index.md": "# Main\n\n> **Implements**: gh:7\n",
      "plans/main-plan/99-execution-plan.md": "- [ ] 1.1.1 Task\n",
    })
    git(root, ["add", "-A"])
    git(root, ["commit", "-q", "-m", "main"])
    git(root, ["checkout", "-q", "-b", "codeops/issue-12"])
    writeFiles(root, {
      "plans/issue-12/00-ambiguity-register.md": registerFor(12, "develop", { open: 1 }),
    })
    git(root, ["add", "-A"])
    git(root, ["commit", "-q", "-m", "branch plan"])
    const branchTip = git(root, ["rev-parse", "HEAD"])
    git(root, ["checkout", "-q", "main"])

    const fromBranch = deliverPlan([
      "--root", root, "--issue", "12", "--ref", "codeops/issue-12", "--json",
    ])
    assert.equal(fromBranch.status, 0, fromBranch.stdout + fromBranch.stderr)
    assert.deepEqual(fromBranch.json.matches.map((m) => m.plan), ["plans/issue-12"])
    assert.equal(fromBranch.json.matches[0].base, "develop")
    assert.equal(fromBranch.json.matches[0].openQuestions, 1)

    git(root, ["update-ref", "refs/codeops/deliver/12", branchTip])
    git(root, ["branch", "-q", "-D", "codeops/issue-12"])
    const fromPrivate = deliverPlan([
      "--root", root, "--issue", "12", "--ref", "refs/codeops/deliver/12", "--json",
    ])
    assert.deepEqual(fromPrivate.json.matches.map((m) => m.plan), ["plans/issue-12"])

    git(root, ["checkout", "-q", "-b", "codeops/issue-99"])
    const noPlan = deliverPlan([
      "--root", root, "--issue", "12", "--ref", "codeops/issue-99", "--json",
    ])
    assert.equal(noPlan.json.count, 0)
    writeFiles(root, {
      "plans/issue-12/00-ambiguity-register.md": registerFor(12, "develop", { open: 1 }),
    })
    assert.equal(deliverPlan(["--root", root, "--issue", "12", "--json"]).json.count, 1)
    assert.equal(deliverPlan([
      "--root", root, "--issue", "12", "--ref", "codeops/issue-99", "--json",
    ]).json.count, 0)

    const badRef = deliverPlan(["--root", root, "--issue", "12", "--ref", "no-such-ref", "--json"])
    assert.equal(badRef.status, 1)
    assert.equal(badRef.json.code, "invalid-input")
  })

  it("should report blocked gate state and keep mark states closed", () => {
    const root = tempDir()
    writeFiles(root, {
      "plans/blocked/00-ambiguity-register.md": registerFor(12, "develop", { gate: "❌ GATE BLOCKED", open: 1 }),
    })
    const result = deliverPlan(["--root", root, "--issue", "12", "--json"]).json
    assert.equal(result.matches[0].gatePassed, false)
    assert.equal(result.matches[0].complete, false)

    const planFile = join(root, "plans/blocked/99-execution-plan.md")
    writeFileSync(planFile, "# Execution\n\n- [ ] 1.1.1 Task\n", "utf8")
    const open = spawnSync("python3", [HELPER, "mark", "--root", root, "--plan", "plans/blocked", "--task", "1.1.1", "--state", "open"], { encoding: "utf8" })
    assert.notEqual(open.status, 0)
    assert.match(open.stderr, /invalid choice|open/i)
    const done = spawnSync("python3", [HELPER, "mark", "--root", root, "--plan", "plans/blocked", "--task", "1.1.1", "--state", "done"], { encoding: "utf8" })
    assert.equal(done.status, 0, done.stderr)
  })
})

describe("ST-36 nested layout discovery", () => {
  it("should report nested plan paths, missing documents, and blocked gates", () => {
    const root = tempDir()
    writeFiles(root, {
      "codeops/features/alpha/plans/p1/00-index.md": "# P1\n\n> **Implements**: gh:12\n",
      "codeops/features/alpha/plans/p1/00-ambiguity-register.md": registerFor(12, "develop", { gate: "❌ GATE BLOCKED", open: 1 }),
    })
    const result = deliverPlan(["--root", root, "--issue", "12", "--json"])
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.equal(result.json.count, 1)
    const match = result.json.matches[0]
    assert.equal(match.plan, "codeops/features/alpha/plans/p1")
    assert.equal(match.gatePassed, false)
    assert.equal(match.complete, false)
    assert.ok(match.missing.includes("07-testing-strategy.md"))
    assert.ok(match.missing.includes("99-execution-plan.md"))
  })
})
