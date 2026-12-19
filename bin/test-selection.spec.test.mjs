/**
 * Specification tests for the selector core.
 *
 * The selector is the correctness centre of the feature: a missed group hides a
 * failing test. These cases pin direct and downstream selection, fail-closed
 * fallbacks, gate tiers, budget reporting, and command construction.
 *
 * @module test-selection.spec.test
 */

import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { normalizePolicy } from "./lib/test-map.mjs"
import { formatSelection } from "./lib/test-selection-explain.mjs"
import { parseNameStatusZ, resolveBaseline, SelectionError } from "./lib/test-selection-changes.mjs"
import * as selection from "./lib/test-selection.mjs"
import { selectTests } from "./lib/test-selection.mjs"

/** Build the standard policy used by the cases. */
function policy(extra = {}) {
  return normalizePolicy({
    schema: 1,
    full: ["npm", "run", "verify"],
    fullOnPaths: ["package-lock.json", "Cargo.lock", ".github/workflows/**", "test/setup/**"],
    ignorePaths: [{ glob: "**/*.md", reason: "documentation" }],
    prSmoke: ["ui.shell.unit"],
    ...extra,
  })
}

/** A file-based group with sensible defaults. */
function group(id, slice, tier, sources, tests, extra = {}) {
  return {
    id,
    slice,
    tier,
    sources,
    tests,
    run: { command: ["node", "--test", "{tests}"] },
    ...extra,
  }
}

/** The standard multi-slice fixture map. */
function fixtureMap() {
  return {
    schema: 1,
    policy: policy(),
    groups: [
      group("billing.invoice-dialog.unit", "billing.invoice-dialog", "task", ["web/billing/invoice-dialog/**", "api/billing/invoice/**"], ["web/billing/invoice-dialog/**/*.test.tsx", "api/billing/invoice/**/*.test.ts"], { durationSec: 45 }),
      group("billing.invoice-dialog.e2e", "billing.invoice-dialog", "release", ["web/billing/invoice-dialog/**"], ["tests/e2e/billing/**/*.spec.ts"], { dependsOn: ["billing.invoice-dialog.unit"], durationSec: 240 }),
      group("inventory.stock-dialog.unit", "inventory.stock-dialog", "task", ["web/inventory/**"], ["web/inventory/**/*.test.ts"], { durationSec: 30 }),
      group("shared.auth.contract", "shared.auth", "task", ["shared/auth/**"], ["shared/auth/**/*.test.ts"], { alwaysRun: true, durationSec: 8 }),
      group("codegen.x86.unit", "codegen.x86", "task", ["crates/codegen-x86/src/**"], ["crates/codegen-x86/tests/**/*.rs"], { dependsOn: ["parser.unit"], durationSec: 100 }),
      group("assembler.unit", "assembler", "task", ["crates/assembler/src/**"], ["crates/assembler/tests/**/*.rs"], { dependsOn: ["codegen.x86.unit"], durationSec: 42 }),
      group("parser.unit", "parser", "task", ["crates/parser/src/**"], ["crates/parser/tests/**/*.rs"], { durationSec: 25 }),
      group("compiler.e2e", "compiler.e2e", "release", ["crates/**", "tests/corpus/**"], ["tests/e2e/**/*.rs"], { dependsOn: ["assembler.unit"], durationSec: 300 }),
      group("ui.shell.unit", "ui.shell", "task", ["web/shell/**"], ["web/shell/**/*.test.ts"], { durationSec: 12 }),
    ],
  }
}

/** Tracked files for the fixture map. */
const FILES = [
  "web/billing/invoice-dialog/Dialog.tsx",
  "web/billing/invoice-dialog/Dialog.test.tsx",
  "api/billing/invoice/handler.ts",
  "api/billing/invoice/handler.test.ts",
  "tests/e2e/billing/flow.spec.ts",
  "web/inventory/stock.ts",
  "web/inventory/stock.test.ts",
  "shared/auth/auth.ts",
  "shared/auth/auth.test.ts",
  "crates/codegen-x86/src/instruction.rs",
  "crates/codegen-x86/tests/codegen.rs",
  "crates/assembler/src/lib.rs",
  "crates/assembler/tests/assembler.rs",
  "crates/parser/src/lib.rs",
  "crates/parser/tests/parser.rs",
  "tests/e2e/compiler/corpus.rs",
  "web/shell/app.ts",
  "web/shell/app.test.ts",
  "README.md",
  "package-lock.json",
  "test/setup/db.ts",
]

