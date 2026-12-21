/**
 * Specification tests for `codeops_deliver.py park` core behavior.
 *
 * Covers Q/AR allocation, table row rendering, shared register rows, comment
 * marker/body hash, lettered options and reply format, repeated parks, and
 * scrubbing/escaping of pipe/newline/credential text.
 *
 * This is the specification oracle: a failing case means the helper is
 * wrong, never the test.
 *
 * @module codeops_deliver_park.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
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
  const dir = mkdtempSync(join(TMP_BASE, "codeops-deliver-park-"))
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

function initRegister(root, base = "develop") {
  const result = runHelper([
    "register-init", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12", "--base", base,
  ])
  assert.equal(result.status, 0, result.stdout + result.stderr)
}

function issueFile(root, body = "A body", name = "issue.json", envelope = false) {
  const payload = {
    issue: { number: 12, body },
    comments: [],
    truncated: false,
  }
  const value = envelope
    ? { ok: true, provider: "github", result: payload, error: null, warnings: [] }
    : payload
  const path = join(root, name)
  writeFileSync(path, JSON.stringify(value), "utf8")
  return path
}

function questionsFile(root, questions, name = "questions.json") {
  const path = join(root, name)
  writeFileSync(path, JSON.stringify(questions), "utf8")
  return path
}

function question(overrides = {}) {
  return {
    category: "Scope",
    question: "Which base branch?",
    options: ["develop", "main"],
    security: false,
    origin: "scope",
    ...overrides,
  }
}

function park(root, questionsPath, issuePath, visibility = "private") {
  return runHelper([
    "park", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12",
    "--issue-file", issuePath, "--visibility", visibility, "--questions", questionsPath,
  ])
}

function bodyHash(body) {
  return createHash("sha256").update(body, "utf8").digest("hex").slice(0, 16)
}

describe("ST-20 park core allocation and comment rendering", () => {
  it("should allocate Q/AR rows, update both tables, and render the questions comment", () => {
    const root = tempRoot()
    initRegister(root)
    const issue = issueFile(root, "A body\n")
    const questions = questionsFile(root, [
      question(),
      question({
        category: "Technical",
        question: "Which split should be applied?",
        options: ["Keep whole", "Split module"],
        origin: "file-split",
      }),
    ])
    const result = park(root, questions, issue)
    assert.equal(result.status, 0, result.stdout + result.stderr)
    const value = result.json
    assert.equal(value.ok, true)
    assert.equal(value.hash, bodyHash("A body\n"))
    assert.deepEqual(value.open, ["Q1", "Q2"])
    assert.equal(value.questions.length, 2)
    assert.deepEqual(value.questions[0], {
      q: "Q1",
      ar: "AR-1",
      question: "Which base branch?",
      options: ["develop", "main"],
      status: "open",
      answer: "",
      comment: "",
    })
    assert.equal(value.questions[1].q, "Q2")
    assert.equal(value.questions[1].ar, "AR-2")
    assert.equal(value.questions[1].options[0], "Keep whole", "recommended option stays first")

    const lines = value.commentBody.split("\n")
    assert.equal(lines[0], `<!-- codeops:deliver-questions v1 body=${bodyHash("A body\n")} -->`)
    assert.match(value.commentBody, /Q1: Which base branch\?/)
    assert.match(value.commentBody, /A\) develop\nB\) main/)
    assert.match(value.commentBody, /Q1: <letter>/)
    assert.match(value.commentBody, /Q1: other: <text>/)
    assert.match(value.commentBody, /Q2: Which split should be applied\?/)
    assert.match(value.commentBody, /A\) Keep whole\nB\) Split module/)

    const text = readFileSync(join(root, "plans/issue-12/00-ambiguity-register.md"), "utf8")
    assert.match(text, /^\| Q1 \| AR-1 \| Which base branch\? \| \["develop","main"\] \| open \|  \|  \|$/m)
    assert.match(text, /^\| Q2 \| AR-2 \| Which split should be applied\? \| \["Keep whole","Split module"\] \| open \|  \|  \|$/m)
    assert.match(text, /^\| 1 \| Deliver question \| Which base branch\? \| A\) develop; B\) main \| — \| ❌ Open \|$/m)
    assert.match(text, /^\| 2 \| Deliver question \| Which split should be applied\? \| A\) Keep whole; B\) Split module \| — \| ❌ Open \|$/m)
  })

  it("should accept a five-key issue envelope and preserve existing rows on a repeated park", () => {
    const root = tempRoot()
    initRegister(root)
    const issue = issueFile(root, "Body", "envelope.json", true)
    const first = park(root, questionsFile(root, [question()], "q1.json"), issue)
    assert.equal(first.status, 0, first.stdout)
    const second = park(
      root,
      questionsFile(root, [question({ question: "Which release?", options: ["Next", "Later"] })], "q2.json"),
      issue,
    )
    assert.equal(second.status, 0, second.stdout)
    const value = second.json
    assert.deepEqual(value.open, ["Q1", "Q2"])
    assert.deepEqual(value.questions.map((q) => q.q), ["Q1", "Q2"])
    assert.deepEqual(value.questions.map((q) => q.ar), ["AR-1", "AR-2"])
    assert.equal(value.questions[0].question, "Which base branch?")
    assert.equal(value.questions[1].question, "Which release?")
    assert.ok(value.commentBody.includes("Q1: Which base branch?"))
    assert.ok(value.commentBody.includes("Q2: Which release?"))
    const text = readFileSync(join(root, "plans/issue-12/00-ambiguity-register.md"), "utf8")
    assert.equal((text.match(/^\| Q1 \|/gm) || []).length, 1)
    assert.equal((text.match(/^\| Q2 \|/gm) || []).length, 1)
    assert.match(text, /^\| 2 \| Deliver question \| Which release\?/m)
  })

  it("should scrub credentials and collapse/escape pipes and newlines in cells and comments", () => {
    const root = tempRoot()
    initRegister(root)
    const issue = issueFile(root, "Body")
    const questions = questionsFile(root, [
      question({
        question: "Use | pipe\npassword=supersecret",
        options: ["first|opt\nline", "token=abc123"],
      }),
    ])
    const result = park(root, questions, issue)
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.doesNotMatch(result.stdout, /supersecret|abc123/)
    assert.doesNotMatch(result.json.commentBody, /supersecret|abc123/)
    assert.match(result.json.commentBody, /Use \| pipe password=\[REDACTED:credential\]/)
    const text = readFileSync(join(root, "plans/issue-12/00-ambiguity-register.md"), "utf8")
    assert.doesNotMatch(text, /supersecret|abc123/)
    assert.match(text, /\[REDACTED:credential\]/)
    const row = text.split("\n").find((line) => line.startsWith("| Q1 |"))
    assert.ok(row)
    assert.ok(row.includes("\\|"), "pipes must be escaped in table cells")
    assert.equal(row.split("password=supersecret").length, 1)
  })
})
