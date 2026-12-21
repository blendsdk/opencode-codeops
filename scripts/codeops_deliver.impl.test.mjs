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