/** Run selection with the fixture map and file inventory. */
function select(changed, options = {}) {
  const map = options.map ?? fixtureMap()
  return selectTests({
    map,
    mapHash: "hash",
    changed,
    files: options.files ?? FILES,
    gate: options.gate ?? "task",
    include: options.include ?? [],
    explicitFull: options.explicitFull ?? false,
    env: options.env ?? {},
  })
}

/** Selected group IDs. */
function selectedIds(result) {
  return result.selected.map((entry) => entry.id)
}

describe("ST-11 direct source selection", () => {
  it("selects the billing group and not inventory", () => {
    const result = select(["web/billing/invoice-dialog/Dialog.tsx"])
    assert.equal(result.mode, "groups")
    assert.ok(selectedIds(result).includes("billing.invoice-dialog.unit"))
    assert.ok(!selectedIds(result).includes("inventory.stock-dialog.unit"))
    const billing = result.selected.find((entry) => entry.id === "billing.invoice-dialog.unit")
    assert.ok(billing.reasons.includes("direct-source"))
  })
})

describe("ST-12 direct test selection", () => {
  it("selects the owning group for a changed test", () => {
    const result = select(["api/billing/invoice/handler.test.ts"])
    const billing = result.selected.find((entry) => entry.id === "billing.invoice-dialog.unit")
    assert.ok(billing.reasons.includes("direct-test"))
  })
})

describe("ST-13 downstream closure direction", () => {
  it("selects codegen and downstream assembler/compiler, not lexer/parser", () => {
    const result = select(["crates/codegen-x86/src/instruction.rs"])
    const ids = selectedIds(result)
    assert.ok(ids.includes("codegen.x86.unit"))
    assert.ok(ids.includes("assembler.unit"))
    assert.ok(result.deferred.some((entry) => entry.id === "compiler.e2e"))
    assert.ok(!ids.includes("parser.unit"))
  })
})

describe("ST-14 parser change", () => {
  it("selects parser and downstream codegen/assembler/e2e", () => {
    const result = select(["crates/parser/src/lib.rs"])
    const ids = selectedIds(result)
    assert.ok(ids.includes("parser.unit"))
    assert.ok(ids.includes("assembler.unit"))
    assert.ok(result.deferred.some((entry) => entry.id === "compiler.e2e"))
    assert.ok(!ids.includes("ui.shell.unit"))
  })
})

describe("ST-15 full-on paths", () => {
  for (const changed of ["package-lock.json", "Cargo.lock", ".github/workflows/ci.yml", "test/setup/db.ts"]) {
    it(`forces full for ${changed}`, () => {
      const result = select([changed])
      assert.equal(result.mode, "full")
      assert.equal(result.reason, "full-on-path")
      assert.deepEqual(result.changed, [changed])
    })
  }
})

describe("ST-16 docs only", () => {
  it("returns mode none", () => {
    const result = select(["README.md"])
    assert.equal(result.mode, "none")
    assert.deepEqual(result.commands, [])
  })
})

describe("ST-17 and ST-25 unknown path", () => {
  it("returns full with unknown-path and the offending path", () => {
    const result = select(["src/unmapped/new-module.ts"])
    assert.equal(result.mode, "full")
    assert.equal(result.reason, "unknown-path")
    assert.deepEqual(result.unknownPaths, ["src/unmapped/new-module.ts"])
  })
})

describe("ST-19 rename and delete", () => {
  it("parses both sides of a rename and a deletion", () => {
    const parsed = parseNameStatusZ("R100\0src/a.ts\0src/b.ts\0D\0src/old.ts\0M\0src/c.ts\0")
    assert.deepEqual(parsed.changed, ["src/a.ts", "src/b.ts", "src/old.ts", "src/c.ts"])
    assert.equal(parsed.renames.length, 1)
    assert.deepEqual(parsed.deleted, ["src/old.ts"])
  })
})

