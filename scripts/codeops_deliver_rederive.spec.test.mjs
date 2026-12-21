/**
 * Specification tests for answer re-derivation, paraphrases, recovery, and
 * re-park revision triggers in `codeops_deliver.py resolve-answers`.
 *
 * Covers ST-23 (other/paraphrase, body-hash re-derivation, security, schema),
 * ST-24 (cheap exit, invalid replies, revision priority, recovery, bounds),
 * and the re-derived security cases from ST-21.
 *
 * This is the specification oracle: a failing case means the helper is
 * wrong, never the test.
 *
 * @module codeops_deliver_rederive.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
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
  const dir = mkdtempSync(join(TMP_BASE, "codeops-deliver-rederive-"))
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

function hashBody(body) {
  return createHash("sha256").update(body, "utf8").digest("hex").slice(0, 16)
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
    createdAt: `2026-01-01T00:${String(id).padStart(2, "0")}:00Z`,
    url: `https://github.com/org/proj/issues/12#issuecomment-${id}`,
    ...overrides,
  }
}

function setup(questions, body = "A body") {
  const root = tempRoot()
  const init = runHelper([
    "register-init", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12", "--base", "develop",
  ])
  assert.equal(init.status, 0, init.stdout + init.stderr)
  const issuePath = join(root, "issue.json")
  writeFileSync(issuePath, JSON.stringify({
    issue: { number: 12, body }, comments: [], truncated: false,
  }), "utf8")
  const questionsPath = join(root, "questions.json")
  writeFileSync(questionsPath, JSON.stringify(questions), "utf8")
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
  return { root, issuePath, questionsComment, parkedCommentBody: parked.json.commentBody }
}

function writeIssue(issuePath, body, comments, truncated = false) {
  writeFileSync(issuePath, JSON.stringify({
    issue: { number: 12, body },
    comments,
    truncated,
  }), "utf8")
}

function resolveAnswers(root, issuePath, extra = [], visibility = "private") {
  return runHelper([
    "resolve-answers", "--root", root, "--plan-dir", "plans/issue-12", "--issue", "12",
    "--issue-file", issuePath, "--login", "alice", "--visibility", visibility, ...extra,
  ])
}

function registerText(root) {
  return readFileSync(join(root, "plans/issue-12/00-ambiguity-register.md"), "utf8")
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

function deliverRow(text, q) {
  const line = text.split("\n").find((item) => item.startsWith(`| ${q} |`))
  assert.ok(line, `missing ${q}`)
  const cells = splitRow(line)
  return { q: cells[0], ar: cells[1], question: cells[2], options: JSON.parse(cells[3]), status: cells[4], answer: cells[5], comment: cells[6] }
}

function writeJson(root, name, value) {
  const path = join(root, name)
  writeFileSync(path, JSON.stringify(value), "utf8")
  return path
}

describe("ST-23 other answers, paraphrases, and re-derivation", () => {
  it("should scrub and bound other answers, require paraphrase, and store the escaped summary", () => {
    const { root, issuePath, questionsComment } = setup([question()])
    const before = registerText(root)
    const reply = comment(101, `Q1: other: a|b token=hidden123 ${"x".repeat(560)}\\`)
    writeIssue(issuePath, "A body", [questionsComment, reply])
    const needed = resolveAnswers(root, issuePath)
    assert.equal(needed.status, 0, needed.stdout + needed.stderr)
    assert.equal(needed.json.needsParaphrase.length, 1)
    assert.equal(needed.json.needsParaphrase[0].q, "Q1")
    assert.equal(needed.json.needsParaphrase[0].comment, reply.url)
    assert.doesNotMatch(needed.json.needsParaphrase[0].text, /hidden123/)
    assert.doesNotMatch(needed.json.needsParaphrase[0].text, /\n/)
    assert.equal(registerText(root), before)

    const summary = `choose develop|main\ntoken=anothersecret ${"y".repeat(600)}\\`
    const paraphrases = writeJson(root, "paraphrases.json", { [`Q1@${reply.url}`]: summary })
    const applied = resolveAnswers(root, issuePath, ["--paraphrases", paraphrases])
    assert.equal(applied.status, 0, applied.stdout + applied.stderr)
    assert.deepEqual(applied.json.needsParaphrase, [])
    assert.deepEqual(applied.json.open, [])
    assert.equal(applied.json.resolved.length, 1)
    assert.equal(applied.json.resolved[0].q, "Q1")
    assert.equal(applied.json.resolved[0].comment, reply.url)
    const answer = applied.json.resolved[0].answer
    assert.ok(answer.startsWith("other: "))
    assert.ok(answer.length - "other: ".length <= 500)
    assert.doesNotMatch(answer, /anothersecret|\n/)
    const row = deliverRow(registerText(root), "Q1")
    assert.equal(row.status, "answered")
    assert.equal(row.answer, answer)
    assert.equal(row.comment, reply.url)
    const rawLine = registerText(root).split("\n").find((line) => line.startsWith("| Q1 |"))
    assert.ok(rawLine.includes("\\|"))
    assert.equal(splitRow(rawLine).length, 7)
    assert.doesNotMatch(registerText(root), /anothersecret/)
  })

  it("should return needsRederivation on a body hash change without rederived input", () => {
    const { root, issuePath, questionsComment } = setup([question()])
    const before = registerText(root)
    writeIssue(issuePath, "New body", [questionsComment])
    const result = resolveAnswers(root, issuePath)
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.equal(result.json.bodyChanged, true)
    assert.equal(result.json.needsRederivation, true)
    assert.deepEqual(result.json.open, ["Q1"])
    assert.equal(registerText(root), before)
  })

  it("should apply rederived changed, unchanged, resolved, and new questions", () => {
    const { root, issuePath, questionsComment } = setup([
      question(),
      question({ question: "Which split?", options: ["Keep whole", "Split module"], origin: "file-split" }),
      question({ question: "Which release?", options: ["Now", "Later"] }),
    ])
    const answers = comment(101, "Q1: A\nQ3: A")
    writeIssue(issuePath, "A body", [questionsComment, answers])
    const seeded = resolveAnswers(root, issuePath)
    assert.equal(seeded.status, 0, seeded.stdout + seeded.stderr)
    assert.deepEqual(seeded.json.open, ["Q2"])

    writeIssue(issuePath, "New body", [questionsComment, answers])
    const rederived = writeJson(root, "rederived.json", [
      { q: "Q1", ...question({ question: "Which base branch now?" }) },
      { q: "Q2", ...question({ question: "Which  split?", options: ["Keep whole", "Split module"], origin: "file-split" }) },
      { q: "Q3", ...question({ question: "Which release?", options: ["Now", "Later"] }) },
      question({ question: "Which extra?", options: ["One", "Two"] }),
    ])
    const result = resolveAnswers(root, issuePath, ["--rederived", rederived])
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.equal(result.json.bodyChanged, true)
    assert.equal(result.json.needsRederivation, false)
    assert.deepEqual(result.json.open, ["Q1", "Q2", "Q4"])
    assert.deepEqual(result.json.resolved, [
      { q: "Q3", answer: "A", comment: answers.url },
    ])
    assert.equal(result.json.reparkRequired, true)
    const text = registerText(root)
    assert.deepEqual(deliverRow(text, "Q1"), {
      q: "Q1", ar: "AR-1", question: "Which base branch now?", options: ["develop", "main"],
      status: "open", answer: "", comment: "",
    })
    assert.equal(deliverRow(text, "Q2").question, "Which split?")
    assert.equal(deliverRow(text, "Q2").status, "open")
    assert.equal(deliverRow(text, "Q3").status, "answered")
    assert.equal(deliverRow(text, "Q3").answer, "A")
    assert.equal(deliverRow(text, "Q4").ar, "AR-4")
    assert.equal(deliverRow(text, "Q4").status, "open")
    assert.match(text, /^\| 4 \| Deliver question \| Which extra\? /m)
    const lines = result.json.commentBody.split("\n")
    assert.equal(lines[0], `<!-- codeops:deliver-questions v1 body=${hashBody("New body")} -->`)
    assert.equal(lines[1], "Repark-for: body-change")
    assert.match(result.json.commentBody, /Q1: Which base branch now\?/)
    assert.match(result.json.commentBody, /Q2: Which split\?/)
    assert.match(result.json.commentBody, /Q4: Which extra\?/)
    assert.doesNotMatch(result.json.commentBody, /^Q3:/m)
  })

  it("should reject omitted/unknown/duplicate/schema-invalid rederived records without writes", () => {
    const { root, issuePath, questionsComment } = setup([question(), question({ question: "Which split?", options: ["Keep whole", "Split module"] })])
    writeIssue(issuePath, "New body", [questionsComment])
    const before = registerText(root)
    const invalidSets = [
      [{ q: "Q1", ...question() }],
      [
        { q: "Q1", ...question() },
        { q: "Q2", ...question({ question: "Which split?", options: ["Keep whole", "Split module"] }) },
        { q: "Q9", ...question() },
      ],
      [
        { q: "Q1", ...question() },
        { q: "Q1", ...question() },
        { q: "Q2", ...question({ question: "Which split?", options: ["Keep whole", "Split module"] }) },
      ],
      [
        { q: "Q1", ...question(), extra: true },
        { q: "Q2", ...question({ question: "Which split?", options: ["Keep whole", "Split module"] }) },
      ],
      [
        { q: "Q1", ...question({ options: ["only"] }) },
        { q: "Q2", ...question({ question: "Which split?", options: ["Keep whole", "Split module"] }) },
      ],
    ]
    for (const [index, records] of invalidSets.entries()) {
      const path = writeJson(root, `invalid-rederived-${index}.json`, records)
      const result = resolveAnswers(root, issuePath, ["--rederived", path])
      assert.equal(result.status, 1, JSON.stringify(records))
      assert.equal(result.json.code, "invalid-input")
      assert.equal(registerText(root), before)
    }
  })

  it("should refuse re-derived security questions on non-private visibility and allow private", () => {
    const { root, issuePath, questionsComment } = setup([question()])
    writeIssue(issuePath, "New body", [questionsComment])
    const before = registerText(root)
    const records = [{ q: "Q1", ...question({ security: true }) }]
    const path = writeJson(root, "security-rederived.json", records)
    for (const visibility of ["public", "internal", "unknown"]) {
      const refused = resolveAnswers(root, issuePath, ["--rederived", path], visibility)
      assert.equal(refused.status, 1)
      assert.equal(refused.json.code, "security-question")
      assert.equal(registerText(root), before)
    }
    const privateResult = resolveAnswers(root, issuePath, ["--rederived", path], "private")
    assert.equal(privateResult.status, 0, privateResult.stdout + privateResult.stderr)
    assert.equal(privateResult.json.ok, true)
    assert.match(privateResult.json.commentBody, /Repark-for: body-change/)

    const newSecurity = writeJson(root, "new-security.json", [
      { q: "Q1", ...question() },
      { ...question({ question: "Security concern?", origin: "security-finding" }) },
    ])
    const refusedNew = resolveAnswers(root, issuePath, ["--rederived", newSecurity], "public")
    assert.equal(refusedNew.status, 1)
    assert.equal(refusedNew.json.code, "security-question")
  })
})

describe("ST-24 re-park, recovery, revision priority, and bounds", () => {
  it("should cheap-exit when no new trusted reply exists and re-park on an invalid reply", () => {
    const { root, issuePath, questionsComment } = setup([
      question(),
      question({ question: "Which split?", options: ["Keep whole", "Split module"] }),
    ])
    writeIssue(issuePath, "A body", [questionsComment])
    const before = registerText(root)
    const quiet = resolveAnswers(root, issuePath)
    assert.equal(quiet.status, 0, quiet.stdout)
    assert.equal(quiet.json.reparkRequired, false)
    assert.equal(quiet.json.hasNewTrustedReply, false)
    assert.equal(quiet.json.commentBody, null)
    assert.equal(registerText(root), before)

    const invalid = comment(201, "Q1: Z\nQ2: B")
    writeIssue(issuePath, "A body", [questionsComment, invalid])
    const repark = resolveAnswers(root, issuePath)
    assert.equal(repark.status, 0, repark.stdout + repark.stderr)
    assert.deepEqual(repark.json.open, ["Q1"])
    assert.equal(repark.json.reparkRequired, true)
    assert.equal(repark.json.hasNewTrustedReply, true)
    const lines = repark.json.commentBody.split("\n")
    assert.equal(lines[0], `<!-- codeops:deliver-questions v1 body=${hashBody("A body")} -->`)
    assert.equal(lines[1], `Repark-for: ${invalid.url}`)
    assert.match(repark.json.commentBody, /Q1: Which base branch\?/)
    assert.doesNotMatch(repark.json.commentBody, /^Q2:/m)
    assert.equal(deliverRow(registerText(root), "Q2").status, "answered")
    assert.equal(deliverRow(registerText(root), "Q1").status, "open")
  })

  it("should finish with no comment when the last valid answer resolves all questions", () => {
    const { root, issuePath, questionsComment } = setup([question()])
    const reply = comment(101, "Q1: B")
    writeIssue(issuePath, "A body", [questionsComment, reply])
    const result = resolveAnswers(root, issuePath)
    assert.equal(result.status, 0, result.stdout)
    assert.deepEqual(result.json.open, [])
    assert.equal(result.json.reparkRequired, false)
    assert.equal(result.json.commentBody, null)
  })

  it("should prioritize recovery over body-change over the newest reply URL", () => {
    const missing = setup([question(), question({ question: "Which split?", options: ["Keep whole", "Split module"] })])
    writeIssue(missing.issuePath, "New body", [])
    const recovery = resolveAnswers(missing.root, missing.issuePath)
    assert.equal(recovery.status, 0, recovery.stdout + recovery.stderr)
    assert.equal(recovery.json.authoritativeMissing, true)
    assert.equal(recovery.json.reparkRequired, true)
    const recoveryLines = recovery.json.commentBody.split("\n")
    assert.equal(recoveryLines[0], `<!-- codeops:deliver-questions v1 body=${hashBody("New body")} -->`)
    assert.equal(recoveryLines[1], "Repark-for: recovery")
    assert.match(recovery.json.commentBody, /Q1: Which base branch\?/)
    assert.match(recovery.json.commentBody, /Q2: Which split\?/)

    const priority = setup([question(), question({ question: "Which split?", options: ["Keep whole", "Split module"] })])
    writeIssue(priority.issuePath, "New body", [priority.questionsComment])
    const same = writeJson(priority.root, "same-rederived.json", [
      { q: "Q1", ...question() },
      { q: "Q2", ...question({ question: "Which split?", options: ["Keep whole", "Split module"] }) },
    ])
    const bodyChange = resolveAnswers(priority.root, priority.issuePath, ["--rederived", same])
    assert.equal(bodyChange.status, 0, bodyChange.stdout + bodyChange.stderr)
    assert.equal(bodyChange.json.reparkRequired, true)
    assert.equal(bodyChange.json.commentBody.split("\n")[1], "Repark-for: body-change")

    const reply = setup([question(), question({ question: "Which split?", options: ["Keep whole", "Split module"] })])
    const older = comment(201, "Q2: Z")
    const newer = comment(202, "Q1: Y")
    writeIssue(reply.issuePath, "A body", [reply.questionsComment, older, newer])
    const result = resolveAnswers(reply.root, reply.issuePath)
    assert.equal(result.status, 0, result.stdout)
    assert.equal(result.json.reparkRequired, true)
    assert.equal(result.json.commentBody.split("\n")[1], `Repark-for: ${newer.url}`)
  })

  it("should refuse an over-long re-park without writes and accept a near-limit re-park via the adapter", () => {
    const probe = setup([question({ question: "q" })])
    const overhead = probe.parkedCommentBody.length - 1

    function nearLimitQuestion(target) {
      const length = target - overhead
      return "\"".repeat(200) + "q".repeat(length - 200)
    }

    const over = setup([question({ question: nearLimitQuestion(59980) })])
    writeIssue(over.issuePath, "A body", [over.questionsComment, comment(201, "Q1: Z")])
    const before = registerText(over.root)
    const refused = resolveAnswers(over.root, over.issuePath)
    assert.equal(refused.status, 1)
    assert.equal(refused.json.code, "comment-too-large")
    assert.equal(registerText(over.root), before)

    const near = setup([question({ question: nearLimitQuestion(59900) })])
    const reply = comment(201, "Q1: Z")
    writeIssue(near.issuePath, "A body", [near.questionsComment, reply])
    const rendered = resolveAnswers(near.root, near.issuePath)
    assert.equal(rendered.status, 0, rendered.stdout + rendered.stderr)
    assert.equal(rendered.json.reparkRequired, true)
    const commentBody = rendered.json.commentBody
    assert.ok(commentBody.length <= 60000)
    const payloadText = JSON.stringify({ body: commentBody })
    assert.ok(payloadText.length > 60000)
    const payload = join(near.root, "repark-payload.json")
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
    assert.ok(bin.ghLog().find((entry) => entry.key === "issue comment").bodyFile.startsWith(commentBody))
  })
})
