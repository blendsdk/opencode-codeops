/**
 * Specification tests for deliver documentation and release notes.
 *
 * Pins README skill/command rows, headless setup, deny rules, timeout,
 * batching, outcomes, parking, routine asks, duration/CI guidance, the
 * recorded sandbox checklist, and CHANGELOG entries.
 *
 * @module deliver-docs-content.spec.test
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, it } from "node:test"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const flat = (value) => value.replace(/\s+/g, " ").trim()
const read = (path) => flat(readFileSync(join(ROOT, path), "utf8"))
const readme = () => read("README.md")
const changelog = () => read("CHANGELOG.md")

describe("ST-53 README entry points and headless setup", () => {
  it("should list the deliver skill and /deliver command", () => {
    const text = readme()
    assert.match(text, /\| `deliver` \|/)
    assert.ok(text.includes("/deliver <#N\\|N> [follow-up]"))
  })

  it("should document both entry points, deny rules, timeout, batching, outcomes, and parking", () => {
    const text = readme()
    assert.match(text, /Deliver one issue from the command line/i)
    assert.match(text, /`\/deliver #12`/)
    assert.match(text, /opencode run --auto --archived "using CodeOps deliver issue #N"/)
    assert.match(text, /one issue per run/i)
    assert.match(text, /`--auto` approves everything not explicitly denied/i)
    assert.match(text, /deny rules for pushing to the default branch, publishing, and closing issues/i)
    assert.match(text, /`timeout` wrapper/i)
    assert.match(text, /batch loop/i)
    assert.match(text, /CODEOPS-DELIVER #N: <done\|parked\|stopped> — <reason>/)
    assert.match(text, /questions parked on the issue/)
    assert.match(text, /delivery verified and pushed/)
    assert.match(text, /missing outcome line means the run was interrupted/i)
    assert.match(text, /rerunning is safe/i)
    assert.match(text, /Qn: <letter>/)
    assert.match(text, /Qn: other: <text>/)
    assert.match(text, /OpenCode 2\.5\.1/)
    assert.match(text, /coverage hunt and preflight fan-out stay on/i)
    assert.match(text, /30-minute CI watch bound/i)
    assert.match(text, /_shared\/issue-capture\.md/)
    assert.match(text, /_shared\/ci-watch\.md/)
    assert.match(text, /routine asks/i)
    assert.match(text, /skipped and listed/i)
    assert.match(text, /asks them inline/i)
  })

  it("should include the recorded sandbox checklist with observable outputs and evidence", () => {
    const text = readme()
    assert.match(text, /Recorded sandbox checklist/i)
    for (const label of [
      "TUI `/deliver #N`",
      "headless `opencode run --auto --archived",
      "trusted reply rerun",
      "completed delivery",
      "intake rejection",
      "trusted explicit-scope issue",
      "security-question stop",
      "reserved preflight finding",
      "follow-up `then open a PR to develop`",
      "command-line candidate batch",
      "flat and nested layout",
    ]) {
      assert.ok(text.toLowerCase().includes(label.toLowerCase()), label)
    }
    assert.match(text, /Fixture:/)
    assert.match(text, /Command:/)
    assert.match(text, /Observable outputs:/)
    assert.match(text, /Pass criteria:/)
    assert.equal((text.match(/Fixture:/g) || []).length >= 11, true)
    assert.equal((text.match(/Command:/g) || []).length >= 11, true)
    assert.equal((text.match(/Observable outputs:/g) || []).length >= 11, true)
    assert.equal((text.match(/Pass criteria:/g) || []).length >= 11, true)
    assert.match(text, /plan's `05-findings\.md`/)
    assert.match(text, /deploy instruction never runs/i)
    assert.match(text, /failure before any question stops headless/i)
    assert.match(text, /creation\/discovery\/parking/i)
    assert.match(text, /each intake rejection set/i)
    assert.match(text, /<!-- codeops:deliver-questions v1 body=/)
    assert.match(text, /<!-- codeops:deliver-status v1 -->/)
    assert.match(text, /feature-required/)
  })
})

describe("ST-54 CHANGELOG deliver release notes", () => {
  it("should record the skill, command, adapter changes, dedupe, helpers, digest, and docs", () => {
    const text = changelog()
    assert.match(text, /^# Changelog/)
    assert.match(text, /## Unreleased/)
    assert.match(text, /deliver skill/i)
    assert.match(text, /`\/deliver` command/)
    assert.match(text, /`pr create`/)
    assert.match(text, /adapter (?:read|reads|extensions)|detect.*branch get/i)
    assert.match(text, /own-account comment dedupe/i)
    assert.match(text, /`codeops_deliver\.py`/)
    assert.match(text, /`codeops_deliver_workspace\.py`/)
    assert.match(text, /plan digest|preflight digest/i)
    assert.match(text, /README|documentation/i)
  })
})
