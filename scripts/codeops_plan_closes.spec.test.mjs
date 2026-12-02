/**
 * Specification tests for the close-ledger reader and plan discovery.
 *
 * The pending-close workflow reads `## Issue closes` tables from live and
 * archived plans in both layouts. These cases pin the reader's observable
 * contract: which plans are discovered, which rows are returned with their
 * state, and how fenced examples and malformed rows are ignored.
 *
 * A failing case means the reader is wrong, never the test.
 *
 * @module codeops_plan_closes.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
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

/** Create a fixture root. */
function makeRoot() {
  const root = mkdtempSync(join(tmpdir(), "codeops-closes-spec-"))
  fixtures.push(root)
  return root
}

/** Write one plan directory with a minimal index, execution plan, and ledger. */
function makePlan(root, relative, ledger) {
  const planDir = join(root, relative)
  mkdirSync(planDir, { recursive: true })
  writeFileSync(join(planDir, "00-index.md"), "# Plan\n\n> **Implements**: gh:1\n", "utf8")
  writeFileSync(join(planDir, "99-execution-plan.md"), "# Plan\n\n- [ ] 1.1.1 Do it\n", "utf8")
  if (ledger) writeFileSync(join(planDir, "05-findings.md"), ledger, "utf8")
  return planDir
}

/** Run the reader and return the parsed JSON payload. */
function readCloses(root, ...args) {
  const result = spawnSync("python3", [PLAN_SCRIPT, "closes", "--root", root, ...args], {
    encoding: "utf8",
  })
  return { status: result.status, stdout: result.stdout, stderr: result.stderr }
}

/** One ledger table with the five published columns. */
function ledger(rows) {
  return [
    "# Findings",
    "",
    "## Issue closes",
    "",
    "| Issue | PR | Commits | Branch | State |",
    "|-------|----|---------|--------|-------|",
    ...rows.map((row) => `| ${row.join(" | ")} |`),
    "",
    "## State machine",
    "",
  ].join("\n")
}

