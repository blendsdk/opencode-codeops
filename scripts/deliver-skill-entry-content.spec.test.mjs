/**
 * Specification tests for the deliver skill entry, intake, workspace, and layout.
 *
 * Pins frontmatter/links, entry and authority, mode/question routing, intake
 * stops, workspace rules, planning inputs, layout resolution, and hygiene.
 *
 * @module deliver-skill-entry-content.spec.test
 */

import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, it } from "node:test"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const SKILL_PATH = join(ROOT, "skills/deliver/SKILL.md")
const flat = (value) => value.replace(/\s+/g, " ").trim()
const raw = () => readFileSync(SKILL_PATH, "utf8")
const skill = () => flat(raw())
const section4 = () => {
  const text = raw()
  const start = text.indexOf("## 4.")
  const end = text.indexOf("## 5.")
  assert.ok(start >= 0 && end > start, "section 4 exists")
  return flat(text.slice(start, end))
}

describe("ST-40 deliver skill frontmatter and links", () => {
  it("should define the folded description with both triggers and a link contract", () => {
    assert.equal(existsSync(SKILL_PATH), true)
    const text = raw()
    const front = text.slice(0, text.indexOf("\n---", 4))
    assert.match(front, /^---\nname: deliver\n/)
    assert.match(front, /description: >-\n[\s\S]*Use when/)
    assert.match(front, /using CodeOps deliver issue #N/)
    assert.match(front, /deliver issue #N/)
    const description = front.replace(/^---\nname: deliver\ndescription: >-\n/, "").replace(/\s+/g, " ").trim()
    assert.ok(description.length <= 500, `description length ${description.length}`)
    for (const link of [
      "../../_shared/layout-convention.md",
      "../../_shared/auto-design.md",
      "../../_shared/issue-capture.md",
      "../../_shared/ci-watch.md",
      "../../_shared/workspace-hygiene.md",
    ]) {
      assert.ok(text.includes(link), link)
      const target = resolve(dirname(SKILL_PATH), link)
      assert.equal(existsSync(target), true, `missing link target ${link}`)
    }
  })
})

describe("ST-41 deliver skill entry, mode, and intake", () => {
  it("should define both entry points, authority, and the auto-design root context", () => {
    const text = skill()
    assert.match(text, /\/deliver/)
    assert.match(text, /opencode run --auto --archived "using CodeOps deliver issue #N/)
    assert.match(text, /one issue per run/i)
    assert.match(text, /everything after it is the follow-up text and the only source of authority beyond delivery/i)
    assert.match(text, /deliver invocation itself is the root workflow activation/i)
    assert.match(text, /root invocation ID/i)
    assert.match(text, /parent workflow: deliver/i)
    assert.match(text, /downward-only root context/i)
    assert.match(text, /passes `--auto-design`/i)
    assert.match(text, /does not widen authority/i)
  })

  it("should route question-tool results and shared pending records", () => {
    const text = skill()
    assert.match(text, /question tool at every deliver-owned decision\/failure\/routine\/batch pause/i)
    assert.match(text, /codeops_deliver\.py classify-question --result-file/i)
    assert.match(text, /no client detection and no carried client-mode field/i)
    assert.match(text, /non-interactive.*decision.*park/i)
    assert.match(text, /routine end-of-plan asks are skipped and listed/i)
    assert.match(text, /interactive-cancel.*re-ask inline/i)
    assert.match(text, /user-cancelled/i)
    assert.match(text, /permission-rejected/i)
    assert.match(text, /kind: "decision"\|"failure"\|"routine"/i)
    assert.match(text, /make-plan\/roadmap/)
    assert.match(text, /exec-plan\/techdocs/)
    assert.match(text, /exec-plan\/analyze-project/)
    assert.match(text, /canonical question text plus ordered options/i)
    assert.match(text, /deliver: Qn\/AR-<n>/i)
    assert.match(text, /never pass the extra metadata to the helper/i)
  })

  it("should stop intake with mapped reasons and no writes or comments", () => {
    const text = skill()
    assert.match(text, /repo\.enabled/)
    assert.match(text, /detect --strict/)
    assert.match(text, /issue get N --full/)
    for (const reason of [
      "repo-disabled", "provider-unavailable", "unsupported-host", "cli-unavailable",
      "credentials-unavailable", "account-unavailable", "base-unavailable", "issue-missing",
      "issue-closed", "issue-pull-request", "issue-security-marked", "issue-assigned-other",
      "blocked-by-open", "relation-unreadable", "comments-truncated",
    ]) {
      assert.ok(text.includes(reason), reason)
    }
    assert.match(text, /never repeat a security-marked body/i)
    assert.match(text, /in-memory envelope first \(no body file written yet\)/i)
    assert.match(text, /mode-`0600` temp file under validated `\$CODEOPS_TMPDIR`/i)
    assert.match(text, /verify `result\.issue\.number == N`/i)
    assert.match(text, /no tracker comment and change no branch\/file/i)
  })
})

describe("ST-42 deliver skill workspace, planning, and layout", () => {
  it("should define persisted base, target refs, fetches, checks, dirtiness, author, and restore", () => {
    const text = skill()
    assert.match(text, /persisted `Base:`/i)
    assert.match(text, /read-only `git show-ref --verify/i)
    assert.match(text, /branch get codeops\/issue-N --repository push/)
    assert.match(text, /git fetch --no-tags <pushRemote> codeops\/issue-N:refs\/codeops\/deliver\/<issue-N>/)
    assert.match(text, /commit count|author check/i)
    assert.match(text, /baseMoved|base has moved/i)
    assert.match(text, /never rebase or merge automatically/i)
    assert.match(text, /dirty-tree-other/)
    assert.match(text, /dirty-tree/)
    assert.match(text, /foreign-author/)
    assert.match(text, /no-deliver-plan/)
    assert.match(text, /multiple-plans/)
    const workspace = section4()
    assert.match(workspace, /restore --root \. --branch <originalBranch>/i)
    assert.match(workspace, /never restore on a dirty tree or when `originalBranch` is null/i)
  })

  it("should define planning inputs, trusted baseline, layout resolution, and hygiene", () => {
    const text = skill()
    assert.match(text, /make-plan --issues gh:N --auto-design --plan-dir/i)
    assert.match(text, /issue-N/)
    assert.match(text, /--rd <path>/)
    assert.match(text, /--scope-baseline/)
    assert.match(text, /OWNER, MEMBER, or COLLABORATOR/i)
    assert.match(text, /never the verbatim body/i)
    assert.match(text, /unlinked RDs never trigger a question/i)
    assert.match(text, /no RD is created|never creates an RD/i)
    assert.match(text, /feature-required/)
    assert.match(text, /layout-convention\.md/)
    assert.match(text, /\$CODEOPS_TMPDIR/)
    assert.match(text, /no OS-temp fallback/i)
    assert.match(text, /delete.*owned artifacts|delete owned artifacts/i)
    assert.match(text, /never delete user files, versioned artifacts, worktrees, or other-session files/i)
    assert.match(text, /_shared\/workspace-hygiene\.md/)
  })
})
