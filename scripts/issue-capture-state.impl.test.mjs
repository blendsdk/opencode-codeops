/**
 * Implementation tests for the capture protocol's close ledger and tracking lifecycle.
 *
 * The content specification pins the required phrases. These cases add a
 * structural check of the state machine itself: the transition pairs, the
 * terminal states, the marker order in a fallback body update, the declined-link
 * rollback, and the consent split around pre-selected closes. They read the
 * shared protocol as data, so a dropped transition or a reordered marker fails
 * here even if the surrounding prose still reads well. They also pin the batch consent
 * structure: pre-selected closes stay out of `approve all`, members close before
 * the parent, and a link is never auto-created.
 *
 * @module issue-capture-state.impl.test
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { describe, it } from "node:test"

const PROTOCOL = new URL("../_shared/issue-capture.md", import.meta.url)
const text = readFileSync(PROTOCOL, "utf8")

/** Collapse markdown whitespace so line wrapping never changes a phrase. */
function flat(value) {
  return value.replace(/\s+/g, " ").trim()
}

/** Return one top-level section, ignoring headings inside fenced blocks. */
function section(heading) {
  const lines = text.split("\n")
  let start = -1
  let inFence = false
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (line.startsWith("```")) {
      inFence = !inFence
      continue
    }
    if (!inFence && line.startsWith("## ")) {
      if (start >= 0) return lines.slice(start + 1, index).join("\n")
      if (line === heading) start = index
    }
  }
  return start >= 0 ? lines.slice(start + 1).join("\n") : ""
}

describe("close ledger transitions", () => {
  it("defines every transition as a from-to pair with a trigger", () => {
    const ledger = flat(section("## Issue closes"))
    const expected = [
      ["awaiting merge", "closed #n"],
      ["awaiting merge", "declined"],
      ["awaiting merge", "stale"],
      ["awaiting merge", "blocked (<reason>)"],
      ["blocked", "awaiting merge"],
      ["stale", "awaiting merge"],
    ]
    for (const [from, to] of expected) {
      assert.match(
        ledger,
        new RegExp(`${from} becomes ${to.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`),
        `the ledger must define ${from} -> ${to}`,
      )
    }
  })

  it("makes declined and closed terminal and keeps stale evidence-gated", () => {
    const ledger = flat(section("## Issue closes"))
    assert.match(ledger, /declined and closed #n are terminal and are not re-proposed/)
    assert.match(ledger, /stale becomes awaiting merge only on new non-null PR or commit evidence/)
    assert.match(ledger, /otherwise it stays stale/)
  })

  it("writes the ledger before the plan-end batch and names the commit mode", () => {
    const ledger = flat(section("## Issue closes"))
    assert.match(ledger, /The table is written before the plan-end batch/)
    assert.match(ledger, /`--auto-commit`/)
    assert.match(ledger, /`--no-commit`/)
  })
})

describe("tracking marker preservation", () => {
  it("keeps the marker first and the fingerprint last in a fallback body update", () => {
    const tracking = flat(section("## Tracking issue"))
    const markerIndex = tracking.indexOf("marker as the first line")
    const fingerprintIndex = tracking.indexOf("fingerprint as the last line")
    assert.ok(markerIndex >= 0, "the fallback must re-emit the marker")
    assert.ok(fingerprintIndex > markerIndex, "the fingerprint must come after the marker")
  })

  it("keeps the normal body free of a task list and writes one only after a rollback", () => {
    const tracking = flat(section("## Tracking issue"))
    assert.match(tracking, /the normal tracking body never carries the task list/)
    assert.match(tracking, /the task list is written only after a failed or declined link/)
  })

  it("unlinks this run's links and reports residual links on a decline", () => {
    const tracking = flat(section("## Tracking issue"))
    assert.match(tracking, /unlink the links created in this run/)
    assert.match(tracking, /write the member task list/)
    assert.match(tracking, /report residual links/)
  })
})

describe("batch consent structure", () => {
  it("marks pre-selected closes and excludes them from approve all", () => {
    const batch = flat(section("## Batch"))
    assert.match(batch, /Pre-selected/)
    assert.match(batch, /`approve all` never performs a pre-selected close/)
    assert.match(batch, /every pre-selected close needs its own number confirmation/)
  })

  it("orders members before the parent and stops the parent on a member failure", () => {
    const batch = flat(section("## Batch"))
    assert.match(batch, /Members close before the parent/)
    assert.match(batch, /A member failure stops the parent line/)
    assert.match(batch, /the batch names the blocking member/)
  })

  it("keeps link off the auto-create path while allowing it under approve all", () => {
    const batch = flat(section("## Batch"))
    const auto = flat(section("## Auto-create"))
    assert.match(batch, /`approve all` performs the normal action lines, including `link`/)
    assert.match(auto, /`link` is a normal action-labelled line and is never auto-created/)
  })
})