describe("ST-20 gate tiers", () => {
  it("filters by tier and records deferred groups", () => {
    const task = select(["web/billing/invoice-dialog/Dialog.tsx"], { gate: "task" })
    assert.ok(!selectedIds(task).includes("billing.invoice-dialog.e2e"))
    assert.ok(task.deferred.some((entry) => entry.id === "billing.invoice-dialog.e2e"))

    const release = select(["web/billing/invoice-dialog/Dialog.tsx"], { gate: "release" })
    assert.ok(selectedIds(release).includes("billing.invoice-dialog.e2e"))
    assert.equal(release.deferred.length, 0)
  })
})

describe("ST-21 threshold", () => {
  it("returns full when the selected fraction reaches the threshold", () => {
    const map = {
      schema: 1,
      policy: policy({ fullThreshold: 0.5 }),
      groups: [
        group("a.unit", "a", "task", ["src/a/**"], ["src/a/**/*.test.js"]),
        group("b.unit", "b", "task", ["src/b/**"], ["src/b/**/*.test.js"]),
      ],
    }
    const result = select(["src/a/x.js", "src/b/y.js"], { map })
    assert.equal(result.mode, "full")
    assert.equal(result.reason, "threshold")
  })
})

describe("ST-22 budget", () => {
  it("reports acceptable and over-budget without dropping groups", () => {
    const acceptable = select(["crates/codegen-x86/src/instruction.rs"])
    assert.equal(acceptable.budget.status, "acceptable")
    assert.ok(selectedIds(acceptable).includes("codegen.x86.unit"))

    const map = {
      schema: 1,
      policy: policy(),
      groups: [
        group("slow.unit", "slow", "task", ["src/slow/**"], ["src/slow/**/*.test.js"], { durationSec: 200 }),
        group("other.unit", "other", "task", ["src/other/**"], ["src/other/**/*.test.js"]),
      ],
    }
    const over = select(["src/slow/x.js"], {
      map,
      files: ["src/slow/one.test.js", "src/other/one.test.js"],
    })
    assert.equal(over.budget.status, "over-budget")
    assert.deepEqual(selectedIds(over), ["slow.unit"])
    assert.ok(over.warnings.some((warning) => warning.code === "budget.over-budget"))
  })
})

describe("ST-23 forced full", () => {
  it("forces full with --full or CODEOPS_FULL_TESTS=1", () => {
    assert.equal(select(["web/billing/invoice-dialog/Dialog.tsx"], { explicitFull: true }).reason, "forced")
    assert.equal(
      select(["web/billing/invoice-dialog/Dialog.tsx"], { env: { CODEOPS_FULL_TESTS: "1" } }).reason,
      "forced",
    )
  })
})

describe("ST-24 empty command construction", () => {
  it("falls back to full when a group resolves no tests", () => {
    const map = {
      schema: 1,
      policy: policy(),
      groups: [
        group("a.unit", "a", "task", ["src/a/**"], ["src/a/**/*.test.js"]),
        group("other.unit", "other", "task", ["src/other/**"], ["src/other/**/*.test.js"]),
      ],
    }
    const result = select(["src/a/x.js"], { map })
    assert.equal(result.mode, "full")
    assert.equal(result.reason, "map.empty-group")
  })
})

describe("ST-55 last-full marker", () => {
  it("rejects a missing integration marker", () => {
    assert.throws(
      () =>
        resolveBaseline({
          branch: "main",
          lastFullSha: null,
          runGit: () => ({ status: 0, stdout: "" }),
        }),
      (error) => error instanceof SelectionError && error.reason === "marker-missing",
    )
  })

  it("rejects a non-ancestor marker", () => {
    assert.throws(
      () =>
        resolveBaseline({
          branch: "main",
          lastFullSha: "a".repeat(40),
          runGit: (args) => (args[0] === "merge-base" ? { status: 1, stdout: "" } : { status: 0, stdout: "" }),
        }),
      (error) => error instanceof SelectionError && error.reason === "marker-missing",
    )
  })
})

describe("ST-56 no map", () => {
  it("returns full with a null full command", () => {
    const result = selectTests({
      map: null,
      mapHash: null,
      changed: ["src/a.ts"],
      files: [],
      gate: "task",
    })
    assert.equal(result.mode, "full")
    assert.equal(result.reason, "no-map")
    assert.equal(result.fullCommand, null)
  })
})

