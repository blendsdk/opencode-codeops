/**
 * Specification tests for `codeops_deliver.py classify-question`.
 *
 * Covers OpenCode 2.5.1 question result forms, answered results, permission
 * rejections, non-interactive cancellations, interactive dismissal, extra
 * reference lines, and unknown input.
 *
 * This is the specification oracle: a failing case means the helper is
 * wrong, never the test.
 *
 * @module codeops_deliver_classify.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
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

function classify(value) {
  const dir = mkdtempSync(join(TMP_BASE, "codeops-deliver-classify-"))
  dirs.push(dir)
  const path = join(dir, "result.txt")
  writeFileSync(path, typeof value === "string" ? value : JSON.stringify(value), "utf8")
  const result = spawnSync("python3", [HELPER, "classify-question", "--result-file", path], {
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

const NON_INTERACTIVE =
  "This non-interactive run cannot ask the user questions, so the question was cancelled. Continue without an answer; make reasonable assumptions and state them."
const NOT_SHOWN =
  "The question couldn't be shown to the user in this client. Continue without an answer: make reasonable assumptions and state them, or ask the user in your reply if you can't proceed."
const PERMISSION =
  "This non-interactive run cannot ask the user for permission, so the request was rejected. Continue without this action."

describe("ST-25 classify-question result forms", () => {
  it("should classify answered forms and text prefixes", () => {
    for (const value of [
      { answers: [["A"]] },
      { answers: [["develop"]] },
      { status: "answered", answer: { q1: "A" } },
      { status: "answered", answer: "A" },
      "User has answered your questions: Q1: A",
      { result: "User has answered your questions:\nQ1: A\nExtra reference line" },
    ]) {
      const result = classify(value)
      assert.equal(result.status, 0, `${JSON.stringify(value)}: ${result.stdout}`)
      assert.deepEqual(result.json, { ok: true, classification: "answered" })
    }
  })

  it("should classify permission rejection forms", () => {
    for (const value of [
      "Permission denied: question",
      PERMISSION,
      { status: "cancelled", message: PERMISSION },
      { status: "rejected" },
      { permission: { status: "rejected" } },
      { result: `Permission denied: question\nExtra reference line` },
    ]) {
      const result = classify(value)
      assert.equal(result.status, 0, `${JSON.stringify(value)}: ${result.stdout}`)
      assert.deepEqual(result.json, { ok: true, classification: "permission-rejected" })
    }
  })

  it("should classify non-interactive cancellation families", () => {
    for (const value of [
      NON_INTERACTIVE,
      NON_INTERACTIVE.toLowerCase(),
      NOT_SHOWN,
      { status: "cancelled", message: NOT_SHOWN },
      { result: `prefix\n${NON_INTERACTIVE}\nExtra reference line` },
    ]) {
      const result = classify(value)
      assert.equal(result.status, 0, `${JSON.stringify(value)}: ${result.stdout}`)
      assert.deepEqual(result.json, { ok: true, classification: "non-interactive" })
    }
  })

  it("should classify dismissal, bare cancellation, and other cancellations as interactive", () => {
    for (const value of [
      "The user dismissed this question",
      { status: "cancelled" },
      { status: "cancelled", message: "The user dismissed this question" },
      { result: "The user dismissed this question" },
      { status: "cancelled", message: "closed by client" },
    ]) {
      const result = classify(value)
      assert.equal(result.status, 0, `${JSON.stringify(value)}: ${result.stdout}`)
      assert.deepEqual(result.json, { ok: true, classification: "interactive-cancel" })
    }
  })

  it("should reject unrecognized input as invalid-input", () => {
    for (const value of ["", "something unrelated", {}, { status: "other" }, { foo: 1 }]) {
      const result = classify(value)
      assert.equal(result.status, 1, JSON.stringify(value))
      assert.equal(result.json.ok, false)
      assert.equal(result.json.code, "invalid-input")
    }
  })
})
