/**
 * Implementation tests for issue references in plans and roadmap rows.
 *
 * The specification suite pins the published content contract. These cases add
 * the parser and numbering edges around it: repeated and malformed issue refs,
 * a cross-repository ref that must not be split, the two T-NN numbering
 * sequences, and the issue-source table shape.
 *
 * @module issues-plan-content.impl.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const PLAN_SCRIPT = join(ROOT, "scripts", "codeops_plan.py")
const fixtures = []

after(() => {
  while (fixtures.length > 0) rmSync(fixtures.pop(), { recursive: true, force: true })
})

/** Create a fixture root with one plan declaring the given Implements line. */
function planWith(implementsLine) {
  const base = mkdtempSync(join(tmpdir(), "codeops-issue-plan-impl-"))
  fixtures.push(base)
  const planDir = join(base, "plans", "issue-plan")
  mkdirSync(planDir, { recursive: true })
  writeFileSync(
    join(planDir, "00-index.md"),
    `# Issue Plan\n\n> **Implements**: ${implementsLine}\n`,
    "utf8",
  )
  writeFileSync(join(planDir, "99-execution-plan.md"), "# Plan\n\n- [ ] 1.1.1 Do it\n", "utf8")
  return { base, planDir }
}

/** Inspect a plan and return its JSON status. */
function inspect(implementsLine) {
  const { base, planDir } = planWith(implementsLine)
  const result = spawnSync("python3", [PLAN_SCRIPT, "--root", base, "--plan", planDir, "--json"], {
    encoding: "utf8",
  })
  return { status: result.status, payload: JSON.parse(result.stdout).plans[0] }
}

describe("issue target parsing edges", () => {
  it("dedupes a repeated issue ref and keeps one canonicalization warning", () => {
    const { status, payload } = inspect("gh:12, #12, gh:12")
    assert.equal(status, 0)
    assert.deepEqual(payload.implements, ["gh:12"])
    assert.equal(payload.warnings.length, 1)
  })

  it("does not split a cross-repository ref into a second target", () => {
    const { status, payload } = inspect("gh:owner/repo#12")
    assert.equal(status, 0)
    assert.deepEqual(payload.implements, ["gh:owner/repo#12"])
    assert.deepEqual(payload.warnings, [])
  })

  it("ignores malformed issue-shaped text", () => {
    for (const value of ["gh:", "gh:abc", "gh:owner/repo"]) {
      const { status, payload } = inspect(value)
      assert.equal(status, 1, `${value} must not be a valid target`)
      assert.deepEqual(payload.implements, [], `${value} must not parse as a target`)
    }
  })
})

describe("T-NN numbering and source table", () => {
  it("states both numbering sequences", () => {
    const layout = readFileSync(join(ROOT, "_shared", "layout-convention.md"), "utf8")
    assert.match(layout, /next per-feature `T-NN`/)
    assert.match(layout, /flat `T-NN` sequence/)
  })

  it("keeps the issue source table three-columned and the parent outside it", () => {
    const templates = readFileSync(join(ROOT, "skills", "make-plan", "templates.md"), "utf8")
    assert.match(templates, /^\| Ref \| External \| Provenance \|$/m)
    assert.match(templates, /^\| gh:12 \| no \| [^|]+ \|$/m)
    assert.match(templates, /^\| gh:15 \| yes \| [^|]+ \|$/m)
    assert.match(templates, /`> \*\*Tracking issue\*\*: gh:<n>`/)
  })
})