describe("ST-59 include paths", () => {
  it("selects the owner of an included spec file and falls back for an unowned one", () => {
    const owned = select(["web/billing/invoice-dialog/Dialog.tsx"], {
      include: ["api/billing/invoice/handler.test.ts"],
    })
    assert.ok(selectedIds(owned).includes("billing.invoice-dialog.unit"))

    const unowned = select(["web/billing/invoice-dialog/Dialog.tsx"], {
      include: ["tests/specs/unowned.test.ts"],
    })
    assert.equal(unowned.mode, "full")
    assert.equal(unowned.reason, "unknown-path")
  })
})

describe("ST-60 source-only change expands the full test set", () => {
  it("passes every group test file, not only changed tests", () => {
    const result = select(["web/billing/invoice-dialog/Dialog.tsx"])
    const command = result.commands.find((entry) => entry.id === "billing.invoice-dialog.unit")
    assert.ok(command.argv.includes("web/billing/invoice-dialog/Dialog.test.tsx"))
    assert.ok(command.argv.includes("api/billing/invoice/handler.test.ts"))
  })
})

describe("ST-61 PR smoke", () => {
  it("adds the configured smoke group at pr only", () => {
    const pr = select(["web/billing/invoice-dialog/Dialog.tsx"], { gate: "pr" })
    const smoke = pr.selected.find((entry) => entry.id === "ui.shell.unit")
    assert.ok(smoke.reasons.includes("smoke"))

    const task = select(["web/billing/invoice-dialog/Dialog.tsx"], { gate: "task" })
    assert.ok(!selectedIds(task).includes("ui.shell.unit"))
    assert.ok(selectedIds(task).includes("shared.auth.contract"))
  })
})

/** The three-group map from the mandatory-test report: two task groups and one slower phase group. */
function issueMap(extra = {}) {
  return {
    schema: 1,
    policy: policy({ fullThreshold: 1, fullOnPaths: [], ...extra }),
    groups: [
      group("core", "demo", "task", ["src/core*.ts"], ["src/core.spec.test.ts"]),
      group("app", "demo", "task", ["src/app.ts"], ["src/app.spec.test.ts"], { dependsOn: ["core"] }),
      group("slow", "demo", "phase", ["src/slow.ts"], ["src/slow.spec.test.ts"], { durationSec: 300 }),
    ],
  }
}

/** Tracked files for the three-group map. */
const ISSUE_FILES = [
  "src/core.spec.test.ts",
  "src/app.spec.test.ts",
  "src/slow.spec.test.ts",
  "src/core.ts",
  "src/app.ts",
  "src/slow.ts",
]

/** Run selection against the three-group map. */
function selectIssue(changed, options = {}) {
  return select(changed, { map: options.map ?? issueMap(), files: options.files ?? ISSUE_FILES, ...options })
}

/** Reasons recorded for one selected group, or undefined when it was not selected. */
function reasonsOf(result, id) {
  return result.selected.find((entry) => entry.id === id)?.reasons
}

