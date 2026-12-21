/**
 * Specification tests for CodeOps workspace hygiene.
 *
 * These tests pin the cleanup contract: the canonical hygiene protocol exists
 * with its schema stamp, the always-injected standards carry the rule, every
 * skill points at the protocol, every agent template carries the rule, and the
 * packaged catalog agent bodies stay in sync with their templates.
 *
 * This is the specification oracle for the hygiene directive: a failure here
 * means the repository content is wrong, never the test.
 *
 * @module hygiene-content.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

/** Checkout containing the active policy sources and managed agent copies. */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")

/** Canonical hygiene protocol document. */
const HYGIENE_DOC = "_shared/workspace-hygiene.md"

/** Catalog role -> agent-template name, mirroring `scripts/install_agents.py`. */
const CATALOG_ROLES = {
  explorer: "codebase-scout",
  "design-challenger": "design-challenger",
  "performance-auditor": "perf-auditor",
  "correctness-reviewer": "phase-reviewer",
  "executor": "plan-task-executor",
  "demanding-executor": "plan-task-executor-opus",
  "preflight-auditor": "preflight-auditor",
  "security-auditor": "security-auditor",
  "spec-test-author": "spec-test-author",
  "financial-integrity-auditor": "financial-integrity-auditor",
  "concurrency-auditor": "concurrency-auditor",
  "semantics-reviewer": "semantics-reviewer",
}

/** Existing skill hygiene footers covered by the repository-scratch policy. */
const HYGIENE_SKILLS = [
  "analyze-agents", "analyze-project", "assess-file-size", "clean-comments", "deliver", "exec-plan",
  "git-commit", "grill-me", "issues", "make-plan", "make-requirements", "organize-tests",
  "outcome-review", "preflight", "retro-requirements", "roadmap", "setup-codeops",
  "setup-repo", "setup-routing", "techdocs", "upgrade-plan",
]

/** Active fallback and helper examples, not historical plans or registers. */
const HELPER_DOCS = [
  "_shared/issue-capture.md", "skills/exec-plan/execution-protocol.md", "skills/git-commit/SKILL.md",
]

/**
 * Read a repository file as UTF-8 text.
 *
 * @param {string} relativePath - Path relative to the repository root.
 * @returns {string} The file contents.
 */
function read(relativePath) {
  return readFileSync(join(ROOT, relativePath), "utf8")
}

/**
 * Extract an agent file's contract body, without its frontmatter or provenance
 * comment, so a catalog agent and its template can be compared.
 *
 * @param {string} content - Raw agent or template Markdown.
 * @returns {string} The trimmed body text.
 */
function agentBody(content) {
  let rest = content
  if (content.startsWith("---\n")) {
    const end = content.indexOf("\n---", 4)
    if (end !== -1) rest = content.slice(end + 4)
  } else {
    const frontmatter = content.match(/\n---\n[\s\S]*?\n---\n/)
    if (frontmatter) rest = content.slice(frontmatter.index + frontmatter[0].length)
  }
  return rest.replace(/<!-- Agent template:[\s\S]*?-->/, "").trim()
}

/**
 * Extract a heading or bullet policy block without parsing Markdown generally.
 * Keep nested content, but stop at a peer block or a horizontal separator so a
 * generated specialist's appended brief cannot become part of the template rule.
 * @param {string} content - Markdown document.
 * @param {RegExp} title - Section-title matcher.
 * @returns {string} Matching block, or an empty string when absent.
 */
