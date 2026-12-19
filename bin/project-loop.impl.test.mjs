/**
 * Implementation tests for the registered-project update loop helpers.
 *
 * Version ordering decides whether a project is updated, left alone, or never
 * downgraded, so it must compare numerically and place a pre-release before
 * its release. A failed install shows only the end of its output.
 *
 * @module project-loop.impl.test
 */

import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { askOrDecline, compareVersions, failureTail, isYes } from "./lib/project-loop.mjs"

describe("version ordering", () => {
  it("compares numerically, not as text", () => {
    assert.ok(compareVersions("5.10.0", "5.9.0") > 0)
    assert.ok(compareVersions("5.9.9", "5.10.0") < 0)
    assert.ok(compareVersions("10.0.0", "9.99.99") > 0)
    assert.equal(compareVersions("5.1.0", "5.1.0"), 0)
  })

  it("orders a pre-release before its release and pre-releases by identifier", () => {
    assert.ok(compareVersions("5.1.0-next.1", "5.1.0") < 0)
    assert.ok(compareVersions("5.1.0", "5.1.0-next.1") > 0)
    assert.ok(compareVersions("5.1.0-next.1", "5.1.0-next.2") < 0)
    assert.ok(compareVersions("5.1.0-next.1", "5.0.9") > 0)
  })
})

describe("failure output", () => {
  it("keeps only the last twenty non-empty lines", () => {
    const output = Array.from({ length: 30 }, (_, index) => `line ${index + 1}`).join("\n")
    const tail = failureTail(`${output}\n\n`)
    assert.equal(tail.length, 20)
    assert.equal(tail[0], "line 11")
    assert.equal(tail.at(-1), "line 30")
  })
})

describe("confirmation answers", () => {
  it("accepts an empty answer and yes in any case, nothing else", () => {
    for (const answer of ["", " ", "y", "Y", "yes", "YES"]) assert.equal(isYes(answer), true, answer)
    for (const answer of ["n", "no", "nope", "ja"]) assert.equal(isYes(answer), false, answer)
  })
})

describe("aborted prompts", () => {
  it("treats Ctrl-C or Ctrl-D as no and rethrows other errors", async () => {
    const abort = Object.assign(new Error("aborted"), { name: "AbortError", code: "ABORT_ERR" })
    assert.equal(await askOrDecline(async () => { throw abort }, "q"), "n")
    assert.equal(await askOrDecline(async () => "y", "q"), "y")
    await assert.rejects(askOrDecline(async () => { throw new Error("other") }, "q"), /other/)
  })
})
