/**
 * Specification tests for `codeops_deliver.py plan-digest` and
 * `preflight-state`.
 *
 * Covers design-artifact selection, execution-owned normalization, path
 * ordering, and preflight report/notes precedence and staleness.
 *
 * This is the specification oracle: a failing case means the helper is
 * wrong, never the test.
 *
 * @module codeops_deliver_digest.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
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

function tempRoot() {
  const dir = mkdtempSync(join(TMP_BASE, "codeops-deliver-digest-"))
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

const PLAN_FILES = {
  "00-index.md": "# Plan\n\n> **Implements**: RD-1\n",
  "01-requirements.md": "# Requirements\n\nScope.\n",
  "02-current-state.md": "# Current State\n\nFacts.\n",
  "03-01-design.md": "# Design\n\nDetails.\n",
  "03-02-more.md": "# More\n\nRules.\n",
  "07-testing-strategy.md": "# Testing\n\nST-1.\n",
  "99-execution-plan.md": [
    "# Execution Plan",
    "",
    "> **Last Updated**: 2026-01-01 00:00",
    "> **Progress**: 0/2 tasks (0%)",
    "",
    "## Phase 1: Demo",
    "",
    "> **Phase baseline tree**: abcdef1234",
    "> **Expected modification set**: `a.py`, `b.py`",
    "> **Scope mode**: strict",
    "> **Reasoning**: high — demo",
    "",
    "- [ ] 1.1.1 First task",
    "- [ ] 1.1.2 Second task",
    "",
  ].join("\n"),
}

function makePlan(files = PLAN_FILES, name = "demo") {
  const root = tempRoot()
  const planDir = join(root, "plans", name)
  mkdirSync(planDir, { recursive: true })
  for (const [file, content] of Object.entries(files)) {
    writeFileSync(join(planDir, file), content, "utf8")
  }
  return { root, planDir, planRel: `plans/${name}` }
}

function digest(fixture) {
  const result = runHelper(["plan-digest", "--root", fixture.root, "--plan-dir", fixture.planRel])
  assert.equal(result.status, 0, result.stdout + result.stderr)
  assert.equal(result.json.ok, true)
  return result.json.digest
}

function preflight(fixture) {
  const result = runHelper(["preflight-state", "--root", fixture.root, "--plan-dir", fixture.planRel])
  assert.equal(result.status, 0, result.stdout + result.stderr)
  return result.json
}

function writePlanFile(fixture, file, content) {
  writeFileSync(join(fixture.planDir, file), content, "utf8")
}

describe("ST-17 plan digest design artifacts and normalization", () => {
  it("should hash sorted plan-relative design artifacts exactly", () => {
    const fixture = makePlan({ "00-index.md": "# Plan\n", "07-testing-strategy.md": "# Tests\n" })
    const files = ["00-index.md", "07-testing-strategy.md"]
    const lines = files.map((file) => {
      const content = file === "00-index.md" ? "# Plan\n" : "# Tests\n"
      return `${file}\n${createHash("sha256").update(content, "utf8").digest("hex")}\n`
    })
    const expected = createHash("sha256").update(lines.join(""), "utf8").digest("hex")
    assert.equal(digest(fixture), expected)
  })

  it("should ignore execution-owned plan metadata and task marks while tracking design changes", () => {
    const fixture = makePlan()
    const base = digest(fixture)

    writePlanFile(fixture, "00-ambiguity-register.md", "# Ambiguity Register\n\nchanged\n")
    writePlanFile(fixture, "05-findings.md", "# Findings\n\nchanged\n")
    writePlanFile(fixture, "00-preflight-report.md", "# Report\n\nchanged\n")
    writePlanFile(fixture, "_preflight-notes.md", "notes\n")
    assert.equal(digest(fixture), base, "register, findings, report, and notes are excluded")

    const executionEdited = PLAN_FILES["99-execution-plan.md"]
      .replace("> **Last Updated**: 2026-01-01 00:00", "> **Last Updated**: 2026-12-21 15:30")
      .replace("> **Progress**: 0/2 tasks (0%)", "> **Progress**: 1/2 tasks (50%)")
      .replace("> **Phase baseline tree**: abcdef1234", "> **Phase baseline tree**: `0123456789` (strict scope)")
      .replace(
        "> **Expected modification set**: `a.py`, `b.py`",
        "> **Expected modification set** (strict scope): `x.py`, `y.py` · scope: strict",
      )
      .replace("- [ ] 1.1.1 First task", "- [x] 1.1.1 First task ✅ (completed: 2026-12-21 15:30)")
      .replace("- [ ] 1.1.2 Second task", "- [~] 1.1.2 Second task ⏳ (implemented: 2026-12-21 15:31)\n- [ ] 1.1.3 Fix CI: retry")
    writePlanFile(fixture, "99-execution-plan.md", executionEdited)
    assert.equal(digest(fixture), base, "execution bookkeeping must not stale the digest")

    writePlanFile(fixture, "99-execution-plan.md", executionEdited.replace("Second task", "Second task changed"))
    assert.notEqual(digest(fixture), base, "substantive task text participates")

    writePlanFile(fixture, "03-01-design.md", "# Design\n\nChanged design.\n")
    assert.notEqual(digest(fixture), base, "design documents participate")
  })

  it("should normalize observed scope-mode and expected-set variants", () => {
    const fixture = makePlan({
      "00-index.md": "# Plan\n",
      "99-execution-plan.md": PLAN_FILES["99-execution-plan.md"],
    })
    const base = digest(fixture)
    const expectedLine = "> **Expected modification set**: `a.py`, `b.py`"
    const variants = [
      PLAN_FILES["99-execution-plan.md"].replace(
        expectedLine,
        "> **Expected modifications**: `rename.py` · **Scope mode**: strict",
      ).replace("> **Scope mode**: strict", "> **Scope mode**: explore"),
      PLAN_FILES["99-execution-plan.md"].replace(
        expectedLine,
        "> **Expected modification set**: `other.py` · scope: strict",
      ).replace("> **Scope mode**: strict", "> **Scope mode**: explore"),
      PLAN_FILES["99-execution-plan.md"]
        .replace("> **Phase baseline tree**: abcdef1234", "> **Phase baseline tree**: `zzzz` (strict scope)")
        .replace(expectedLine, "> **Expected modification set** (strict scope): `x.py`, `y.py`"),
    ]
    for (const text of variants) {
      writePlanFile(fixture, "99-execution-plan.md", text)
      assert.equal(digest(fixture), base)
    }
  })
})

describe("ST-18 preflight state precedence and staleness", () => {
  it("should classify missing, notes-only, in-progress, blocked, current, stale, and legacy reports", () => {
    const fixture = makePlan()
    const planDigest = digest(fixture)
    let state = preflight(fixture)
    assert.deepEqual(state, { ok: true, state: "missing", digest: planDigest, reportDigest: null })

    writePlanFile(fixture, "_preflight-notes.md", "working notes\n")
    state = preflight(fixture)
    assert.equal(state.state, "in-progress")

    writePlanFile(fixture, "00-preflight-report.md", "# Preflight\n\n> **Status**: REVIEW IN PROGRESS — working\n")
    state = preflight(fixture)
    assert.equal(state.state, "in-progress")

    writePlanFile(fixture, "00-preflight-report.md", "# Preflight\n\n> **Status**: ❌ PREFLIGHT BLOCKED — finding\n")
    state = preflight(fixture)
    assert.equal(state.state, "blocked")

    writePlanFile(
      fixture,
      "00-preflight-report.md",
      `# Preflight\n\n> **Status**: ✅ PREFLIGHT PASSED — clean\n> **Plan digest**: ${planDigest}\n`,
    )
    state = preflight(fixture)
    assert.equal(state.state, "current")
    assert.equal(state.reportDigest, planDigest)

    writePlanFile(
      fixture,
      "00-preflight-report.md",
      `# Preflight\n\n> **Status**: ✅ PREFLIGHT PASSED — clean\n> **Plan digest**: ${"0".repeat(64)}\n`,
    )
    state = preflight(fixture)
    assert.equal(state.state, "stale")
    assert.equal(state.reportDigest, "0".repeat(64))

    writePlanFile(fixture, "00-preflight-report.md", "# Preflight\n\n> **Status**: ✅ PREFLIGHT PASSED — legacy\n")
    state = preflight(fixture)
    assert.equal(state.state, "stale")
    assert.equal(state.reportDigest, null)

    writePlanFile(fixture, "00-preflight-report.md", "# Preflight\n\n> **Status**: PASSED — old wording\n")
    state = preflight(fixture)
    assert.equal(state.state, "stale")
  })

  it("should let a completed report beat leftover notes and stale on design changes", () => {
    const fixture = makePlan()
    const planDigest = digest(fixture)
    writePlanFile(fixture, "_preflight-notes.md", "leftover notes\n")
    writePlanFile(
      fixture,
      "00-preflight-report.md",
      `# Preflight\n\n> **Status**: ✅ PREFLIGHT PASSED WITH NOTES — clean\n> **Plan digest**: ${planDigest}\n`,
    )
    assert.equal(preflight(fixture).state, "current")

    writePlanFile(
      fixture,
      "00-preflight-report.md",
      "# Preflight\n\n> **Status**: ❌ PREFLIGHT BLOCKED — blocked\n",
    )
    assert.equal(preflight(fixture).state, "blocked")

    writePlanFile(
      fixture,
      "00-preflight-report.md",
      `# Preflight\n\n> **Status**: ✅ PREFLIGHT PASSED — clean\n> **Plan digest**: ${planDigest}\n`,
    )
    writePlanFile(fixture, "03-01-design.md", "# Design\n\nNew substantive design.\n")
    const stale = preflight(fixture)
    assert.equal(stale.state, "stale")
    assert.equal(stale.reportDigest, planDigest)
  })
})
