/**
 * Specification tests for `codeops_deliver.py check-questions`.
 *
 * Covers the closed question schema and deterministic security classification
 * across visibility values, schema refusals, and read-only behavior.
 *
 * This is the specification oracle: a failing case means the helper is
 * wrong, never the test.
 *
 * @module codeops_deliver_questions.spec.test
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
const dirs = []

after(() => {
  while (dirs.length > 0) rmSync(dirs.pop(), { recursive: true, force: true })
})

function tempDir() {
  const dir = mkdtempSync(join(TMP_BASE, "codeops-deliver-questions-"))
  dirs.push(dir)
  return dir
}

function writeQuestions(dir, questions, name = "questions.json") {
  const path = join(dir, name)
  writeFileSync(path, typeof questions === "string" ? questions : JSON.stringify(questions), "utf8")
  return path
}

function runCheck(dir, questions, visibility) {
  const file = writeQuestions(dir, questions)
  const result = spawnSync("python3", [HELPER, "check-questions", "--visibility", visibility, "--questions", file], {
    encoding: "utf8",
  })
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

const ORIGINS = [
  "scope", "planning", "file-split", "complexity",
  "preflight-finding", "execution", "security-finding", "follow-up",
]

describe("ST-21 check-questions security classification", () => {
  it("should return security false for ordinary questions on every visibility", () => {
    for (const visibility of ["private", "public", "internal", "unknown"]) {
      const result = runCheck(tempDir(), [question()], visibility)
      assert.equal(result.status, 0, result.stdout)
      assert.deepEqual(result.json, { ok: true, security: false })
    }
  })

  it("should fail closed for every security marker on non-private visibility and allow private", () => {
    const securityCases = [
      question({ security: true }),
      question({ origin: "security-finding" }),
      question({ uncertain: true }),
      question({ category: "Security & compliance" }),
      question({ category: "security & compliance" }),
    ]
    for (const record of securityCases) {
      for (const visibility of ["public", "internal", "unknown"]) {
        const result = runCheck(tempDir(), [record], visibility)
        assert.equal(result.status, 1)
        assert.equal(result.json.ok, false)
        assert.equal(result.json.code, "security-question")
      }
      const privateResult = runCheck(tempDir(), [record], "private")
      assert.equal(privateResult.status, 0, privateResult.stdout)
      assert.deepEqual(privateResult.json, { ok: true, security: true })
    }
  })

  it("should accept every closed origin value", () => {
    for (const origin of ORIGINS) {
      const result = runCheck(tempDir(), [question({ origin })], "private")
      assert.equal(result.status, 0, `${origin}: ${result.stdout}`)
      assert.equal(result.json.ok, true)
      if (origin === "security-finding") assert.equal(result.json.security, true)
    }
  })
})

describe("ST-21 closed schema refusals and read-only behavior", () => {
  it("should reject missing, unknown, and mistyped fields across visibility values", () => {
    const invalidRecords = [
      (() => { const value = question(); delete value.security; return value })(),
      (() => { const value = question(); delete value.origin; return value })(),
      (() => { const value = question(); delete value.question; return value })(),
      (() => { const value = question(); delete value.options; return value })(),
      { ...question(), extra: true },
      { ...question(), q: "Q1" },
      question({ category: "" }),
      question({ question: "   " }),
      question({ options: "develop" }),
      question({ options: ["only"] }),
      question({ options: Array.from({ length: 27 }, (_, i) => `o${i}`) }),
      question({ options: ["valid", ""] }),
      question({ security: "yes" }),
      question({ origin: "unknown-origin" }),
      question({ uncertain: "yes" }),
      "not json",
      { not: "an array" },
    ]
    for (const visibility of ["private", "public", "unknown"]) {
      for (const record of invalidRecords) {
        const result = runCheck(tempDir(), record, visibility)
        assert.equal(result.status, 1, JSON.stringify(record))
        assert.equal(result.json.ok, false)
        assert.equal(result.json.code, "invalid-input", JSON.stringify(record))
      }
    }
  })

  it("should not write any file while checking questions", () => {
    const dir = tempDir()
    const file = writeQuestions(dir, [question()])
    const before = readFileSync(file, "utf8")
    const result = spawnSync("python3", [HELPER, "check-questions", "--visibility", "private", "--questions", file], {
      encoding: "utf8",
    })
    assert.equal(result.status, 0, result.stdout)
    assert.equal(readFileSync(file, "utf8"), before)
  })
})
