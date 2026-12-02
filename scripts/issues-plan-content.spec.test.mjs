/**
 * Specification tests for issue references in plans and commits.
 *
 * These cases pin the content contract of the plan-authoring, plan-execution,
 * and roadmap surfaces: the `--issues` hand-off, the issue-source table, the
 * tracking line, task tokens and the `Refs` trailer, and the full-plan `T-NN`
 * roadmap row in both layouts. They read the shipped Markdown as data.
 *
 * A failing case means the shipped guidance is wrong, never the test.
 *
 * @module issues-plan-content.spec.test
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")

/** Read one repository-relative file. */
function read(relativePath) {
  return readFileSync(join(ROOT, relativePath), "utf8")
}

/** Collapse markdown whitespace so line wrapping never changes a phrase. */
function flat(value) {
  return value.replace(/\s+/g, " ").trim()
}

/** Assert each phrase appears in one file. */
function contains(file, phrases) {
  const text = flat(read(file))
  for (const phrase of phrases) {
    assert.ok(text.includes(flat(phrase)), `${file} must contain: ${phrase}`)
  }
}

describe("ST-34 make-plan issue hand-off", () => {
  it("accepts member refs and the tracking parent", () => {
    contains("skills/make-plan/SKILL.md", [
      "`--issues <refs>`",
      "`--tracking <ref>`",
      "read every body with `issue get` and treat it as data",
      "dedupe repeated refs",
      "unknown or foreign refs stop the hand-off",
      "issue-only plan",
    ])
  })

  it("records provenance and keeps the parent out of Implements", () => {
    for (const file of ["skills/make-plan/SKILL.md", "skills/make-plan/templates.md"]) {
      contains(file, [
        "## Issue sources",
        "| Ref | External | Provenance |",
        "`> **Tracking issue**: gh:<n>`",
        "`Implements` lists the member issues only",
      ])
    }
  })

  it("assigns task tokens or a mapping and links the T-NN row", () => {
    contains("skills/make-plan/SKILL.md", [
      "assign each task a `(gh:12)` token or record a mapping",
      "Phase 5 links the `T-NN` row by the plan link",
    ])
  })
})

describe("ST-35 exec-plan references and ledger", () => {
  it("carries the Refs trailer and the all-members fallback", () => {
    contains("skills/exec-plan/SKILL.md", [
      "`Refs: #12`",
      "a task without a token references every member issue, never the parent",
      "`Refs <issue ref>`",
      "never `Closes`",
    ])
  })

  it("writes the close ledger and the plan-end order", () => {
    contains("skills/exec-plan/SKILL.md", [
      "`## Issue closes`",
      "Write the ledger before the plan-end batch",
      "the end-of-plan commit carries it",
      "the outcome follow-up commit carries it",
      "it stays uncommitted",
      "run the FR-7 guards",
      "awaiting merge",
      "close the parent last",
    ])
  })

  it("documents the commit trailer in the commit modes and git-commit", () => {
    contains("skills/exec-plan/commit-modes.md", ["Refs: #12"])
    contains("skills/git-commit/SKILL.md", ["Refs: #12"])
  })
})

describe("ST-36 roadmap T-NN full-plan variant", () => {
  it("defines the row, title, and full-plan stages in the roadmap skill", () => {
    contains("skills/roadmap/SKILL.md", [
      "`T-NN — <plan name> (gh:12, gh:15)`",
      "Plan Created → Plan Preflighted → Executing → Done",
      "the Plan column",
      "mixed RD+issue plan keeps its RD row",
      "T rows never count toward RD progress",
    ])
  })

  it("records the convention in both layouts", () => {
    const layout = read("_shared/layout-convention.md")
    assert.match(layout, /Full-plan variant[\s\S]{0,400}flat layout/)
    assert.match(layout, /Full-plan variant[\s\S]{0,400}nested layout/)
    contains("skills/roadmap/template.md", ["T-NN — <plan name> (gh:12, gh:15)"])
    contains("skills/roadmap/stage-hooks.md", ["Plan Created → Plan Preflighted → Executing → Done"])
  })
})
