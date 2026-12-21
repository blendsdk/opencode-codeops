/**
 * Specification tests for the `organize-tests` adoption skill.
 *
 * The skill edits a project's test map, AGENTS.md, and CI additively. These
 * tests pin the safety contract and the reference structure before the skill
 * text exists.
 *
 * @module organize-tests-content.spec.test
 */

import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { describe, it } from "node:test"

const ROOT = new URL("..", import.meta.url).pathname
const SKILL = "skills/organize-tests/SKILL.md"

/** Read a repository file. */
function read(relativePath) {
  return readFileSync(join(ROOT, relativePath), "utf8")
}

/** Collapse Markdown wrapping for phrase checks. */
function flat(text) {
  return text.replace(/\s+/g, " ")
}

/** Assert every phrase is present. */
function containsAll(text, phrases, label) {
  const value = flat(text)
  for (const phrase of phrases) {
    assert.ok(value.includes(flat(phrase)), `${label} must contain: ${phrase}`)
  }
}

/** Extract relative Markdown links from a document. */
function relativeLinks(text) {
  return [...text.matchAll(/\]\(([^)]+)\)/g)]
    .map((match) => match[1])
    .filter((link) => !link.startsWith("http") && !link.startsWith("#"))
}

describe("ST-43 skill entry point", () => {
  it("exists with the required frontmatter", () => {
    assert.ok(existsSync(join(ROOT, SKILL)))
    const text = read(SKILL)
    assert.match(text, /^---\nname: organize-tests\n/m)
    assert.match(text, /description: .*test-impact map/)
  })

  it("documents every mode", () => {
    containsAll(
      read(SKILL),
      ["--dry-run", "--check", "--refresh", "--shadow", "--audit", "--no-ci", "--custom"],
      SKILL,
    )
  })

  it("documents the protocol from inventory through audit", () => {
    containsAll(
      read(SKILL),
      [
        "Preflight",
        "Inventory tests",
        "Propose slices",
        "Derive dependencies",
        "Assign tiers",
        "Synthesize commands",
        "Preview",
        "Shadow",
        "Apply with staging",
        "Verify",
        "Refresh/audit",
      ],
      SKILL,
    )
  })
})

describe("ST-44 and ST-45 language adapters", () => {
  it("covers Node, Rust, Python, Go, JVM, .NET, C/C++, and custom runners", () => {
    containsAll(
      read("skills/organize-tests/references/language-adapters.md"),
      ["node --test", "cargo test", "pytest", "go test", "gradlew", "dotnet test", "ctest", "Custom"],
      "language adapters",
    )
  })

  it("explains target-based groups and omitted tests", () => {
    containsAll(
      read("skills/organize-tests/references/language-adapters.md"),
      ["target-based", "may omit", "`tests`", "sources"],
      "language adapters",
    )
  })
})

describe("ST-46 shadow adoption", () => {
  it("refuses adoption on a missed failure", () => {
    containsAll(
      read("skills/organize-tests/references/shadow-mode.md"),
      ["zero missed failures", "escaped", "refuse", "never enable"],
      "shadow mode",
    )
  })
})

describe("ST-47 map health", () => {
  it("covers orphans, overlaps, missing task tiers, and slow groups", () => {
    containsAll(
      read("skills/organize-tests/references/map-health.md"),
      ["orphan", "overlap", "task tier", "slow", "`check --strict`"],
      "map health",
    )
  })
})

describe("ST-48 testing block ownership", () => {
  it("makes organize-tests the sole writer and analyze-project a preserver", () => {
    containsAll(
      read("skills/organize-tests/references/agents-testing-block.md"),
      ["CODEOPS-TESTING", "sole writer", "preserves", "byte-for-byte", "never render"],
      "testing block reference",
    )
  })

  it("documents the optional Test slices table", () => {
    containsAll(
      read("skills/organize-tests/references/agents-testing-block.md"),
      ["Test slices", "slice", "tier", "sources", "gate"],
      "testing block reference",
    )
  })
})

describe("ST-66 metrics", () => {
  it("limits metrics to content-free fields", () => {
    containsAll(
      read(SKILL),
      ["--metrics", "gate", "selected/total", "budget", "fallback", "map hash"],
      SKILL,
    )
  })
})

