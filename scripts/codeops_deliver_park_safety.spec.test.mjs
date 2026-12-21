/**
 * Specification tests for parking safety: security refusal, scrubbing,
 * option caps, 60,000-character refusal, and near-limit framed comment
 * acceptance through the adapter payload reader.
 *
 * This is the specification oracle: a failing case means the helper is
 * wrong, never the test.
 *
 * @module codeops_deliver_park_safety.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { forkFixture, githubGh, issueFixture, makeBin, ok, run } from "./codeops_repo_fixtures.mjs"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const HELPER = join(ROOT, "scripts", "codeops_deliver.py")
const TMP_BASE = process.env.CODEOPS_TMPDIR || tmpdir()
const roots = []

after(() => {
  while (roots.length > 0) rmSync(roots.pop(), { recursive: true, force: true })
})

function tempRoot() {
  const dir = mkdtempSync(join(TMP_BASE, "codeops-deliver-park-safety-"))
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

function setup(root, body = "Body") {
  const init = runHelper([
    "register-init", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12", "--base", "develop",
  ])
  assert.equal(init.status, 0, init.stdout + init.stderr)
  const issue = join(root, "issue.json")
  writeFileSync(issue, JSON.stringify({
    issue: { number: 12, body }, comments: [], truncated: false,
  }), "utf8")
  return issue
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

function park(root, issue, questions, visibility = "private", name = "questions.json") {
  const file = join(root, name)
  writeFileSync(file, JSON.stringify(questions), "utf8")
  return runHelper([
    "park", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12",
    "--issue-file", issue, "--visibility", visibility, "--questions", file,
  ])
}

function registerText(root) {
  return readFileSync(join(root, "plans/issue-12/00-ambiguity-register.md"), "utf8")
}

describe("ST-21 park security refusal and schema bounds", () => {
  it("should refuse security questions on non-private visibility before any write", () => {
    for (const visibility of ["public", "internal", "unknown"]) {
      const root = tempRoot()
      const issue = setup(root)
      const before = registerText(root)
      for (const record of [
        question({ security: true }),
        question({ origin: "security-finding" }),
        question({ uncertain: true }),
        question({ category: "Security & compliance" }),
      ]) {
        const result = park(root, issue, [record], visibility)
        assert.equal(result.status, 1, result.stdout)
        assert.equal(result.json.code, "security-question")
        assert.equal(registerText(root), before)
      }
    }
  })

  it("should allow a security question on a private repository after scrubbing", () => {
    const root = tempRoot()
    const issue = setup(root)
    const result = park(root, issue, [
      question({ security: true, question: "Security token=secret123 policy?" }),
    ])
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.equal(result.json.open.length, 1)
    assert.doesNotMatch(result.stdout, /secret123/)
    assert.doesNotMatch(registerText(root), /secret123/)
    assert.match(registerText(root), /\[REDACTED:credential\]/)
  })

  it("should refuse fewer than two or more than 26 options before writing", () => {
    const root = tempRoot()
    const issue = setup(root)
    const before = registerText(root)
    for (const options of [["only"], Array.from({ length: 27 }, (_, i) => `o${i}`)]) {
      const result = park(root, issue, [question({ options })])
      assert.equal(result.status, 1)
      assert.equal(result.json.code, "invalid-input")
      assert.equal(registerText(root), before)
    }
  })
})

describe("ST-20/21 park comment bounds and framed adapter acceptance", () => {
  it("should refuse a questions comment over 60,000 characters with no register write", () => {
    const root = tempRoot()
    const issue = setup(root)
    const before = registerText(root)
    const result = park(root, issue, [
      question({ question: "q".repeat(60050) }),
    ])
    assert.equal(result.status, 1)
    assert.equal(result.json.code, "comment-too-large")
    assert.equal(registerText(root), before)
  })

  it("should accept a near-limit rendered comment through the framed adapter payload reader", () => {
    const probeRoot = tempRoot()
    const probeIssue = setup(probeRoot)
    const probe = park(probeRoot, probeIssue, [question({ question: "q" })])
    assert.equal(probe.status, 0, probe.stdout)
    const overhead = probe.json.commentBody.length - 1
    const targetLength = 59900
    const questionLength = targetLength - overhead
    const text = "\"".repeat(200) + "q".repeat(questionLength - 200)

    const root = tempRoot()
    const issue = setup(root)
    const result = park(root, issue, [question({ question: text })])
    assert.equal(result.status, 0, result.stdout + result.stderr)
    const commentBody = result.json.commentBody
    assert.equal(commentBody.length, targetLength)
    const payload = join(root, "comment-payload.json")
    const payloadText = JSON.stringify({ body: commentBody })
    assert.ok(payloadText.length > 60000, "JSON framing must exceed the old raw cap")
    writeFileSync(payload, payloadText, "utf8")

    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues/7": ok(issueFixture({ number: 7 })),
        "api:GET /repos/org/proj/issues/7/comments": ok([]),
      }),
    })
    const posted = run(fixture, bin, ["issue", "comment", "7", "--payload", payload])
    assert.equal(posted.status, 0, posted.stdout)
    assert.equal(posted.json().result.changed, true)
    const call = bin.ghLog().find((entry) => entry.key === "issue comment")
    assert.ok(call.bodyFile.startsWith(commentBody))
  })
})
