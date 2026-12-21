/**
 * Specification tests for `codeops_deliver.py register-init`.
 *
 * Covers fresh plan/register creation, insertion after the shared register
 * table and before resolution notes, idempotence, marker conflicts, malformed
 * sections, and plan-path containment.
 *
 * This is the specification oracle: a failing case means the helper is
 * wrong, never the test.
 *
 * @module codeops_deliver_register.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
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

function makeRoot() {
  const dir = mkdtempSync(join(TMP_BASE, "codeops-deliver-register-"))
  roots.push(dir)
  return dir
}

function runHelper(root, args) {
  const result = spawnSync("python3", [HELPER, ...args, "--root", root], { encoding: "utf8" })
  let json = null
  try {
    json = JSON.parse(result.stdout)
  } catch {
    json = null
  }
  return { ...result, json }
}

function registerInit(root, planDir, issue = 12, base = "develop") {
  return runHelper(root, [
    "register-init", "--plan-dir", planDir, "--issue", String(issue), "--base", base,
  ])
}

const MARKER = "<!-- codeops:deliver-plan v1 issue=12 -->"
const TABLE_HEADER = "| Q | AR | Question | Options | Status | Answer | Comment |"

describe("ST-19 register-init creation and placement", () => {
  it("should create the plan folder, standard register, deliver marker, base, and table", () => {
    const root = makeRoot()
    const result = registerInit(root, "plans/issue-12")
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.equal(result.json.ok, true)
    assert.equal(result.json.planDir, "plans/issue-12")
    assert.equal(result.json.base, "develop")
    assert.equal(result.json.marker, MARKER)
    assert.equal(result.json.register, "plans/issue-12/00-ambiguity-register.md")

    const text = readFileSync(join(root, "plans/issue-12/00-ambiguity-register.md"), "utf8")
    assert.match(text, /^#+ Ambiguity Register:/m)
    assert.match(text, /^> \*\*Status\*\*: /m)
    assert.match(text, /^\| # \| Category \| Ambiguity \/ Gap \| Options Presented \| (?:User Decision|Decision) \| Status \|$/m)
    assert.match(text, /^## Deliver questions$/m)
    assert.ok(text.includes(MARKER))
    assert.match(text, /^Base: develop$/m)
    assert.ok(text.includes(TABLE_HEADER))
    assert.ok(text.indexOf("## Deliver questions") > text.indexOf("| # | Category |"))
  })

  it("should insert before resolution notes and preserve every existing byte", () => {
    const root = makeRoot()
    const planDir = join(root, "plans", "issue-12")
    mkdirSync(planDir, { recursive: true })
    const original = [
      "# Ambiguity Register: Existing",
      "",
      "> **Status**: ✅ GATE PASSED — all 1 items resolved",
      "",
      "| # | Category | Ambiguity / Gap | Options Presented | Decision | Status |",
      "|---|----------|-----------------|-------------------|----------|--------|",
      "| 1 | Scope | Existing row | A / B | Chosen | ✅ Resolved |",
      "",
      "## Resolution notes",
      "",
      "**AR-1.** Keep me.",
      "",
    ].join("\n")
    writeFileSync(join(planDir, "00-ambiguity-register.md"), original, "utf8")
    const result = registerInit(root, "plans/issue-12")
    assert.equal(result.status, 0, result.stdout + result.stderr)
    const text = readFileSync(join(planDir, "00-ambiguity-register.md"), "utf8")
    assert.ok(text.includes("| 1 | Scope | Existing row | A / B | Chosen | ✅ Resolved |"))
    assert.ok(text.includes("**AR-1.** Keep me."))
    assert.ok(text.indexOf("## Deliver questions") > text.indexOf("| 1 | Scope"))
    assert.ok(text.indexOf("## Deliver questions") < text.indexOf("## Resolution notes"))
    assert.ok(text.includes("> **Status**: ✅ GATE PASSED — all 1 items resolved"))
  })

  it("should be idempotent byte-for-byte on a second run", () => {
    const root = makeRoot()
    assert.equal(registerInit(root, "plans/issue-12").status, 0)
    const path = join(root, "plans/issue-12/00-ambiguity-register.md")
    const first = readFileSync(path, "utf8")
    const second = registerInit(root, "plans/issue-12")
    assert.equal(second.status, 0, second.stdout)
    assert.equal(readFileSync(path, "utf8"), first)
  })
})

describe("ST-19 register-init refusals", () => {
  it("should refuse a conflicting marker and duplicate markers without changing bytes", () => {
    const root = makeRoot()
    const planDir = join(root, "plans", "issue-12")
    mkdirSync(planDir, { recursive: true })
    const path = join(planDir, "00-ambiguity-register.md")
    const conflict = [
      "# Ambiguity Register: Conflict",
      "",
      "| # | Category | Ambiguity / Gap | Options Presented | Decision | Status |",
      "|---|----------|-----------------|-------------------|----------|--------|",
      "| 1 | Scope | Row | A / B | Chosen | ✅ Resolved |",
      "",
      "## Deliver questions",
      "",
      "<!-- codeops:deliver-plan v1 issue=99 -->",
      "Base: main",
      "",
      TABLE_HEADER,
      "|---|----|----------|---------|--------|--------|---------|",
      "",
    ].join("\n")
    writeFileSync(path, conflict, "utf8")
    const refused = registerInit(root, "plans/issue-12")
    assert.equal(refused.status, 1)
    assert.equal(refused.json.ok, false)
    assert.equal(refused.json.code, "invalid-register")
    assert.equal(readFileSync(path, "utf8"), conflict)

    const duplicate = `${conflict.replace("issue=99", "issue=12")}\n${MARKER}\n`
    writeFileSync(path, duplicate, "utf8")
    const second = registerInit(root, "plans/issue-12")
    assert.equal(second.status, 1)
    assert.equal(second.json.code, "invalid-register")
    assert.equal(readFileSync(path, "utf8"), duplicate)
  })

  it("should refuse plan directories that escape the repository root", () => {
    const root = makeRoot()
    const outside = join(root, "..", `codeops-deliver-escape-${process.pid}`)
    const result = registerInit(root, "../codeops-deliver-escape")
    assert.equal(result.status, 1)
    assert.equal(result.json.code, "invalid-input")
    assert.equal(existsSync(outside), false)
  })

  it("should refuse an invalid base branch and malformed deliver sections", () => {
    const badBase = registerInit(makeRoot(), "plans/issue-12", 12, "bad:ref")
    assert.equal(badBase.status, 1)
    assert.equal(badBase.json.code, "invalid-input")

    const root = makeRoot()
    const planDir = join(root, "plans", "issue-12")
    mkdirSync(planDir, { recursive: true })
    const malformed = [
      "# Ambiguity Register: Broken",
      "",
      "| # | Category | Ambiguity / Gap | Options Presented | Decision | Status |",
      "|---|----------|-----------------|-------------------|----------|--------|",
      "",
      "## Deliver questions",
      "",
      MARKER,
      "Base: develop",
      "",
      "| Q | AR | Question |",
      "|---|---|---|",
      "",
    ].join("\n")
    writeFileSync(join(planDir, "00-ambiguity-register.md"), malformed, "utf8")
    const result = registerInit(root, "plans/issue-12")
    assert.equal(result.status, 1)
    assert.equal(result.json.code, "invalid-register")
  })
})