function section(content, title) {
  const markers = [...content.matchAll(/^(?:(#{1,6})[ \t]+|([ \t]*)[-+*][ \t]+)(.+)$|^[ \t]*(?:-{3,}|\*{3,}|_{3,})[ \t]*$/gm)]
  const start = markers.findIndex((marker) => title.test((marker[3] ?? "").replace(/^\*\*/, "")))
  if (start === -1) return ""
  const first = markers[start]
  const end = markers.slice(start + 1).find((marker) => {
    if (!marker[3]) return true
    if (marker[1]) return !first[1] || marker[1].length <= first[1].length
    return !first[1] && marker[2].length <= first[2].length
  })
  return content.slice(first.index, end?.index ?? content.length)
}

/**
 * Reject active runtime rules that restore a forbidden root or automatic sweep.
 * Standalone tooling and test fixtures retain their documented OS-temp exception.
 * @param {string} content - Active policy text, never historical planning documents.
 * @param {string} path - Source path used in assertion diagnostics.
 */
function assertRuntimePolicy(content, path) {
  const standalone = section(content, /^(?:standalone(?: tooling)?|test.fixture)/i)
  const runtime = content.replace(standalone, "")
  for (const paragraph of runtime.split(/\n\s*\n/)) {
    const text = paragraph.replace(/\s+/g, " ")
    if (/^(?:[-*]\s*)?(?:\*\*)?(?:For\s+)?(?:standalone tooling|test fixtures?)\b/i.test(text)) continue
    // Remove only negated fallback phrases, not an entire sentence that may also promote a fallback.
    const affirmative = text.replace(/`/g, "").replace(/\b(?:no|not|never|do not|must not|cannot|does not|will not)\s+(?:(?:otherwise|use|choose|allow|select|silently|automatically)\s+)*(?:(?:fall(?:s|ing)?[ -]?back(?:\s+to)?|fallback\s*:)\s+)?(?:the\s+)?(?:OS|system)[ -]temp(?:orary)?(?:\s+directory)?(?:\s+fallback)?/gi, "")
    const fallbacks = affirmative.matchAll(/(?:\bfallback\s*:\s*|\botherwise\s*(?:(?:use|choose|fall back to)\s+)?|\b(?:use|choose|fall back to)\s+)(?:the\s+)?(?:OS|system)[ -]temp(?:orary)?(?:\s+directory)?/gi)
    for (const fallback of fallbacks) {
      const after = affirmative.slice(fallback.index + fallback[0].length)
      assert.match(after, /^\s*(?:fallback\s+)?(?:(?:is|remains)\s+(?:forbidden|disabled|disallowed)|(?:is|must|should|will|can)\s+(?:not|never)\b)/i, `${path}: runtime scratch must not fall back to OS temp`)
    }
    assert.doesNotMatch(text, /\$\{CODEOPS_TMPDIR(?::)?-[^}]+}|CODEOPS_TMPDIR\s*(?:\|\||\?\?)|os\.environ\.get\(["']CODEOPS_TMPDIR["']\)\s+or/, path)
    assert.doesNotMatch(text, /(?:<os-tmp>|<os-temp>|<tmpdir>|\/tmp|os\.tmpdir\(\))\/codeops\b/i, path)
    for (const clause of text.split(/[.!?;]\s+/)) {
      if (!/\b(?:except|unless|other than)\b.{0,100}(?:sanctioned|codeops\/tmp|CODEOPS_TMPDIR)|\b(?:outside|elsewhere)\b/i.test(clause)) {
        assert.doesNotMatch(clause, /(?:never|do not)\s+(?:write|put|create|place)\s+temporary (?:files|artifacts)[^.]*\brepositor|\bnever\s+(?:inside|in)\s+(?:the\s+)?(?:repository|repo)\b/i, path)
      }
      if (/\b(?:not|never|no longer|without|stop|stops|stopped)\b/i.test(clause)) continue
      assert.doesNotMatch(clause, /(?:sweeps?|deletes?|removes?).{0,100}(?:abandoned|(?:older than|after)\s+(?:seven|7)\s+days)/i, path)
      assert.doesNotMatch(clause, /(?:delet|remov)\w*.{0,60}(?:shared|runtime).{0,30}director.{0,80}unload|unload.{0,80}(?:delet|remov)\w*.{0,60}(?:shared|runtime).{0,30}director/i, path)
    }
    assert.doesNotMatch(text, /\brm\s+-(?:rf|fr)\s+(?:--\s+)?["']?(?:\$(?:CODEOPS_TMPDIR|\{CODEOPS_TMPDIR\})|[^\s`"']*codeops\/tmp(?:\/<runtime-id>)?)\/?["']?(?=\s|$|[;`])/, path)
  }
}

/**
 * Check examples as content contracts; never execute Markdown or its shell code.
 * @param {string} content - Active helper instructions.
 * @param {string} path - Source path used in assertion diagnostics.
 */
function assertRootExamples(content, path) {
  const joined = content.replace(/\\\r?\n\s*/g, " ")
  const commands = [...joined.matchAll(/codeops_effort\.py["']?\s+(set|clear)\b([^\n]*)/g)]
  for (const command of commands) assert.match(command[2], /--root\s+"(?:\$REPO_ROOT|\$\{REPO_ROOT\})"/, path)
  const blocks = [...content.matchAll(/```(?:bash|sh|shell)?\n([\s\S]*?)```/g)]
    .map((match) => match[1]).filter((block) => /\bREPO_ROOT=/.test(block))
  for (const block of blocks) {
    assert.doesNotMatch(block, /REPO_ROOT=["']?\$\(\s*(?:command\s+)?git\b[^\n]*\brev-parse|REPO_ROOT=[`]\s*(?:command\s+)?git\b[^\n]*\brev-parse/, path)
    assert.match(block, /\^GIT_|(?:startswith|startsWith)\(["']GIT_["']\)/i, `${path}: filter every inherited Git key`)
    assert.match(block, /(?:upper\(\)|lower\(\)|casefold\(\)|toUpperCase\(\)|toLowerCase\(\)|\/i\b|re\.I\b|IGNORECASE)/, `${path}: filter keys case-insensitively`)
    assert.match(block, /(?:os\.environ|process\.env)/, `${path}: preserve the remaining environment`)
    assert.match(block, /\benv\s*[:=]/, `${path}: filtering must apply to the child environment`)
    assert.doesNotMatch(block, /(?:delete\s+process\.env|del\s+os\.environ|os\.environ\.(?:pop|clear|update))/, path)
  }
  if (commands.length) {
    assert.ok(blocks.length || /workspace-hygiene\.md#[\w-]+/.test(content), `${path}: derive REPO_ROOT locally or use the canonical linked recipe`)
  }
  assert.doesNotMatch(content, /\bexport\s+(?:CODEOPS_)?REPO(?:SITORY)?_ROOT\b/, `${path}: no new global root binding`)
}

describe("hygiene content boundaries", () => {
  it("should reject runtime fallback and blanket repository bans without rejecting explicit exceptions or negations", () => {
    for (const text of [
      "$CODEOPS_TMPDIR (fallback: the OS temp directory).",
      "When `$CODEOPS_TMPDIR` is unset, use the OS temp directory.",
      "$CODEOPS_TMPDIR (otherwise the OS temp directory).",
      "Do not use the OS temp directory; otherwise the OS temp directory.",
      "## Standalone tooling\n\nUse ${CODEOPS_TMPDIR:-/tmp}.\n\n## Runtime scratch\n\nWhen $CODEOPS_TMPDIR is unset, use the OS temp directory.",
      "Put scratch under $CODEOPS_TMPDIR, never in the repository.",
      "Put scratch under $CODEOPS_TMPDIR, never inside the repository.",
    ]) assert.throws(() => assertRuntimePolicy(text, "runtime rule"), text)
    for (const text of [
      "Standalone tooling uses $CODEOPS_TMPDIR (fallback: the OS temp directory).",
      "Test fixtures may use ${CODEOPS_TMPDIR:-/tmp}.",
      "Never fall back to the OS temp directory.",
      "Do not otherwise use the OS temp directory.",
      "When $CODEOPS_TMPDIR is unset, do not use the OS temp directory.",
      "No fallback: the OS temp directory.",
      "Otherwise the OS temp directory must not be used.",
      "Never in the repository except sanctioned codeops/tmp/<runtime-id> scratch.",
      "## Standalone tooling\n\nUse ${CODEOPS_TMPDIR:-/tmp}.\n\n## Runtime scratch\n\nNever fall back to the OS temp directory.",
    ]) assertRuntimePolicy(text, "explicit exception or prohibition")
  })

  it("should extract heading and bullet hygiene blocks without an appended specialist brief", () => {
    const bullet = "- **Workspace hygiene:** use sanctioned runtime scratch.\n  - Clean only owned artifacts."
    const heading = "## Workspace hygiene\n\n- Use sanctioned runtime scratch."
    for (const block of [bullet, heading]) {
      for (const ending of ["", "\n\n---\n\n## Specialist brief\n\nProject-specific checklist.", "\n\n## Next policy\n\nOther content."]) {
        assert.equal(section(block + ending, /Workspace hygiene/i).trim(), block)
      }
    }
    assert.equal(section(`${bullet}\n- **Next policy:** other content.`, /Workspace hygiene/i).trim(), bullet)
  })
})

describe("hygiene protocol document", () => {
  it("exists with the CodeOps artifact schema stamp", () => {
    assert.equal(existsSync(join(ROOT, HYGIENE_DOC)), true, `${HYGIENE_DOC} must exist`)
    assert.match(read(HYGIENE_DOC), /^> \*\*CodeOps Artifact Schema\*\*: 1$/m)
  })

  it("defines the sanctioned temp root and the completion cleanup pass", () => {
    const content = read(HYGIENE_DOC)
    assert.match(content, /\$CODEOPS_TMPDIR/)
    assert.match(content, /temporary artifact/i)
    assert.match(content, /delete/i)
    assert.match(content.replace(/\s+/g, " "), /(?:completion|complet|wrap.up).{0,180}(?:clean|delet)|(?:clean|delet).{0,180}(?:completion|complet|wrap.up)/i)
    assert.match(content, /codeops\/tmp\/[^ \n`]*runtime/i)
    assert.match(content, /codeops\/tmp\/\.gitignore/)
    assert.match(content.replace(/\s+/g, " "), /(?:persistent|provisioning metadata).{0,200}(?:preserv|retain|not.{0,30}delet)|(?:preserv|retain|not.{0,30}delet).{0,200}(?:persistent|provisioning metadata)/i)
    assert.match(content, /owner.only|0700|0o700/i)
    assert.match(content.replace(/\s+/g, " "), /(?:never|reject|refus|no.follow|do not).{0,100}symlink/i)
  })

  it("should distinguish unavailable runtime scratch from standalone fixture allocation", () => {
    const content = read(HYGIENE_DOC).replace(/\s+/g, " ")
    assert.match(content, /warn/i)
    assert.match(content, /(?:disable|skip|unavailable|do not).{0,120}automatic.{0,30}effort|automatic.{0,30}effort.{0,120}(?:disable|skip|unavailable)/i)
    assert.match(content, /(?:never|no|do not|must not|cannot).{0,100}(?:OS|system).{0,20}temp/i)
    assert.match(content, /output.only|in.memory|advise.only/i)
    assert.match(content, /(?:report|explain).{0,160}(?:unable|cannot|unavailable)|(?:unable|cannot).{0,160}(?:report|explain)/i)
    assert.match(content, /(?:standalone|test.fixture).{0,200}(?:OS|system).{0,20}temp/i)
  })

  it("forbids deleting user, versioned, and other-session files", () => {
    const content = read(HYGIENE_DOC)
    assert.match(content, /user files/i)
    assert.match(content, /versioned/i)
    assert.match(content, /another session/i)
  })
})

describe("active repository-scratch policy", () => {
  for (const path of [HYGIENE_DOC, "standards/coding-standards.md", "standards/coding-standards-full.md", ...HELPER_DOCS]) {
    it(`should keep runtime root and cleanup clauses consistent in ${path}`, () => assertRuntimePolicy(read(path), path))
  }

  it("should pass independently derived repository authority to every active set/clear example", () => {
    for (const path of HELPER_DOCS) assertRootExamples(read(path), path)
    for (const operation of ["set", "clear"]) assert.match(HELPER_DOCS.map(read).join("\n"), new RegExp(`codeops_effort\\.py["']?\\s+${operation}\\b`))
    assertRootExamples(read(HYGIENE_DOC), HYGIENE_DOC)
  })

  it("should describe repository scratch and conservative cleanup in current user-facing notes", () => {
    assertRuntimePolicy(read("README.md"), "README.md")
    for (const path of ["README.md", "CHANGELOG.md"]) {
      const content = read(path).replace(/\s+/g, " ")
      assert.match(content, /codeops\/tmp/, path)
      assert.match(content, /(?:age.only|owner.review|manual cleanup|preserv.{0,80}(?:runtime|director))/i, path)
    }
  })
})

describe("hygiene in the always-injected standards", () => {
  it("carries the non-negotiable cleanup rule in the compact core", () => {
    const content = read("standards/coding-standards.md")
    assert.match(content, /Cleanup after yourself/)
    assert.match(content, /\$CODEOPS_TMPDIR/)
    assert.match(content, /workspace-hygiene\.md/)
  })

  it("carries the full workspace-hygiene section in the reference", () => {
    const content = read("standards/coding-standards-full.md")
    assert.match(content, /^# Workspace hygiene \(NON-NEGOTIABLE\)$/m)
    assert.match(content, /\$CODEOPS_TMPDIR/)
    assert.match(content, /workspace-hygiene\.md/)
  })
})

describe("hygiene in the skills", () => {
  for (const skill of HYGIENE_SKILLS) {
    it(`should keep the ${skill} hygiene footer consistent with sanctioned runtime scratch`, () => {
      const path = `skills/${skill}/SKILL.md`
      const content = read(path)
      assert.match(content, /\$CODEOPS_TMPDIR/, path)
      assertRuntimePolicy(content, path)
    })
  }

  it("links the protocol from every skill", () => {
    const missing = []
    for (const entry of readdirSync(join(ROOT, "skills"), { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      const skillPath = join("skills", entry.name, "SKILL.md")
      if (!existsSync(join(ROOT, skillPath))) continue
      if (!read(skillPath).includes(HYGIENE_DOC)) missing.push(skillPath)
    }
    assert.deepEqual(missing, [], `skills missing the hygiene link: ${missing.join(", ")}`)
  })

  it("ends the exec-plan verify-log rule at wrap-up cleanup", () => {
    const content = read("skills/exec-plan/execution-protocol.md")
    assert.match(content, /\$CODEOPS_TMPDIR/)
    assert.doesNotMatch(content, /full log always remains on disk for the session/)
  })
})

describe("hygiene in the agents", () => {
  for (const template of [...Object.values(CATALOG_ROLES), "domain-specialist-reviewer", "domain-specialist-executor"]) {
    it(`should keep ${template} hygiene consistent with the runtime policy`, () => {
      const path = `agent-templates/${template}.md`
      const content = read(path)
      assert.match(content, /\$CODEOPS_TMPDIR/, path)
      assertRuntimePolicy(content, path)
    })
  }

  it("carries the hygiene rule in every agent template", () => {
    const missing = []
    for (const entry of readdirSync(join(ROOT, "agent-templates"), { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith(".md")) continue
      const templatePath = join("agent-templates", entry.name)
      if (!/Workspace hygiene/.test(read(templatePath))) missing.push(templatePath)
    }
    assert.deepEqual(missing, [], `templates missing the hygiene rule: ${missing.join(", ")}`)
  })

  it("keeps every packaged catalog agent body in sync with its template", () => {
    for (const [role, template] of Object.entries(CATALOG_ROLES)) {
      const agent = agentBody(read(join("agents", `${role}.md`)))
      const source = agentBody(read(join("agent-templates", `${template}.md`)))
      assert.equal(agent, source, `agents/${role}.md must match agent-templates/${template}.md`)
    }
  })

  it("should keep all managed local catalog copies and the golden byte-identical to the package", (t) => {
    // A clean checkout has no local installation; generate one without changing developer state.
    const project = mkdtempSync(join(process.env.CODEOPS_TMPDIR || tmpdir(), "hygiene-parity-"))
    t.after(() => rmSync(project, { recursive: true, force: true }))
    const generated = spawnSync("python3", [join(ROOT, "scripts/install_agents.py"), "--project", project], {
      encoding: "utf8", timeout: 15000,
    })
    assert.equal(generated.status, 0, generated.stderr)
    for (const role of Object.keys(CATALOG_ROLES)) {
      const packaged = read(`agents/${role}.md`)
      const local = readFileSync(join(project, ".opencode/agents", `${role}.md`), "utf8")
      assert.ok(packaged.startsWith("---\n"), `${role}: frontmatter must start at byte zero`)
      assert.equal(local, packaged, `${role}: the managed local catalog must match the package`)
      const installed = join(ROOT, ".opencode/agents", `${role}.md`)
      if (existsSync(installed)) {
        assert.equal(readFileSync(installed, "utf8"), packaged, `${role}: existing local copy must match`)
      }
    }
    assert.equal(read("scripts/fixtures/catalog-executor.golden.md"), read("agents/executor.md"))
  })

  it("should keep the existing specialist hygiene aligned with its generic reviewer template", () => {
    // Full regeneration, ownership, permissions and containment remain covered by installer regressions.
    const generated = read(".opencode/agents/agent-pipeline-reviewer.md")
    const source = section(read("agent-templates/domain-specialist-reviewer.md"), /Workspace hygiene/i)
    assert.ok(generated.startsWith("---\n"))
    assert.notEqual(source, "", "the generic reviewer must carry a hygiene block")
    assert.equal(section(generated, /Workspace hygiene/i).trim(), source.trim())
  })
})