describe("an explicitly included test always runs", () => {
  it("keeps the owner of an included slower-tier spec at the task gate", () => {
    const result = selectIssue([], { include: ["src/slow.spec.test.ts"] })
    assert.equal(result.mode, "groups")
    assert.ok(reasonsOf(result, "slow")?.includes("included"))
    const command = result.commands.find((entry) => entry.id === "slow")
    assert.ok(command, "the slow group must produce a command")
    assert.ok(command.argv.includes("src/slow.spec.test.ts"))
    assert.ok(!result.deferred.some((entry) => entry.id === "slow"))
  })

  it("runs an included spec alongside an unrelated leaf test edit", () => {
    const result = selectIssue(["src/app.spec.test.ts"], { include: ["src/slow.spec.test.ts"] })
    assert.deepEqual(selectedIds(result).sort(), ["app", "slow"])
  })

  it("counts a kept slower-tier group in the task budget", () => {
    const result = selectIssue([], { include: ["src/slow.spec.test.ts"] })
    assert.equal(result.budget.estimatedSec, 300)
  })

  it("does not let ignore rules drop an included spec on a records-only change", () => {
    const result = selectIssue(["plans/notes.md"], { include: ["src/slow.spec.test.ts"] })
    assert.equal(result.mode, "groups")
    assert.ok(selectedIds(result).includes("slow"))
  })

  it("never answers 'no tests required' when something was included", () => {
    const result = selectIssue(["plans/notes.md"], { include: ["docs/guide.md"] })
    assert.notEqual(result.mode, "none")
    assert.equal(result.mode, "full")
    assert.equal(result.reason, "unknown-path")
  })

  it("still falls back to the full suite for an unowned included spec", () => {
    const result = selectIssue([], { include: ["src/unowned.spec.test.ts"] })
    assert.equal(result.mode, "full")
    assert.equal(result.reason, "unknown-path")
  })

  it("lets a kept included group reach the full-suite threshold", () => {
    const result = selectIssue(["src/app.ts"], { map: issueMap({ fullThreshold: 0.6 }), include: ["src/slow.spec.test.ts"] })
    assert.equal(result.mode, "full")
    assert.equal(result.reason, "threshold")
  })

  it("does not exempt an included spec that does not exist yet", () => {
    const files = ISSUE_FILES.filter((file) => file !== "src/slow.spec.test.ts")
    const result = selectIssue([], { include: ["src/slow.spec.test.ts"], files })
    assert.ok(!selectedIds(result).includes("slow"))
    assert.ok(!result.selected.some((entry) => entry.reasons.includes("included")))
    const deferred = result.deferred.find((entry) => entry.id === "slow")
    assert.equal(deferred?.nextGate, "phase")

    const empty = selectIssue(["src/slow.ts"], { gate: "phase", files })
    assert.equal(empty.mode, "full")
    assert.equal(empty.reason, "map.empty-group")
  })
})

describe("a changed slower-tier test is deferred and listed as owed", () => {
  it("records the next gate and the changed test", () => {
    const result = selectIssue(["src/slow.spec.test.ts"])
    assert.ok(!selectedIds(result).includes("slow"))
    assert.deepEqual(result.deferred, [
      { id: "slow", reason: "deferred-tier", nextGate: "phase", changedTests: ["src/slow.spec.test.ts"] },
    ])
  })

  it("selects it at the phase gate", () => {
    const result = selectIssue(["src/slow.spec.test.ts"], { gate: "phase" })
    assert.ok(selectedIds(result).includes("slow"))
    assert.equal(result.deferred.length, 0)
  })

  it("shows the next gate and the owed test in the summary", () => {
    const text = formatSelection(selectIssue(["src/slow.spec.test.ts"]))
    const lines = text.split("\n")
    assert.ok(lines.some((line) => line.includes("slow") && line.includes("deferred-tier") && line.includes("next gate: phase")), text)
    const owedAt = lines.findIndex((line) => line.trim() === "owed:")
    assert.ok(owedAt >= 0, text)
    assert.ok(
      lines.slice(owedAt + 1).some((line) => line.includes("src/slow.spec.test.ts") && line.includes("slow") && line.includes("next gate: phase")),
      text,
    )
  })
})

