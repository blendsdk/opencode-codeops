/**
 * Editorial hardening for automatic-effort instructions.
 * These checks inspect owning blocks and command examples, not executable flag behavior.
 */
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, it } from "node:test"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
/** Skills sharing the same non-execution, non-thorough default and lifecycle. */
const HIGH_SKILLS = ["make-requirements", "make-plan", "grill-me", "retro-requirements", "upgrade-plan"]

/** Read shipped text without interpreting its instructions as executable code. */
function read(path) {
  return readFileSync(join(ROOT, path), "utf8")
}

/**
 * Extract only the effort policy paragraphs, excluding a skill's introductory body.
 * Other option blocks must not accidentally provide missing lifecycle guarantees.
 */
function policy(skill) {
  const content = read(`skills/${skill}/SKILL.md`)
  assert.equal((content.match(/^## Auto-effort option$/gm) ?? []).length, 1)
  const start = content.indexOf("Automatic effort is on by default")
  const end = content.indexOf("§Auto-effort option.", start)
  assert.ok(start !== -1 && end > start)
  return content.slice(start, end).replace(/\s+/g, " ")
}

describe("automatic effort editorial hardening", () => {
  it("keeps identical high-policy blocks aligned without a second policy source", () => {
    const expected = policy(HIGH_SKILLS[0])
    for (const skill of HIGH_SKILLS.slice(1)) assert.equal(policy(skill), expected, skill)
  })

  it("keeps special execution and thorough policies explicit without losing activation tracking", () => {
    for (const skill of [...HIGH_SKILLS, "preflight", "exec-plan"]) {
      const content = policy(skill)
      assert.match(content, /Track successful activation in a local invocation record/)
      assert.match(content, /only if this run successfully set state/)
      assert.match(content, /neither set nor clear shared state at entry or exit/)
      assert.match(content, /without that evidence, application is unknown/)
    }
    assert.match(policy("preflight"), /`xhigh` with `--thorough`/)
    assert.match(policy("exec-plan"), /do not clear it at phase boundaries/)
  })

  it("keeps every literal set and clear example independently rooted and bound", () => {
    for (const path of ["_shared/reasoning-effort.md", "skills/exec-plan/execution-protocol.md"]) {
      const content = read(path)
      const commands = content.match(/python3 "\$\{CODEOPS_PLUGIN_ROOT\}\/scripts\/codeops_effort\.py" (?:set|clear)[^`\n]*/g) ?? []
      assert.ok(commands.length >= 2, `${path}: both lifecycle commands must be shown`)
      for (const command of commands) {
        assert.match(command, /--root "\$REPO_ROOT"/)
        assert.match(command, /--dir "\$CODEOPS_TMPDIR"/)
      }
      assert.match(content, /child-only Git environment filter/)
    }
  })

  it("pins required helper arguments in each skill even when shared package resources are older", () => {
    for (const skill of [...HIGH_SKILLS, "preflight", "exec-plan"]) {
      const content = policy(skill)
      assert.match(content, /Every set, status and clear helper call requires both `--root "\$REPO_ROOT"` and `--dir "\$CODEOPS_TMPDIR"`/)
      assert.match(content, /Do not adapt the command to an older helper/)
    }
  })

  it("keeps opt-out contribution suppression and routing preservation together in each packet owner", () => {
    for (const path of ["_shared/quality-profile.md", "_shared/coverage-hunt.md",
      "skills/exec-plan/execution-protocol.md"]) {
      const content = read(path).replace(/\s+/g, " ")
      assert.match(content, /--no-auto-effort[\s\S]{0,250}(?:omit|suppress)[\s\S]{0,180}effort=/i, path)
      assert.match(content, /Preserve independently explicit markers and routing/, path)
    }
  })

  it("keeps unsupported skills free of the supporting-skills activation block", () => {
    for (const skill of ["techdocs", "git-commit", "issues", "setup-codeops", "setup-routing"]) {
      assert.doesNotMatch(read(`skills/${skill}/SKILL.md`), /^## Auto-effort option$/m, skill)
    }
  })
})
