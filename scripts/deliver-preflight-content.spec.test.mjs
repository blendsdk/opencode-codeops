/**
 * Specification tests for preflight deliver wiring.
 *
 * Pins canonical report status/digest fields, execution-owned staleness
 * exemptions, --continue states, deliver fix/minor-note authority, blocked
 * recovery, and pause routing.
 *
 * @module deliver-preflight-content.spec.test
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, it } from "node:test"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const flat = (value) => value.replace(/\s+/g, " ").trim()
const read = (path) => flat(readFileSync(join(ROOT, path), "utf8"))
const skill = () => read("skills/preflight/SKILL.md")
const format = () => read("skills/preflight/report-format.md")

describe("ST-50 preflight report digest and staleness contract", () => {
  it("should define canonical status headers and the plan digest field", () => {
    const text = format()
    assert.match(text, /`> \*\*Status\*\*: ✅ PREFLIGHT PASSED — …`/)
    assert.match(text, /`> \*\*Status\*\*: ✅ PREFLIGHT PASSED WITH NOTES — …`/)
    assert.match(text, /`> \*\*Status\*\*: ❌ PREFLIGHT BLOCKED — …`/)
    assert.match(text, /`> \*\*Status\*\*: REVIEW IN PROGRESS — …`/)
    assert.match(text, /`> \*\*Plan digest\*\*: <64 hex>`/)
    assert.match(text, /codeops_deliver\.py" plan-digest --root \. --plan-dir <plan>/)
    assert.match(text, /Preflight writes the digest when it saves the report/i)
    assert.match(text, /reports without it are treated as stale/i)
  })

  it("should exempt execution-owned changes and keep design changes stale", () => {
    const text = format()
    assert.match(text, /task marks\/suffixes\/progress\/last updated/i)
    assert.match(text, /phase baseline tree\/expected-modification-set\/scope-mode metadata/i)
    assert.match(text, /execution-appended `Fix CI:` tasks/i)
    assert.match(text, /ledger sections `05-findings\.md`/i)
    assert.match(text, /runtime AR rows do not stale a passing report/i)
    assert.match(text, /substantive design changes do/i)
    assert.match(text, /compare-and-targeted-recheck rule/i)
  })
})

describe("ST-50 preflight --continue states and precedence", () => {
  it("should map all report/notes states and prefer a completed report", () => {
    const text = format()
    assert.match(text, /no report → fresh/i)
    assert.match(text, /`_preflight-notes\.md` or `REVIEW IN PROGRESS` → `--continue`/i)
    assert.match(text, /completed blocked → stop \(or interactive resolution\)/i)
    assert.match(text, /passing report stale by digest → targeted re-scan/i)
    assert.match(text, /passing current → consume/i)
    assert.match(text, /completed report status\/digest takes precedence over leftover `_preflight-notes\.md`/i)
  })
})

describe("ST-50 deliver fix authority, minor notes, recovery, and pause routing", () => {
  it("should record deliver auto-design authority and narrow minor-note provenance", () => {
    const s = skill()
    const f = format()
    assert.match(s, /invoking deliver \+ `--auto-design` authorizes fixing eligible in-scope plan-document findings/i)
    assert.match(s, /reserved rulings and iteration-bound handling follow the preflight skill/i)
    assert.match(s, /under deliver \+ auto-design, eligible minor \(🟡\) notes are recorded as accepted notes with delegated provenance \(deliver root ID\/eligibility\) without a user ruling/i)
    assert.match(s, /reserved, security, and scope decisions still stop\/park/i)
    assert.match(s, /narrow deliver-specific clause/i)
    assert.match(s, /minor plan-document note, not risk acceptance/i)
    assert.match(f, /narrow deliver-specific clause/i)
    assert.match(f, /`PASSED WITH NOTES` has an authorized provenance path/i)
    assert.match(s, /never auto-waive risk/i)
    assert.match(f, /delegated resolution does not authorize applying the fix or waiving a finding/i)
  })

  it("should define blocked-report recovery and shared pause routing", () => {
    const s = skill()
    const f = format()
    assert.match(s, /interactive `\/deliver` rerun of a completed blocked report routes to preflight resolution\/re-scan through the question tool/i)
    assert.match(s, /present the finding, collect the reserved ruling, apply an authorized fix, verify, write a new report/i)
    assert.match(s, /non-interactive result stops/i)
    assert.match(f, /blocked-report recovery/i)
    assert.match(s, /all pauses use the question tool and return the shared pending-question record/i)
    assert.match(s, /non-interactive decision → park/i)
    assert.match(s, /non-interactive routine → skip\/list \(no park\)/i)
    assert.match(s, /non-interactive failure → stop/i)
    assert.match(s, /interactive cancellation → re-ask\/stop locally/i)
  })
})
