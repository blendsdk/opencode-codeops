/**
 * Specification tests for `codeops_deliver.py stage`.
 *
 * Covers stage order, preflight states, incomplete tasks, exact delivery
 * evidence, head currency via ledger-only commits, cleanliness flags, close
 * ledger, CI closure, and roadmap state.
 *
 * This is the specification oracle: a failing case means the helper is
 * wrong, never the test.
 *
 * @module codeops_deliver_stage.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const HELPER = join(ROOT, "scripts", "codeops_deliver.py")
const TMP_BASE = process.env.CODEOPS_TMPDIR || tmpdir()
const roots = []

after(() => {
  while (roots.length > 0) rmSync(roots.pop(), { recursive: true, force: true })
})

function tempDir() {
  const dir = mkdtempSync(join(TMP_BASE, "codeops-deliver-stage-"))
  roots.push(dir)
  return dir
}

function runHelper(args) {
  const result = spawnSync("python3", [HELPER, ...args], { encoding: "utf8" })
  let json = null
  try {
    json = JSON.parse(result.stdout)
  } catch {
    json = null
  }
  return { ...result, json }
}

function git(cwd, args) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8" })
  assert.equal(result.status, 0, result.stderr || result.stdout)
  return result.stdout.trim()
}

const PLAN_DOCS = {
  "00-index.md": "# Demo Plan\n\n> **Implements**: RD-1\n",
  "00-ambiguity-register.md": "# Ambiguity Register: Demo\n\n> **Status**: ✅ GATE PASSED — all 0 items resolved\n\n| # | Category | Ambiguity / Gap | Options Presented | Decision | Status |\n|---|---|---|---|---|---|\n",
  "01-requirements.md": "# Requirements\n",
  "02-current-state.md": "# Current State\n",
  "03-01-design.md": "# Design\n",
  "07-testing-strategy.md": "# Testing\n",
  "99-execution-plan.md": "# Execution Plan\n\n- [x] 1.1.1 One\n- [x] 1.1.2 Two\n",
}

const PASS_REPORT = "> **Status**: ✅ PREFLIGHT PASSED — clean\n";

function writeFiles(root, files) {
  for (const [file, content] of Object.entries(files)) {
    const path = join(root, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, content, "utf8")
  }
}

function makeRepo({ tasks = "[x]", ciClosure = "settled", evidence = true, closeLedger = true, roadmap = "absent" } = {}) {
  const root = tempDir()
  git(root, ["init", "-q"])
  git(root, ["config", "user.name", "Test User"])
  git(root, ["config", "user.email", "test@example.com"])
  const files = Object.fromEntries(
    Object.entries(PLAN_DOCS).map(([file, content]) => [`plans/demo/${file}`, content]),
  )
  files["plans/demo/99-execution-plan.md"] = `# Execution Plan\n\n- ${tasks} 1.1.1 One\n- ${tasks} 1.1.2 Two\n`
  writeFiles(root, files)
  const digest = runHelper(["plan-digest", "--root", root, "--plan-dir", "plans/demo"]).json.digest
  const findings = []
  if (evidence) {
    findings.push("## Delivery verification", "", "- final-verify: pass", `- verified-head: ${"0".repeat(40)}`, "- verified-at: 2026-12-21 15:00", `- ci-closure: ${ciClosure}`, "")
  }
  if (closeLedger) {
    findings.push("## Issue closes", "", "| Issue | PR | Commits | Branch | State |", "|---|---|---|---|---|", "| #12 | — | 0000 | codeops/issue-12 | awaiting merge |", "")
  }
  files["plans/demo/05-findings.md"] = findings.length ? `# Findings\n\n${findings.join("\n")}` : "# Findings\n"
  files["plans/demo/00-preflight-report.md"] = `# Preflight\n\n${PASS_REPORT}> **Plan digest**: ${digest}\n`
  if (roadmap === "done") files["plans/00-roadmap.md"] = "| RD-1 | Demo | ... |\n"
  writeFiles(root, files)
  git(root, ["add", "-A"])
  git(root, ["commit", "-q", "-m", "base"])
  return { root, planRel: "plans/demo", head: git(root, ["rev-parse", "HEAD"]) }
}

function stage(fixture, overrides = {}) {
  const value = {
    "open-questions": 0,
    "current-head": fixture.head || "a".repeat(40),
    "outcome-pushed": true,
    "worktree-clean": true,
    "evidence-committed": true,
    "roadmap-state": "absent",
    ...overrides,
  }
  const args = [
    "stage", "--root", fixture.root, "--plan-dir", fixture.planRel || "plans/demo",
    "--open-questions", String(value["open-questions"]),
    "--current-head", value["current-head"],
    "--outcome-pushed", String(value["outcome-pushed"]),
    "--worktree-clean", String(value["worktree-clean"]),
    "--evidence-committed", String(value["evidence-committed"]),
    "--roadmap-state", value["roadmap-state"],
  ]
  return runHelper(args)
}

function setFindings(fixture, content) {
  writeFileSync(join(fixture.root, "plans/demo/05-findings.md"), content, "utf8")
}

const PASS_VERIFICATION = [
  "## Delivery verification",
  "",
  "- final-verify: pass",
  `- verified-head: ${"0".repeat(40)}`,
  "- verified-at: 2026-12-21 15:00",
  "- ci-closure: settled",
].join("\n")
const CLOSE_LEDGER = [
  "## Issue closes",
  "",
  "| Issue | PR | Commits | Branch | State |",
  "|---|---|---|---|---|",
  "| #12 | — | 0000 | codeops/issue-12 | awaiting merge |",
].join("\n")

describe("ST-27 stage order, plan, preflight, and parked states", () => {
  it("should return parked for open questions before any plan work", () => {
    const fixture = { root: tempDir(), planRel: "plans/missing" }
    const result = stage(fixture, { "open-questions": 2 })
    assert.equal(result.status, 0, result.stdout)
    assert.deepEqual(result.json, { ok: true, stage: "parked", reason: "questions-open" })
  })

  it("should return plan for missing documents or an unpassed gate", () => {
    const missing = makeRepo()
    rmSync(join(missing.root, "plans/demo/07-testing-strategy.md"))
    assert.deepEqual(stage(missing, { "current-head": missing.head }).json, {
      ok: true, stage: "plan", reason: null,
    })
    const blocked = makeRepo()
    writeFileSync(
      join(blocked.root, "plans/demo/00-ambiguity-register.md"),
      "# Ambiguity Register: Demo\n\n> **Status**: ❌ GATE BLOCKED — 1 items unresolved\n",
      "utf8",
    )
    assert.equal(stage(blocked, { "current-head": blocked.head }).json.stage, "plan")
  })

  it("should classify missing, in-progress, blocked, stale, and current preflight states", () => {
    const fixture = makeRepo({ tasks: "[ ]" })
    const reportPath = join(fixture.root, "plans/demo/00-preflight-report.md")
    const digest = runHelper(["plan-digest", "--root", fixture.root, "--plan-dir", fixture.planRel]).json.digest
    rmSync(reportPath)
    assert.equal(stage(fixture, { "current-head": fixture.head }).json.stage, "preflight")

    writeFileSync(join(fixture.root, "plans/demo/_preflight-notes.md"), "notes\n", "utf8")
    assert.equal(stage(fixture, { "current-head": fixture.head }).json.stage, "preflight-continue")

    writeFileSync(reportPath, "# Preflight\n\n> **Status**: ❌ PREFLIGHT BLOCKED — finding\n", "utf8")
    assert.deepEqual(stage(fixture, { "current-head": fixture.head }).json, {
      ok: true, stage: "stopped", reason: "preflight-blocked",
    })

    writeFileSync(reportPath, `# Preflight\n\n${PASS_REPORT}> **Plan digest**: ${"0".repeat(64)}\n`, "utf8")
    assert.deepEqual(stage(fixture, { "current-head": fixture.head }).json, {
      ok: true, stage: "preflight-rescan", reason: null,
    })

    writeFileSync(reportPath, `# Preflight\n\n${PASS_REPORT}> **Plan digest**: ${digest}\n`, "utf8")
    assert.deepEqual(stage(fixture, { "current-head": fixture.head }).json, {
      ok: true, stage: "exec", reason: null,
    })
  })

  it("should route incomplete or blocked tasks to exec", () => {
    for (const task of ["[ ]", "[~]", "[!]"]) {
      const fixture = makeRepo()
      writeFiles(fixture.root, {
        "plans/demo/99-execution-plan.md": `# Execution Plan\n\n- ${task} 1.1.1 One\n- [x] 1.1.2 Two\n`,
      })
      // Keep the report digest current after changing the task marker line.
      const digest = runHelper(["plan-digest", "--root", fixture.root, "--plan-dir", fixture.planRel]).json.digest
      writeFiles(fixture.root, {
        "plans/demo/00-preflight-report.md": `# Preflight\n\n${PASS_REPORT}> **Plan digest**: ${digest}\n`,
      })
      assert.deepEqual(stage(fixture, { "current-head": fixture.head }).json, {
        ok: true, stage: "exec", reason: null,
      }, task)
    }
  })
})

describe("ST-27 done predicate and exact evidence", () => {
  it("should require exact passing delivery verification bullets and a close ledger", () => {
    const fixture = makeRepo()
    const zeroHead = "0".repeat(40)
    setFindings(fixture, `# Findings\n\n${PASS_VERIFICATION}\n\n${CLOSE_LEDGER}\n`)
    assert.deepEqual(stage(fixture, { "current-head": zeroHead }).json, {
      ok: true, stage: "done", reason: "verified",
    })

    const malformed = [
      PASS_VERIFICATION.replace("- final-verify: pass", "- final-verify: fail"),
      PASS_VERIFICATION.replace(`- verified-head: ${"0".repeat(40)}`, "- verified-head: abc"),
      PASS_VERIFICATION.replace("- verified-at: 2026-12-21 15:00", "- verified-at: yesterday"),
      PASS_VERIFICATION.replace("- ci-closure: settled", "- ci-closure: maybe"),
      PASS_VERIFICATION.replace("- ci-closure: settled\n", ""),
      "# Findings\n\n" + CLOSE_LEDGER,
    ]
    for (const content of malformed) {
      setFindings(fixture, `${content}\n`)
      assert.equal(stage(fixture, { "current-head": fixture.head }).json.stage, "exec", content)
    }

    setFindings(fixture, `# Findings\n\n${PASS_VERIFICATION}\n`)
    assert.equal(stage(fixture, { "current-head": zeroHead }).json.stage, "exec")
    setFindings(fixture, `# Findings\n\n${PASS_VERIFICATION}\n\n## Issue closes\n\n| Issue | PR | Commits | Branch | State |\n|---|---|---|---|---|\n`)
    assert.equal(stage(fixture, { "current-head": zeroHead }).json.stage, "exec")
  })

  it("should accept verified-head current or ancestor with ledger-only commits, not code commits", () => {
    const fixture = makeRepo()
    setFindings(fixture, `# Findings\n\n${PASS_VERIFICATION.replace("0".repeat(40), fixture.head)}\n\n${CLOSE_LEDGER}\n`)
    git(fixture.root, ["add", "-A"])
    git(fixture.root, ["commit", "-q", "-m", "evidence"])
    const verifiedHead = git(fixture.root, ["rev-parse", "HEAD"])
    setFindings(fixture, `# Findings\n\n${PASS_VERIFICATION.replace("0".repeat(40), verifiedHead)}\n\n${CLOSE_LEDGER}\n`)
    git(fixture.root, ["add", "-A"])
    git(fixture.root, ["commit", "-q", "-m", "complete evidence"])
    fixture.head = verifiedHead
    assert.equal(stage(fixture, { "current-head": git(fixture.root, ["rev-parse", "HEAD"]) }).json.stage, "done")

    writeFiles(fixture.root, { "plans/00-roadmap.md": "| RD-1 | Demo |\n" })
    git(fixture.root, ["add", "-A"])
    git(fixture.root, ["commit", "-q", "-m", "roadmap row"])
    assert.equal(stage(fixture, { "current-head": git(fixture.root, ["rev-parse", "HEAD"]) }).json.stage, "done")

    writeFiles(fixture.root, { "src/app.js": "console.log('changed')\n" })
    git(fixture.root, ["add", "-A"])
    git(fixture.root, ["commit", "-q", "-m", "code change"])
    const codeHead = git(fixture.root, ["rev-parse", "HEAD"])
    assert.equal(stage(fixture, { "current-head": codeHead }).json.stage, "exec")

  })

  it("should require clean/committed/pushed flags, settled CI, and non-pending roadmap", () => {
    const fixture = makeRepo({ ciClosure: "red" })
    setFindings(fixture, `# Findings\n\n${PASS_VERIFICATION.replace("- ci-closure: settled", "- ci-closure: red").replace("0".repeat(40), fixture.head)}\n\n${CLOSE_LEDGER}\n`)
    assert.deepEqual(stage(fixture, { "current-head": fixture.head }).json, {
      ok: true, stage: "stopped", reason: "ci-red",
    })
    setFindings(fixture, `# Findings\n\n${PASS_VERIFICATION.replace("- ci-closure: settled", "- ci-closure: active").replace("0".repeat(40), fixture.head)}\n\n${CLOSE_LEDGER}\n`)
    assert.equal(stage(fixture, { "current-head": fixture.head }).json.stage, "exec")
    setFindings(fixture, `# Findings\n\n${PASS_VERIFICATION.replace("0".repeat(40), fixture.head)}\n\n${CLOSE_LEDGER}\n`)
    for (const overrides of [
      { "worktree-clean": false },
      { "evidence-committed": false },
      { "outcome-pushed": false },
      { "roadmap-state": "pending" },
    ]) {
      assert.deepEqual(stage(fixture, { "current-head": fixture.head, ...overrides }).json, {
        ok: true, stage: "exec", reason: null,
      }, JSON.stringify(overrides))
    }
    assert.deepEqual(stage(fixture, { "current-head": fixture.head, "roadmap-state": "done" }).json, {
      ok: true, stage: "done", reason: "verified",
    })
    assert.deepEqual(stage(fixture, { "current-head": fixture.head, "roadmap-state": "absent" }).json, {
      ok: true, stage: "done", reason: "verified",
    })
  })
})
