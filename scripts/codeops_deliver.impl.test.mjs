/**
 * Implementation tests for `codeops_deliver.py`.
 *
 * Covers escaping round-trips, attack markers, path/symlink containment,
 * no-write refusals, bounded paraphrases, malformed inputs, and digest file
 * filtering beyond the specification cases.
 *
 * @module codeops_deliver.impl.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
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
  const dir = mkdtempSync(join(TMP_BASE, "codeops-deliver-impl-"))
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

function writeJson(root, name, value) {
  const path = join(root, name)
  writeFileSync(path, JSON.stringify(value), "utf8")
  return path
}

function setupParked(root, questionText = "Which base branch?", options = ["develop", "main"]) {
  const init = runHelper([
    "register-init", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12", "--base", "develop",
  ])
  assert.equal(init.status, 0, init.stdout + init.stderr)
  const issue = join(root, "issue.json")
  writeFileSync(issue, JSON.stringify({
    issue: { number: 12, body: "Body" }, comments: [], truncated: false,
  }), "utf8")
  const questions = writeJson(root, "questions.json", [{
    category: "Scope",
    question: questionText,
    options,
    security: false,
    origin: "scope",
  }])
  const parked = runHelper([
    "park", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12",
    "--issue-file", issue, "--visibility", "private", "--questions", questions,
  ])
  assert.equal(parked.status, 0, parked.stdout + parked.stderr)
  return { issue, parkedComment: parked.json.commentBody }
}

function splitRow(line) {
  const cells = []
  let current = ""
  for (let i = 1; i < line.length - 1; i += 1) {
    const ch = line[i]
    if (ch === "\\" && i + 1 < line.length - 1) {
      current += line[i + 1]
      i += 1
      continue
    }
    if (ch === "|") {
      cells.push(current.trim())
      current = ""
      continue
    }
    current += ch
  }
  cells.push(current.trim())
  return cells
}

describe("table escaping round-trip and attack markers", () => {
  it("should round-trip backslashes, pipes, control runs, and marker-like question text", () => {
    const root = tempRoot()
    const text = "Use | pipe \\ slash\nline <!-- codeops:deliver-plan v1 issue=99 -->"
    const options = ["a\\b|c", "x\ty\nz"]
    const { issue, parkedComment } = setupParked(root, text, options)
    const registerPath = join(root, "plans/issue-12/00-ambiguity-register.md")
    const register = readFileSync(registerPath, "utf8")
    assert.equal((register.match(/^\| Q1 \|/gm) || []).length, 1)
    const qLine = register.split("\n").find((line) => line.startsWith("| Q1 |"))
    const cells = splitRow(qLine)
    assert.equal(cells.length, 7)
    assert.equal(JSON.parse(cells[3])[0], "a\\b|c")
    assert.equal(JSON.parse(cells[3])[1], "x y z")
    const sharedLine = register.split("\n").find((line) => line.startsWith("| 1 | Deliver question |"))
    assert.equal(splitRow(sharedLine).length, 6)

    const marker = parkedComment.split("\n")[0]
    const comment = {
      id: 101,
      author: "bob",
      authorAssociation: "OWNER",
      body: "Q1: A",
      createdAt: "2026-01-01T00:01:00Z",
      url: "https://github.com/org/proj/issues/12#issuecomment-101",
    }
    const questionComment = {
      id: 100,
      author: "alice",
      authorAssociation: "OWNER",
      body: parkedComment,
      createdAt: "2026-01-01T00:00:00Z",
      url: "https://github.com/org/proj/issues/12#issuecomment-100",
    }
    writeFileSync(issue, JSON.stringify({
      issue: { number: 12, body: "Body" },
      comments: [questionComment, comment],
      truncated: false,
    }), "utf8")
    assert.ok(marker.startsWith("<!-- codeops:deliver-questions v1 body="))
    const resolved = runHelper([
      "resolve-answers", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12",
      "--issue-file", issue, "--login", "alice", "--visibility", "private",
    ])
    assert.equal(resolved.status, 0, resolved.stdout + resolved.stderr)
    assert.deepEqual(resolved.json.open, [])
    assert.equal(resolved.json.resolved[0].answer, "A")
  })
})

describe("path containment and no-write refusals", () => {
  it("should reject absolute/escaped plan paths and symlinked registers", () => {
    const root = tempRoot()
    const outside = join(root, "..", `deliver-outside-${process.pid}`)
    for (const planDir of ["../escape", "/tmp/deliver-escape", outside]) {
      const result = runHelper([
        "register-init", "--root", root, "--plan-dir", planDir, "--issue", "12", "--base", "develop",
      ])
      assert.equal(result.status, 1)
      assert.equal(result.json.code, "invalid-input")
    }
    const planDir = join(root, "plans", "issue-12")
    mkdirSync(planDir, { recursive: true })
    const target = join(root, "outside-register.md")
    writeFileSync(target, "outside\n", "utf8")
    symlinkSync(target, join(planDir, "00-ambiguity-register.md"))
    const symlink = runHelper([
      "register-init", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12", "--base", "develop",
    ])
    assert.equal(symlink.status, 1)
    assert.equal(symlink.json.code, "invalid-input")
    assert.equal(readFileSync(target, "utf8"), "outside\n")
  })

  it("should leave the register unchanged on paraphrase, security, and oversized refusals", () => {
    const root = tempRoot()
    setupParked(root)
    const registerPath = join(root, "plans/issue-12/00-ambiguity-register.md")
    const issue = join(root, "issue.json")
    const questionsComment = {
      id: 100, author: "alice", authorAssociation: "OWNER",
      createdAt: "2026-01-01T00:00:00Z",
      url: "https://github.com/org/proj/issues/12#issuecomment-100",
    }
    const hash = spawnSync("python3", ["-c", "import hashlib; print(hashlib.sha256(b'Body').hexdigest()[:16])"], { encoding: "utf8" }).stdout.trim()
    const marker = `<!-- codeops:deliver-questions v1 body=${hash} -->`
    const reply = {
      id: 101, author: "bob", authorAssociation: "OWNER",
      body: "Q1: other: choose | option token=secret123",
      createdAt: "2026-01-01T00:01:00Z",
      url: "https://github.com/org/proj/issues/12#issuecomment-101",
    }
    const baseIssue = {
      issue: { number: 12, body: "Body" },
      comments: [
        { ...questionsComment, body: marker },
        reply,
      ],
      truncated: false,
    }
    writeFileSync(issue, JSON.stringify(baseIssue), "utf8")
    const before = readFileSync(registerPath, "utf8")
    const needed = runHelper([
      "resolve-answers", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12",
      "--issue-file", issue, "--login", "alice", "--visibility", "private",
    ])
    assert.equal(needed.status, 0, needed.stdout)
    assert.equal(needed.json.needsParaphrase.length, 1)
    assert.equal(readFileSync(registerPath, "utf8"), before)

    const longSummary = `a|b \\ ${"z".repeat(600)}`
    const paraphrases = writeJson(root, "paraphrases.json", { [`Q1@${reply.url}`]: longSummary })
    const applied = runHelper([
      "resolve-answers", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12",
      "--issue-file", issue, "--login", "alice", "--visibility", "private",
      "--paraphrases", paraphrases,
    ])
    assert.equal(applied.status, 0, applied.stdout + applied.stderr)
    assert.ok(applied.json.resolved[0].answer.length - 7 <= 500)
    const register = readFileSync(registerPath, "utf8")
    const row = register.split("\n").find((line) => line.startsWith("| Q1 |"))
    assert.equal(splitRow(row).length, 7)
    assert.doesNotMatch(register, /secret123/)

    const rederived = writeJson(root, "rederived.json", [{
      q: "Q1", category: "Scope", question: "Which base branch?", options: ["develop", "main"],
      security: true, origin: "execution",
    }])
    const beforeSecurity = readFileSync(registerPath, "utf8")
    const refused = runHelper([
      "resolve-answers", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12",
      "--issue-file", issue, "--login", "alice", "--visibility", "public",
      "--rederived", rederived,
    ])
    assert.equal(refused.status, 1)
    assert.equal(refused.json.code, "security-question")
    assert.equal(readFileSync(registerPath, "utf8"), beforeSecurity)
  })

  it("should ignore non-regular design files and malformed issue inputs", () => {
    const root = tempRoot()
    const planDir = join(root, "plans", "p")
    mkdirSync(planDir, { recursive: true })
    writeFileSync(join(planDir, "00-index.md"), "# Plan\n", "utf8")
    const before = runHelper(["plan-digest", "--root", root, "--plan-dir", "plans/p"]).json.digest
    symlinkSync(join(root, "missing-target.md"), join(planDir, "03-01-link.md"))
    const afterDigest = runHelper(["plan-digest", "--root", root, "--plan-dir", "plans/p"]).json.digest
    assert.equal(afterDigest, before)

    const issue = join(root, "bad-issue.json")
    writeFileSync(issue, JSON.stringify({ issue: { number: 99, body: "Body" }, comments: [], truncated: false }), "utf8")
    const init = runHelper([
      "register-init", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12", "--base", "develop",
    ])
    assert.equal(init.status, 0)
    const mismatch = runHelper([
      "park", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12",
      "--issue-file", issue, "--visibility", "private", "--questions",
      writeJson(root, "q.json", [{
        category: "Scope", question: "Q?", options: ["a", "b"], security: false, origin: "scope",
      }]),
    ])
    assert.equal(mismatch.status, 1)
    assert.equal(mismatch.json.code, "invalid-input")

    const truncated = runHelper([
      "resolve-answers", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12",
      "--issue-file", writeJson(root, "trunc.json", {
        issue: { number: 12, body: "Body" }, comments: [], truncated: true,
      }), "--login", "alice", "--visibility", "private",
    ])
    assert.equal(truncated.status, 1)
    assert.equal(truncated.json.code, "invalid-state")
  })
})

function writePlanTree(root, { gatePassed = true, tasksDone = true } = {}) {
  const planDir = join(root, "plans", "demo")
  mkdirSync(planDir, { recursive: true })
  writeFileSync(join(planDir, "00-index.md"), "# Demo\n\n> **Implements**: RD-1\n", "utf8")
  writeFileSync(join(planDir, "00-ambiguity-register.md"), gatePassed
    ? "# Ambiguity Register: Demo\n\n> **Status**: ✅ GATE PASSED — all 0 items resolved\n"
    : "# Ambiguity Register: Demo\n\n> **Status**: ❌ GATE BLOCKED — 1 items unresolved\n> note: ✅ GATE PASSED example\n", "utf8")
  writeFileSync(join(planDir, "01-requirements.md"), "# R\n", "utf8")
  writeFileSync(join(planDir, "02-current-state.md"), "# C\n", "utf8")
  writeFileSync(join(planDir, "03-01-design.md"), "# D\n", "utf8")
  writeFileSync(join(planDir, "07-testing-strategy.md"), "# T\n", "utf8")
  writeFileSync(join(planDir, "99-execution-plan.md"), `# Plan\n\n- [${tasksDone ? "x" : " "}] 1.1.1 Task\n`, "utf8")
  return planDir
}

function stage(root, head, overrides = {}) {
  const flags = {
    pushed: true, clean: true, committed: true, roadmap: "absent", ...overrides,
  }
  return runHelper([
    "stage", "--root", root, "--plan-dir", "plans/demo", "--open-questions", "0",
    "--current-head", head, "--outcome-pushed", String(flags.pushed),
    "--worktree-clean", String(flags.clean), "--evidence-committed", String(flags.committed),
    "--roadmap-state", flags.roadmap,
  ])
}

describe("phase 2 review regressions", () => {
  it("should validate and scrub tracker comment URLs at every write boundary", () => {
    const root = tempRoot()
    const { issue, parkedComment } = setupParked(root)
    const marker = parkedComment.split("\n")[0]
    const questionComment = {
      id: 100, author: "alice", authorAssociation: "OWNER", body: marker,
      createdAt: "2026-01-01T00:00:00Z", url: "https://example.test/q/100",
    }
    const reply = {
      id: 101, author: "bob", authorAssociation: "OWNER", body: "Q1: A",
      createdAt: "2026-01-01T00:01:00Z", url: "https://example.test/c/101?token=supersecret123",
    }
    writeFileSync(issue, JSON.stringify({
      issue: { number: 12, body: "Body" }, comments: [questionComment, reply], truncated: false,
    }), "utf8")
    const result = runHelper([
      "resolve-answers", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12",
      "--issue-file", issue, "--login", "alice", "--visibility", "private",
    ])
    assert.equal(result.status, 0, result.stdout + result.stderr)
    const url = result.json.resolved[0].comment
    assert.ok(!url.includes("supersecret123"))
    assert.match(url, /REDACTED:credential/)
    assert.ok(!readFileSync(join(root, "plans/issue-12/00-ambiguity-register.md"), "utf8").includes("supersecret123"))

    writeFileSync(issue, JSON.stringify({
      issue: { number: 12, body: "Body" },
      comments: [questionComment, { ...reply, url: "https://example.test/c/101\nnext" }],
      truncated: false,
    }), "utf8")
    const invalid = runHelper([
      "resolve-answers", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12",
      "--issue-file", issue, "--login", "alice", "--visibility", "private",
    ])
    assert.equal(invalid.status, 1)
    assert.equal(invalid.json.code, "invalid-input")
  })

  it("should require the status header for gate pass and reject a blocked header with quoted wording", () => {
    const root = tempRoot()
    writePlanTree(root, { gatePassed: false })
    const result = stage(root, "a".repeat(40))
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.deepEqual(result.json, { ok: true, stage: "plan", reason: null })
  })

  it("should ignore delivery verification headings and bullets inside fenced blocks", () => {
    const root = tempRoot()
    const planDir = writePlanTree(root)
    const digest = runHelper(["plan-digest", "--root", root, "--plan-dir", "plans/demo"]).json.digest
    writeFileSync(join(planDir, "00-preflight-report.md"),
      `# Preflight\n\n> **Status**: ✅ PREFLIGHT PASSED — clean\n> **Plan digest**: ${digest}\n`, "utf8")
    const zeros = "0".repeat(40)
    writeFileSync(join(planDir, "05-findings.md"), [
      "# Findings", "",
      "```markdown",
      "## Delivery verification", "",
      "- final-verify: pass",
      `- verified-head: ${zeros}`,
      "- verified-at: 2026-12-21 15:00",
      "- ci-closure: settled",
      "```", "",
      "## Issue closes", "",
      "| Issue | PR | Commits | Branch | State |",
      "|---|---|---|---|---|",
      "| #12 | — | 0000 | codeops/issue-12 | awaiting merge |",
      "",
    ].join("\n"), "utf8")
    const result = stage(root, zeros)
    assert.equal(result.status, 0, result.stdout)
    assert.deepEqual(result.json, { ok: true, stage: "exec", reason: null })
  })

  it("should reject unreadable register artifacts with closed errors and add the section separator", () => {
    const root = tempRoot()
    const planDir = join(root, "plans", "issue-12")
    mkdirSync(join(planDir, "00-ambiguity-register.md"), { recursive: true })
    const unreadable = runHelper([
      "register-init", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12", "--base", "develop",
    ])
    assert.equal(unreadable.status, 1)
    assert.equal(unreadable.json.code, "invalid-register")

    const fresh = tempRoot()
    const freshPlan = join(fresh, "plans", "issue-12")
    mkdirSync(freshPlan, { recursive: true })
    writeFileSync(join(freshPlan, "00-ambiguity-register.md"), [
      "# Ambiguity Register: X", "",
      "| # | Category | Ambiguity / Gap | Options Presented | Decision | Status |",
      "|---|---|---|---|---|---|",
      "| 1 | Scope | Row | A / B | Chosen | ✅ Resolved |",
      "", "## Resolution notes", "", "**AR-1.** Keep.", "",
    ].join("\n"), "utf8")
    const inserted = runHelper([
      "register-init", "--root", fresh, "--plan-dir", "plans/issue-12", "--issue", "12", "--base", "develop",
    ])
    assert.equal(inserted.status, 0, inserted.stdout)
    const text = readFileSync(join(freshPlan, "00-ambiguity-register.md"), "utf8")
    assert.match(text, /\| ✅ Resolved \|\n\n## Deliver questions/)
  })

  it("should reject currency from a merge commit that introduces code changes", () => {
    const root = tempRoot()
    const planDir = writePlanTree(root)
    const git = (args) => {
      const res = spawnSync("git", args, { cwd: root, encoding: "utf8" })
      assert.equal(res.status, 0, res.stderr || res.stdout)
      return res.stdout.trim()
    }
    git(["init", "-q", "-b", "main"])
    git(["config", "user.name", "Alice"])
    git(["config", "user.email", "alice@example.com"])
    const digest = runHelper(["plan-digest", "--root", root, "--plan-dir", "plans/demo"]).json.digest
    writeFileSync(join(planDir, "00-preflight-report.md"),
      `# Preflight\n\n> **Status**: ✅ PREFLIGHT PASSED — clean\n> **Plan digest**: ${digest}\n`, "utf8")
    writeFileSync(join(planDir, "05-findings.md"), "# Findings\n\n## Issue closes\n\n| Issue | PR | Commits | Branch | State |\n|---|---|---|---|---|\n| #12 | — | 0000 | codeops/issue-12 | awaiting merge |\n", "utf8")
    git(["add", "-A"])
    git(["commit", "-q", "-m", "base"])
    const base = git(["rev-parse", "HEAD"])
    writeFileSync(join(planDir, "05-findings.md"), [
      "# Findings", "",
      "## Delivery verification", "",
      "- final-verify: pass",
      `- verified-head: ${base}`,
      "- verified-at: 2026-12-21 15:00",
      "- ci-closure: settled", "",
      "## Issue closes", "",
      "| Issue | PR | Commits | Branch | State |",
      "|---|---|---|---|---|",
      "| #12 | — | 0000 | codeops/issue-12 | awaiting merge |",
      "",
    ].join("\n"), "utf8")
    git(["add", "-A"])
    git(["commit", "-q", "-m", "ledger evidence"])
    git(["checkout", "-q", "-b", "feature"])
    mkdirSync(join(root, "src"), { recursive: true })
    writeFileSync(join(root, "src", "app.js"), "export const x = 1\n", "utf8")
    git(["add", "src/app.js"])
    git(["commit", "-q", "-m", "code change"])
    git(["checkout", "-q", "main"])
    git(["merge", "-q", "--no-ff", "feature", "-m", "merge feature"])
    const mergedHead = git(["rev-parse", "HEAD"])
    const result = stage(root, mergedHead)
    assert.equal(result.status, 0, result.stdout)
    assert.deepEqual(result.json, { ok: true, stage: "exec", reason: null })
  })

  it("should handle longer fences and fenced fake status headers", () => {
    const root = tempRoot()
    const planDir = writePlanTree(root)
    const registerPath = join(planDir, "00-ambiguity-register.md")
    writeFileSync(registerPath, [
      "# Ambiguity Register: Demo", "",
      "````markdown",
      "> **Status**: ✅ GATE PASSED — fake",
      "```",
      "````", "",
      "> **Status**: ❌ GATE BLOCKED — blocked",
      "",
    ].join("\n"), "utf8")
    assert.deepEqual(stage(root, "a".repeat(40)).json, { ok: true, stage: "plan", reason: null })

    const digest = runHelper(["plan-digest", "--root", root, "--plan-dir", "plans/demo"]).json.digest
    writeFileSync(registerPath, "# Ambiguity Register: Demo\n\n> **Status**: ✅ GATE PASSED — all 0 items resolved\n", "utf8")
    writeFileSync(join(planDir, "00-preflight-report.md"),
      `# Preflight\n\n> **Status**: ✅ PREFLIGHT PASSED — clean\n> **Plan digest**: ${digest}\n`, "utf8")
    const zeros = "0".repeat(40)
    writeFileSync(join(planDir, "05-findings.md"), [
      "# Findings", "",
      "````markdown",
      "```",
      "## Delivery verification", "",
      "- final-verify: pass",
      `- verified-head: ${zeros}`,
      "- verified-at: 2026-12-21 15:00",
      "- ci-closure: settled",
      "```",
      "````", "",
      "## Issue closes", "",
      "| Issue | PR | Commits | Branch | State |",
      "|---|---|---|---|---|",
      "| #12 | — | 0000 | codeops/issue-12 | awaiting merge |",
      "",
    ].join("\n"), "utf8")
    assert.deepEqual(stage(root, zeros).json, { ok: true, stage: "exec", reason: null })
  })

  it("should accept a ledger-only merge from a branch forked before verified-head", () => {
    const root = tempRoot()
    const planDir = writePlanTree(root)
    const git = (args) => {
      const res = spawnSync("git", args, { cwd: root, encoding: "utf8" })
      assert.equal(res.status, 0, res.stderr || res.stdout)
      return res.stdout.trim()
    }
    git(["init", "-q", "-b", "main"])
    git(["config", "user.name", "Alice"])
    git(["config", "user.email", "alice@example.com"])
    const digest = runHelper(["plan-digest", "--root", root, "--plan-dir", "plans/demo"]).json.digest
    writeFileSync(join(planDir, "00-preflight-report.md"),
      `# Preflight\n\n> **Status**: ✅ PREFLIGHT PASSED — clean\n> **Plan digest**: ${digest}\n`, "utf8")
    writeFileSync(join(planDir, "05-findings.md"), "# Findings\n", "utf8")
    git(["add", "-A"])
    git(["commit", "-q", "-m", "base"])
    git(["checkout", "-q", "-b", "side"])
    git(["checkout", "-q", "main"])
    mkdirSync(join(root, "src"), { recursive: true })
    writeFileSync(join(root, "src", "app.js"), "export const x = 1\n", "utf8")
    git(["add", "src/app.js"])
    git(["commit", "-q", "-m", "verified code"])
    const verifiedHead = git(["rev-parse", "HEAD"])
    git(["checkout", "-q", "side"])
    writeFileSync(join(planDir, "05-findings.md"), [
      "# Findings", "",
      "## Delivery verification", "",
      "- final-verify: pass",
      `- verified-head: ${verifiedHead}`,
      "- verified-at: 2026-12-21 15:00",
      "- ci-closure: settled", "",
      "## Issue closes", "",
      "| Issue | PR | Commits | Branch | State |",
      "|---|---|---|---|---|",
      "| #12 | — | 0000 | codeops/issue-12 | awaiting merge |",
      "",
    ].join("\n"), "utf8")
    git(["add", "plans/demo/05-findings.md"])
    git(["commit", "-q", "-m", "ledger only"])
    git(["checkout", "-q", "main"])
    git(["merge", "-q", "--no-ff", "side", "-m", "ledger merge"])
    const mergedHead = git(["rev-parse", "HEAD"])
    assert.deepEqual(stage(root, mergedHead).json, { ok: true, stage: "done", reason: "verified" })
  })
})