describe("a leaf test edit stays local", () => {
  it("runs only the owning group for a co-located test edit", () => {
    const result = selectIssue(["src/core.spec.test.ts"])
    assert.deepEqual(selectedIds(result), ["core"])
    assert.ok(reasonsOf(result, "core").includes("direct-test"))
    assert.ok(!reasonsOf(result, "core").includes("direct-source"))
  })

  it("still widens a production change to its dependents", () => {
    const result = selectIssue(["src/core.ts"])
    assert.ok(reasonsOf(result, "core").includes("direct-source"))
    assert.ok(reasonsOf(result, "app").includes("dependent"))
  })

  it("takes the union of a test edit and a production change", () => {
    const result = selectIssue(["src/core.spec.test.ts", "src/core.ts"])
    assert.deepEqual(selectedIds(result).sort(), ["app", "core"])
  })

  it("keeps fan-out when the test file is another group's source", () => {
    const map = {
      schema: 1,
      policy: policy({ fullThreshold: 1, fullOnPaths: [] }),
      groups: [
        group("a", "a", "task", ["lib/a/**"], ["test/**/*.test.ts"]),
        group("b", "b", "task", ["test/shared/**"], ["test/b/*.check.ts"]),
        group("c", "c", "task", ["lib/c/**"], ["test/c/*.check.ts"], { dependsOn: ["b"] }),
        group("z", "z", "task", ["lib/z/**"], ["test/z/*.spec.ts"]),
      ],
    }
    const files = ["test/shared/fixture.test.ts", "test/b/one.check.ts", "test/c/one.check.ts", "test/z/one.spec.ts"]
    const result = select(["test/shared/fixture.test.ts"], { map, files })
    assert.equal(result.mode, "groups")
    assert.deepEqual(selectedIds(result).sort(), ["a", "b", "c"])
    assert.ok(reasonsOf(result, "a").includes("direct-test"))
    assert.ok(reasonsOf(result, "b").includes("direct-source"))
    assert.ok(reasonsOf(result, "c").includes("dependent"))
  })

  it("reaches dependents through a group that only had a test edit", () => {
    const map = {
      schema: 1,
      policy: policy({ fullThreshold: 1, fullOnPaths: [] }),
      groups: [
        group("p", "p", "task", ["lib/p/**"], ["test/p/*.test.ts"]),
        group("q", "q", "task", ["lib/q/**"], ["test/q/*.test.ts"], { dependsOn: ["p"] }),
        group("r", "r", "task", ["lib/r/**"], ["test/r/*.test.ts"], { dependsOn: ["q"] }),
        group("z", "z", "task", ["lib/z/**"], ["test/z/*.test.ts"]),
      ],
    }
    const files = ["test/p/one.test.ts", "test/q/y.test.ts", "test/r/one.test.ts", "test/z/one.test.ts"]
    const result = select(["lib/p/x.ts", "test/q/y.test.ts"], { map, files })
    assert.equal(result.mode, "groups")
    assert.deepEqual(selectedIds(result).sort(), ["p", "q", "r"])
  })
})

describe("included tests that no command runs are reported", () => {
  /** A file-based group and two target-based groups for coverage checks. */
  function coverageMap() {
    return {
      schema: 1,
      policy: policy(),
      groups: [
        group("g", "g", "task", ["s/**"], ["t/**/*.test.js"]),
        { id: "tg", slice: "tg", tier: "task", sources: ["u/**"], tests: ["t/**/*.test.js"], run: { command: ["npm", "test"] } },
        { id: "tn", slice: "tn", tier: "task", sources: ["n/**"], run: { command: ["make", "check"] } },
      ],
    }
  }

  it("treats a full run as covering every existing include but never a deleted one", () => {
    assert.deepEqual(
      selection.findUncoveredIncludes({
        map: coverageMap(),
        mode: "full",
        include: ["x.test.js", "d.test.js"],
        files: ["x.test.js"],
        deleted: ["d.test.js"],
        commands: [],
      }),
      { uncovered: ["d.test.js"], notCreated: [] },
    )
  })

  it("requires a file-based command to name the included file", () => {
    assert.deepEqual(
      selection.findUncoveredIncludes({
        map: coverageMap(),
        mode: "groups",
        include: ["t/a.test.js", "t/missing.test.js", "s/x.spec.js"],
        files: ["t/a.test.js", "s/x.spec.js"],
        commands: [{ id: "g", argv: ["node", "--test", "t/a.test.js"] }],
      }),
      { uncovered: ["s/x.spec.js"], notCreated: ["t/missing.test.js"] },
    )
  })

  it("accepts target-based groups that own the included file", () => {
    assert.deepEqual(
      selection.findUncoveredIncludes({
        map: coverageMap(),
        mode: "groups",
        include: ["t/a.test.js", "n/b.c"],
        files: ["t/a.test.js", "n/b.c"],
        commands: [
          { id: "tg", argv: ["npm", "test"] },
          { id: "tn", argv: ["make", "check"] },
        ],
      }),
      { uncovered: [], notCreated: [] },
    )
  })

  it("reports an include when nothing runs", () => {
    assert.deepEqual(
      selection.findUncoveredIncludes({
        map: coverageMap(),
        mode: "none",
        include: ["t/a.test.js"],
        files: ["t/a.test.js"],
        commands: [],
      }),
      { uncovered: ["t/a.test.js"], notCreated: [] },
    )
  })
})
