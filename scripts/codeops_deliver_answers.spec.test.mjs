/**
 * Specification tests for `codeops_deliver.py resolve-answers` trust and grammar.
 *
 * Covers authoritative own-account marker selection, trusted-association
 * filtering, ordering/tie-break, consumed comments, duplicate and invalid
 * answer invalidation without fallback, fence/blockquote exclusion, mixed
 * case, atomic updates, and no-write refusals.
 *
 * This is the specification oracle: a failing case means the helper is
 * wrong, never the test.
 *
 * @module codeops_deliver_answers.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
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

function comment(id, body, overrides = {}) {
  return {
    id,
    author: "bob",
    authorAssociation: "OWNER",
    body,
    createdAt: "2026-01-01T00:01:00Z",
    url: `https://github.com/org/proj/issues/12#issuecomment-${id}`,
    ...overrides,
  }
}

function setup() {
  const root = mkdtempSync(join(TMP_BASE, "codeops-deliver-answers-"))
  roots.push(root)
  const init = runHelper([
    "register-init", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12", "--base", "develop",
  ])
  assert.equal(init.status, 0, init.stdout + init.stderr)
  const issuePath = join(root, "issue.json")
  const emptyIssue = { issue: { number: 12, body: "A body" }, comments: [], truncated: false }
  writeFileSync(issuePath, JSON.stringify(emptyIssue), "utf8")
  const questionsPath = join(root, "questions.json")
  writeFileSync(questionsPath, JSON.stringify([
    question(),
    question({ question: "Which split?", options: ["Keep whole", "Split module"], origin: "file-split" }),
  ]), "utf8")
  const parked = runHelper([
    "park", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12",
    "--issue-file", issuePath, "--visibility", "private", "--questions", questionsPath,
  ])
  assert.equal(parked.status, 0, parked.stdout + parked.stderr)
  const questionsComment = comment(100, parked.json.commentBody, {
    author: "alice",
    authorAssociation: "OWNER",
    createdAt: "2026-01-01T00:00:00Z",
  })
  return { root, issuePath, questionsComment }
}

function resolveAnswers(root, issuePath, comments, extra = {}) {
  writeFileSync(issuePath, JSON.stringify({
    issue: { number: 12, body: "A body" },
    comments,
    truncated: extra.truncated ?? false,
  }), "utf8")
  return runHelper([
    "resolve-answers", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12",
    "--issue-file", issuePath, "--login", "alice", "--visibility", "private",
  ])
}

function registerText(root) {
  return readFileSync(join(root, "plans/issue-12/00-ambiguity-register.md"), "utf8")
}

function row(text, q) {
  const line = text.split("\n").find((item) => item.startsWith(`| ${q} |`))
  assert.ok(line, `missing row ${q}`)
  const cells = line.split("|").slice(1, -1).map((cell) => cell.trim())
  return { status: cells[4], answer: cells[5], comment: cells[6] }
}

describe("ST-22 authoritative marker, trust, and ordering", () => {
  it("should accept only trusted comments newer than the own-account questions marker", () => {
    const { root, issuePath, questionsComment } = setup()
    const trusted = comment(101, "Q1: B", {
      authorAssociation: "MEMBER",
      createdAt: "2026-01-01T00:01:00Z",
    })
    const untrusted = comment(102, "Q2: A", {
      authorAssociation: "CONTRIBUTOR",
      createdAt: "2026-01-01T00:05:00Z",
    })
    const older = comment(99, "Q2: B", {
      authorAssociation: "OWNER",
      createdAt: "2025-12-31T23:59:00Z",
    })
    const forged = comment(103, `<!-- codeops:deliver-questions v1 body=${"0".repeat(16)} -->\nQ2: C`, {
      author: "bob",
      authorAssociation: "OWNER",
      createdAt: "2026-01-01T00:10:00Z",
    })
    const result = resolveAnswers(root, issuePath, [questionsComment, trusted, untrusted, older, forged])
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.equal(result.json.open.includes("Q2"), true)
    assert.equal(result.json.open.includes("Q1"), false)
    const text = registerText(root)
    assert.deepEqual(row(text, "Q1"), {
      status: "answered", answer: "B", comment: trusted.url,
    })
    assert.deepEqual(row(text, "Q2"), { status: "open", answer: "", comment: "" })
    assert.match(text, /\| 1 \| Deliver question \|.*\| ✅ Resolved — answered via comment: .*issuecomment-101 \(B\) \|/)
  })

  it("should break createdAt ties by numeric comment id and accept mixed case", () => {
    const { root, issuePath, questionsComment } = setup()
    const lower = comment(200, "q1: b", { createdAt: "2026-01-01T00:05:00Z" })
    const higher = comment(201, "Q1: A", { createdAt: "2026-01-01T00:05:00Z" })
    const newer = comment(150, "Q2: B", { createdAt: "2026-01-01T00:06:00Z" })
    const result = resolveAnswers(root, issuePath, [questionsComment, lower, higher, newer])
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.deepEqual(result.json.open, [])
    const text = registerText(root)
    assert.equal(row(text, "Q1").answer, "A")
    assert.equal(row(text, "Q2").answer, "B")
  })

  it("should ignore fenced and blockquoted lines while accepting elsewhere in the comment", () => {
    const { root, issuePath, questionsComment } = setup()
    const body = [
      "```",
      "Q1: B",
      "```",
      "> Q1: A",
      "Q2: B",
    ].join("\n")
    const result = resolveAnswers(root, issuePath, [
      questionsComment,
      comment(101, body, { createdAt: "2026-01-01T00:01:00Z" }),
    ])
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.deepEqual(result.json.open, ["Q1"])
    const text = registerText(root)
    assert.deepEqual(row(text, "Q1"), { status: "open", answer: "", comment: "" })
    assert.equal(row(text, "Q2").answer, "B")
  })
})

describe("ST-22 invalid attempts, duplicates, consumed URLs, and no-write", () => {
  it("should invalidate on newer invalid or duplicate lines without falling back to older answers", () => {
    const cases = [
      { body: "Q1: B\nQ1: A", id: 202 },
      { body: "Q1: D", id: 202 },
      { body: "Q1: B extra", id: 202 },
      { body: "Q1:", id: 202 },
      { body: "Q1: other:", id: 202 },
    ]
    for (const item of cases) {
      const { root, issuePath, questionsComment } = setup()
      const older = comment(101, "Q1: B", { createdAt: "2026-01-01T00:01:00Z" })
      const newer = comment(item.id, item.body, { createdAt: "2026-01-01T00:02:00Z" })
      const result = resolveAnswers(root, issuePath, [questionsComment, older, newer])
      assert.equal(result.status, 0, result.stdout + result.stderr)
      assert.ok(result.json.open.includes("Q1"), item.body)
      assert.deepEqual(row(registerText(root), "Q1"), {
        status: "open", answer: "", comment: "",
      })
    }
  })

  it("should ignore a consumed comment URL while keeping other questions in it eligible", () => {
    const { root, issuePath, questionsComment } = setup()
    const shared = comment(101, "Q1: B\nQ2: A", {
      createdAt: "2026-01-01T00:01:00Z",
    })
    const first = resolveAnswers(root, issuePath, [questionsComment, shared])
    assert.equal(first.status, 0, first.stdout + first.stderr)
    assert.deepEqual(first.json.open, [])
    const text = registerText(root)
    assert.deepEqual(row(text, "Q1"), { status: "answered", answer: "B", comment: shared.url })
    assert.deepEqual(row(text, "Q2"), { status: "answered", answer: "A", comment: shared.url })

    const fresh = setup()
    const onlyShared = resolveAnswers(fresh.root, fresh.issuePath, [fresh.questionsComment, shared])
    assert.equal(onlyShared.status, 0, onlyShared.stdout)
    assert.deepEqual(onlyShared.json.open, [])
    const after = registerText(fresh.root)
    const consumedAgain = resolveAnswers(fresh.root, fresh.issuePath, [fresh.questionsComment, shared])
    assert.equal(consumedAgain.status, 0, consumedAgain.stdout)
    assert.equal(consumedAgain.json.hasNewTrustedReply, false)
    assert.equal(consumedAgain.json.reparkRequired, false)
    assert.equal(registerText(fresh.root), after)
  })

  it("should refuse truncated, mismatched, malformed, and drifted inputs without writes", () => {
    const { root, issuePath, questionsComment } = setup()
    const before = registerText(root)
    const truncated = resolveAnswers(root, issuePath, [questionsComment], { truncated: true })
    assert.equal(truncated.status, 1)
    assert.equal(truncated.json.code, "invalid-state")
    assert.equal(registerText(root), before)

    const malformed = resolveAnswers(root, issuePath, [{ id: "bad", body: "Q1: B" }])
    assert.equal(malformed.status, 1)
    assert.equal(malformed.json.code, "invalid-input")
    assert.equal(registerText(root), before)

    const driftRoot = setup()
    const driftPath = join(driftRoot.root, "plans/issue-12/00-ambiguity-register.md")
    const drifted = registerText(driftRoot.root).replace(/^\| 2 \| Deliver question \|.*\n/m, "")
    writeFileSync(driftPath, drifted, "utf8")
    const drift = resolveAnswers(driftRoot.root, driftRoot.issuePath, [driftRoot.questionsComment])
    assert.equal(drift.status, 1)
    assert.equal(drift.json.code, "invalid-register")
    assert.equal(registerText(driftRoot.root), drifted)
  })
})
