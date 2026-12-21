/**
 * Implementation tests for the deliver wiring inventory.
 *
 * Scans shipped links, leaks, direct gh calls, test-map registration, and
 * existing content suites across the complete shipped file set.
 *
 * @module deliver-wiring-content.impl.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, it } from "node:test"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")

function markdownFiles(relativePath) {
  const root = join(ROOT, relativePath)
  if (!existsSync(root)) return []
  if (!statSync(root).isDirectory()) return [relativePath]
  const files = []
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const child = join(relativePath, entry.name)
    if (entry.isDirectory()) files.push(...markdownFiles(child))
    else if (entry.isFile() && entry.name.endsWith(".md")) files.push(child)
  }
  return files
}

const SHIPPED_MD = [...markdownFiles("skills"), ...markdownFiles("_shared")]

describe("ST-55 shipped link, leak, and inventory scan", () => {
  it("should resolve every relative Markdown link in shipped skill and shared docs", () => {
    const broken = []
    for (const file of SHIPPED_MD) {
      const content = readFileSync(join(ROOT, file), "utf8")
        .replace(/```[\s\S]*?```/g, "")
        .replace(/~~~[\s\S]*?~~~/g, "")
      for (const match of content.matchAll(/(?<!!)\[[^\]]*\]\(([^)]+)\)/g)) {
        const target = match[1].trim().split("#")[0]
        if (!target || /^(?:https?:|mailto:)/.test(target)) continue
        if (!/(?:^|\/)(?:_shared|skills|references|standards|scripts|bin|agent-templates|agents|plugin|schemas)\//.test(target)) continue
        if (!existsSync(resolve(ROOT, dirname(file), target))) broken.push(`${file} -> ${target}`)
      }
    }
    assert.deepEqual(broken, [])
  })

  it("should have no PLUGIN_ROOT or .codex leaks and no direct gh calls in skills", () => {
    const files = [
      ...SHIPPED_MD,
      "README.md",
      "bin/lib/deliver-command.mjs",
      "scripts/codeops_deliver.py",
      "scripts/codeops_deliver_workspace.py",
      "scripts/codeops_plan.py",
    ]
    for (const file of files) {
      const content = readFileSync(join(ROOT, file), "utf8")
      assert.doesNotMatch(content, /\$\{PLUGIN_ROOT\}/, file)
      assert.doesNotMatch(content, /\.codex\//, file)
    }
    for (const file of SHIPPED_MD) {
      const content = readFileSync(join(ROOT, file), "utf8")
      assert.doesNotMatch(content, /(?:^|[^A-Za-z0-9_])gh\s+(?:api|issue|pr|auth|repo|run)\b/m, file)
    }
  })

  it("should register all deliver content suites and pass map validation and existing suites", () => {
    const map = JSON.parse(readFileSync(join(ROOT, "codeops/test-map/content.json"), "utf8"))
    const command = map.groups.find((group) => group.id === "content.guidance").run.command
    for (const file of [
      "scripts/deliver-auto-design-layout-content.spec.test.mjs",
      "scripts/deliver-make-plan-content.spec.test.mjs",
      "scripts/deliver-preflight-content.spec.test.mjs",
      "scripts/deliver-exec-plan-content.spec.test.mjs",
      "scripts/deliver-shared-contracts-content.spec.test.mjs",
      "scripts/deliver-docs-content.spec.test.mjs",
      "scripts/deliver-skill-entry-content.spec.test.mjs",
      "scripts/deliver-skill-execution-content.spec.test.mjs",
      "scripts/deliver-skill-finish-content.spec.test.mjs",
      "scripts/deliver-skill-content.impl.test.mjs",
      "scripts/deliver-wiring-content.impl.test.mjs",
    ]) {
      assert.ok(command.includes(file), file)
      assert.equal(existsSync(join(ROOT, file)), true, file)
    }
    const check = spawnSync("node", ["bin/codeops-test.mjs", "check", "--strict"], {
      cwd: ROOT, encoding: "utf8",
    })
    assert.equal(check.status, 0, check.stdout + check.stderr)
    const existing = spawnSync("node", [
      "--test",
      "scripts/hygiene-content.spec.test.mjs",
      "scripts/skill-descriptions.spec.test.mjs",
      "scripts/issues-skill-content.spec.test.mjs",
    ], { cwd: ROOT, encoding: "utf8" })
    assert.equal(existing.status, 0, existing.stdout + existing.stderr)
  })
})