describe("ST-69 and ST-70 test design guidance", () => {
  it("documents selection-aware design rules in the skill entry", () => {
    const text = read(SKILL)
    containsAll(
      text,
      [
        "Test design guidance",
        "stable test identity",
        "one behavior owner",
        "explicit inputs and environment",
        "cost tier",
        "fast/slow split",
        "meaningful failure",
        "independent oracle",
        "no implementation-mirroring tests",
        "real local objects",
        "fixed fixtures",
        "reproducible seeds",
        "never the behavior under test",
        "changes no map schema, selector rule, audit output, or full gate",
      ],
      SKILL,
    )
    for (const link of [
      "](references/test-design.md)",
      "](../../_shared/spec-first-ordering.md)",
      "](../../_shared/test-selection.md)",
    ]) {
      assert.ok(text.includes(link), `${SKILL} must link ${link}`)
    }
  })

  it("carries detailed guidance in the new reference", () => {
    const path = "skills/organize-tests/references/test-design.md"
    const text = read(path)
    assert.match(text, /^> \*\*CodeOps Artifact Schema\*\*: 1$/m)
    containsAll(
      text,
      [
        "advisory for new or changed tests",
        "existing tests are not edited",
        "File-based groups",
        "Target-based groups",
        "one owning group",
        "optional human owner field",
        "requires",
        "policy.requirements",
        "task",
        "phase",
        "release",
        "acceptance",
        "durationSec",
        "120",
        "180",
        "fast deterministic contract checks",
        "slow integration",
        "meaningful failure",
        "independent spec oracle",
        "red before code",
        "frozen",
        "implementation-mirroring",
        "real local objects",
        "fixed fixtures",
        "reproducible seeds",
        "never the behavior under test",
        "end-to-end witness",
        "critical boundary",
        "manual",
        "external",
        "na",
        "remain valid",
        "synthetic",
        "non-sensitive",
        "no secrets",
        "PII",
        "production snapshots",
        "shared helpers and fixtures",
        "sources",
        "fullOnPaths",
        "no new map fields",
      ],
      path,
    )
  })
})

describe("ST-71 to ST-73 guidance containment and boundary", () => {
  it("resolves every relative link in source and installed layouts", () => {
    const files = [SKILL, "skills/organize-tests/references/test-design.md"]
    for (const file of files) {
      const text = read(file)
      for (const link of relativeLinks(text)) {
        const target = resolve(dirname(join(ROOT, file)), link)
        assert.ok(existsSync(target), `${file} has a missing link: ${link}`)
      }
      assert.ok(!text.includes("${PLUGIN_ROOT}"), `${file} leaks \${PLUGIN_ROOT}`)
      assert.ok(!text.includes(".codex/"), `${file} leaks .codex/`)
    }
    const skillText = read(SKILL)
    const referenceText = read("skills/organize-tests/references/test-design.md")
    assert.ok(skillText.includes("](../../_shared/spec-first-ordering.md)"))
    assert.ok(skillText.includes("](../../_shared/test-selection.md)"))
    assert.ok(referenceText.includes("](../../../_shared/spec-first-ordering.md)"))
    assert.ok(referenceText.includes("](../../../_shared/test-selection.md)"))
  })

  it("registers the new reference in the spec suite and task-tier command", () => {
    const skillText = read(SKILL)
    const specText = read("scripts/organize-tests-content.spec.test.mjs")
    const map = JSON.parse(read("codeops/test-map/content.json"))
    assert.ok(skillText.includes("](references/test-design.md)"))
    assert.ok(specText.includes('"references/test-design.md"'))
    const command = map.groups.flatMap((group) => group.run.command)
    assert.ok(command.includes("scripts/organize-tests-content.spec.test.mjs"))
    assert.ok(command.includes("scripts/organize-tests-content.impl.test.mjs"))
  })

  it("keeps the advisory boundary and non-destructive skill contract", () => {
    const skillText = flat(read(SKILL))
    const referenceText = flat(read("skills/organize-tests/references/test-design.md"))
    assert.ok(skillText.includes("Not for writing or editing tests"))
    assert.ok(skillText.includes("Never edit, move, delete, or weaken a test."))
    containsAll(
      referenceText,
      [
        "advisory for new or changed tests",
        "existing tests are not edited",
        "acceptance modes remain valid",
        "no map schema",
        "audit",
        "full gate",
      ],
      "test design reference",
    )
  })
})

describe("ST-68 safety and containment", () => {
  it("states the non-destructive rules", () => {
    containsAll(
      read(SKILL),
      [
        "Never edit",
        "Never remove",
        "No adoption on shadow misses",
        "restore",
        "Refuse malformed",
        "_shared/workspace-hygiene.md",
      ],
      SKILL,
    )
  })

  it("documents per-slice acceptance and CODEOWNERS guidance", () => {
    containsAll(
      read(SKILL),
      ["acceptance", "manual", "external", "na", "CODEOWNERS", "codeops/test-map/**"],
      SKILL,
    )
  })

  it("links every reference file and every link resolves", () => {
    const text = read(SKILL)
    for (const link of relativeLinks(text)) {
      const target = resolve(dirname(join(ROOT, SKILL)), link)
      assert.ok(existsSync(target), `missing reference: ${link}`)
    }
    for (const reference of [
      "references/analysis-protocol.md",
      "references/language-adapters.md",
      "references/shadow-mode.md",
      "references/map-health.md",
      "references/agents-testing-block.md",
      "references/ci-github-actions.md",
      "references/project-wrapper.md",
      "references/test-design.md",
    ]) {
      assert.ok(text.includes(reference), `skill must link ${reference}`)
    }
  })

  it("contains no plugin-root or legacy host path leaks", () => {
    const files = [SKILL]
    for (const name of ["analysis-protocol", "language-adapters", "shadow-mode", "map-health", "agents-testing-block", "test-design"]) {
      files.push(`skills/organize-tests/references/${name}.md`)
    }
    for (const file of files) {
      const text = read(file)
      assert.ok(!text.includes("${PLUGIN_ROOT}"), `${file} leaks \${PLUGIN_ROOT}`)
      assert.ok(!text.includes(".codex/"), `${file} leaks .codex/`)
    }
  })
})