describe("close ledger discovery", () => {
  it("keeps archived plans out of live inspection output", () => {
    const root = makeRoot()
    const live = join(root, "plans", "live")
    mkdirSync(live, { recursive: true })
    writeFileSync(join(live, "00-index.md"), "# Live\n\n> **Implements**: RD-1\n", "utf8")
    writeFileSync(join(live, "99-execution-plan.md"), "# Live\n\n- [x] 1.1.1 Done\n", "utf8")
    const archived = join(root, "plans", "_archive", "old")
    mkdirSync(archived, { recursive: true })
    writeFileSync(join(archived, "00-index.md"), "# Old\n\n> **Implements**: RD-1\n", "utf8")
    writeFileSync(
      join(archived, "99-execution-plan.md"),
      "# Old\n\n- [!] 1.1.1 Blocked: stale\n",
      "utf8",
    )

    const result = spawnSync("python3", [PLAN_SCRIPT, "--root", root, "--json"], { encoding: "utf8" })
    assert.equal(result.status, 0, result.stdout + result.stderr)
    const payload = JSON.parse(result.stdout)
    assert.deepEqual(payload.plans.map((plan) => plan.plan), ["plans/live"])
    assert.equal(payload.requirements["RD-1"], "Done")
  })

  it("skips an undecodable ledger and still reads the others", () => {
    const root = makeRoot()
    const broken = makePlan(root, "plans/broken", null)
    writeFileSync(join(broken, "05-findings.md"), Buffer.from([0xff, 0xfe, 0x00, 0x41]))
    makePlan(root, "plans/good", ledger([["gh:12", "gh:42", "4f1c2a9", "feat/cache", "awaiting merge"]]))

    const result = readCloses(root, "--json")
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.deepEqual(
      JSON.parse(result.stdout).closes.map((entry) => entry.issue),
      ["gh:12"],
    )
  })

  it("filters terminal rows for the next pending run", () => {
    const root = makeRoot()
    const plan = makePlan(
      root,
      "plans/live",
      ledger([
        ["gh:12", "gh:42", "4f1c2a9", "feat/cache", "awaiting merge"],
        ["gh:9", "gh:42", "4f1c2a9", "feat/cache", "declined"],
        ["gh:8", "gh:42", "4f1c2a9", "feat/cache", "closed #8"],
        ["gh:7", "—", "—", "—", "stale"],
      ]),
    )
    const first = JSON.parse(readCloses(root, "--json", "--pending").stdout).closes
    assert.deepEqual(first.map((entry) => entry.issue), ["gh:12", "gh:7"])

    writeFileSync(
      join(plan, "05-findings.md"),
      ledger([
        ["gh:12", "gh:42", "4f1c2a9", "feat/cache", "closed #12"],
        ["gh:9", "gh:42", "4f1c2a9", "feat/cache", "declined"],
        ["gh:8", "gh:42", "4f1c2a9", "feat/cache", "closed #8"],
        ["gh:7", "—", "—", "—", "stale"],
      ]),
    )
    const second = JSON.parse(readCloses(root, "--json", "--pending").stdout).closes
    assert.deepEqual(second.map((entry) => entry.issue), ["gh:7"])
  })

  it("reads live, archived, nested, and nested-archive plans", () => {
    const root = makeRoot()
    makePlan(
      root,
      "plans/live",
      ledger([
        ["gh:12", "gh:42", "4f1c2a9", "feat/cache", "awaiting merge"],
        ["gh:10", "gh:42", "—", "feat/cache", "blocked (rate-limited)"],
        ["gh:9", "gh:42", "4f1c2a9", "feat/cache", "declined"],
        ["gh:8", "gh:42", "4f1c2a9", "feat/cache", "closed #8"],
        ["gh:7", "—", "—", "—", "stale"],
      ]),
    )
    makePlan(root, "plans/_archive/old", ledger([["gh:5", "gh:50", "abc1234", "main", "awaiting merge"]]))
    makePlan(
      root,
      "codeops/features/demo/plans/nested",
      ledger([["gh:4", "—", "—", "—", "stale"]]),
    )
    makePlan(
      root,
      "codeops/_archive/2026/plans/archived",
      ledger([["gh:3", "gh:30", "def5678", "main", "awaiting merge"]]),
    )
    makePlan(root, "plans/no-ledger", null)

    const result = readCloses(root, "--json")
    assert.equal(result.status, 0, result.stdout + result.stderr)
    const entries = JSON.parse(result.stdout).closes
    assert.equal(entries.length, 8)
    const byIssue = Object.fromEntries(entries.map((entry) => [entry.issue, entry]))
    assert.equal(byIssue["gh:12"].state, "awaiting merge")
    assert.equal(byIssue["gh:10"].state, "blocked (rate-limited)")
    assert.equal(byIssue["gh:9"].state, "declined")
    assert.equal(byIssue["gh:8"].state, "closed #8")
    assert.equal(byIssue["gh:7"].state, "stale")
    assert.equal(byIssue["gh:5"].plan, "plans/_archive/old")
    assert.equal(byIssue["gh:4"].plan, "codeops/features/demo/plans/nested")
    assert.equal(byIssue["gh:3"].plan, "codeops/_archive/2026/plans/archived")
  })

  it("ignores fenced examples and malformed rows", () => {
    const root = makeRoot()
    makePlan(
      root,
      "plans/live",
      [
        "# Findings",
        "",
        "```markdown",
        "## Issue closes",
        "| Issue | PR | Commits | Branch | State |",
        "| gh:99 | — | — | — | awaiting merge |",
        "```",
        "",
        "## Issue closes",
        "",
        "| Issue | PR | Commits | Branch | State |",
        "|-------|----|---------|--------|-------|",
        "| gh:12 | gh:42 | 4f1c2a9 | feat/cache | awaiting merge |",
        "| gh:13 | only four cells | — | stale |",
        "",
      ].join("\n"),
    )

    const entries = JSON.parse(readCloses(root, "--json").stdout).closes
    assert.deepEqual(entries.map((entry) => entry.issue), ["gh:12"])
  })

  it("prints one line per row with its plan and state", () => {
    const root = makeRoot()
    makePlan(root, "plans/live", ledger([["gh:12", "gh:42", "4f1c2a9", "feat/cache", "awaiting merge"]]))
    const result = readCloses(root)
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.match(result.stdout, /plans\/live/)
    assert.match(result.stdout, /gh:12/)
    assert.match(result.stdout, /awaiting merge/)
    assert.equal(result.stdout.trim().split("\n").length, 1)
  })

  it("keeps terminal and retryable rows available to the next run", () => {
    const root = makeRoot()
    makePlan(
      root,
      "plans/live",
      ledger([
        ["gh:9", "gh:42", "4f1c2a9", "feat/cache", "declined"],
        ["gh:8", "gh:42", "4f1c2a9", "feat/cache", "closed #8"],
        ["gh:7", "—", "—", "—", "stale"],
        ["gh:6", "—", "—", "—", "blocked (timeout-unknown)"],
      ]),
    )
    const entries = JSON.parse(readCloses(root, "--json").stdout).closes
    const states = Object.fromEntries(entries.map((entry) => [entry.issue, entry.state]))
    assert.equal(states["gh:9"], "declined")
    assert.equal(states["gh:8"], "closed #8")
    assert.equal(states["gh:7"], "stale")
    assert.equal(states["gh:6"], "blocked (timeout-unknown)")
  })
})
