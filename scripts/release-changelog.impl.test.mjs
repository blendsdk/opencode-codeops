/**
 * Check migration guidance against the changelog after release-section generation.
 * The release tool replaces Unreleased notes, so compatibility warnings must survive
 * independently of generated commit summaries.
 */
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { describe, it } from "node:test"

import { buildChangelogEntry, mergeChangelog } from "./release.mjs"

describe("released scratch compatibility notes", () => {
  it("should preserve the storage, cleanup and matching-version warnings after versioning", () => {
    const current = readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8")
    const generated = buildChangelogEntry("5.0.0", "2026-12-08", [
      { subject: "feat(effort)!: enable automatic effort in supporting skills by default" },
      { subject: "fix(runtime)!: bind scratch to its owning Git worktree" },
    ])
    const released = mergeChangelog(current, generated).replace(/\s+/g, " ")

    assert.match(released, /codeops\/tmp\/<runtime-id>/)
    assert.match(released, /--root/)
    assert.match(released, /--dir/)
    assert.match(released, /matching plugin and skills/i)
    assert.match(released, /no OS-temp fallback/i)
    assert.match(released, /owner-reviewed manual cleanup/i)
    assert.match(released, /--no-auto-effort/)
    assert.match(released, /completion clear can remove a newer concurrent request/i)
  })
})
