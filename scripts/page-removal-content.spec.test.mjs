/**
 * Specification tests for the removal of the local Discovery page (RD-12).
 *
 * These cases pin what must be gone — the page, its runtime, its build and
 * dependencies, its flags, its config key, and every shipped reference to them —
 * and, paired with each absence, what must remain: chat question rounds, the
 * requirements/planning Discovery methodology, and the release note.
 *
 * This is the specification oracle: a failing test means the implementation is
 * wrong, never the test.
 *
 * @module page-removal-content.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { after, describe, it } from "node:test"

/** Repository root: this file lives in `<root>/scripts/`. */
const ROOT = fileURLToPath(new URL("..", import.meta.url))

/** Fixture directories created by this suite; removed on exit. */
const fixtures = []

after(() => {
  while (fixtures.length > 0) {
    rmSync(fixtures.pop(), { recursive: true, force: true })
  }
})

/** The exact managed line earlier releases rendered in `AGENTS.md`. */
const LEGACY_LINE = "- Discovery: enabled — question rounds open in the local Discovery page"

/** The five removed flag families. */
const FLAGS = [
  "--no-discovery",
  "--enable-discovery",
  "--disable-discovery",
  "--with-discovery",
  "--without-discovery",
]

/** The dev dependencies only the Discovery page used. */
const UI_PACKAGES = [
  "@fluentui/react-components",
  "@fluentui/react-icons",
  "@griffel/react",
  "@types/react",
  "@types/react-dom",
  "esbuild",
  "react",
  "react-dom",
]

/**
 * Read a repository file as UTF-8.
 *
 * @param {string} relativePath - Path from the repository root.
 * @returns {string} File contents.
 */
function read(relativePath) {
  return readFileSync(join(ROOT, relativePath), "utf8")
}

/**
 * List the entries of a repository directory whose names start with a prefix.
 *
 * @param {string} directory - Directory from the repository root.
 * @param {string} prefix - Required name prefix.
 * @returns {string[]} Matching entry names.
 */
function entriesStartingWith(directory, prefix) {
  return readdirSync(join(ROOT, directory)).filter((name) => name.startsWith(prefix))
}

/**
 * Return the body of a Markdown section, from its heading to the next heading
 * of the same or a higher level.
 *
 * @param {string} text - Markdown document.
 * @param {string} heading - Exact heading line, including its `#` marks.
 * @returns {string} The section body, or an empty string when absent.
 */
function section(text, heading) {
  const lines = text.split("\n")
  const start = lines.findIndex((line) => line.trim() === heading)
  if (start === -1) return ""
  const level = heading.match(/^#+/)[0].length
  const end = lines.findIndex(
    (line, index) => index > start && /^#+ /.test(line) && line.match(/^#+/)[0].length <= level
  )
  return lines.slice(start + 1, end === -1 ? undefined : end).join("\n")
}

/**
 * Assert that a Markdown document has no heading line starting with a text.
 *
 * @param {string} path - Repository-relative path, for the message.
 * @param {RegExp} heading - Pattern for the heading line, anchored per line.
 */
function assertNoHeading(path, heading) {
  assert.doesNotMatch(read(path), heading, `${path} must not keep ${heading}`)
}

/**
 * Collapse whitespace so wording checks survive line wrapping.
 *
 * @param {string} text - Text to flatten.
 * @returns {string} Text with every whitespace run replaced by one space.
 */
function flat(text) {
  return text.replace(/\s+/g, " ")
}

/**
 * List every shipped text file — the `npm pack` payload without the
 * changelog, whose history and release note must name the removed surface —
 * plus `AGENTS.md`.
 *
 * @returns {string[]} Repository-relative paths.
 */
function shippedFiles() {
  const packed = spawnSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], {
    cwd: ROOT,
    encoding: "utf8",
    timeout: 120000,
  })
  assert.equal(packed.status, 0, packed.stderr)
  const files = JSON.parse(packed.stdout)[0].files.map((entry) => entry.path)
  return [...files.filter((path) => path !== "CHANGELOG.md"), "AGENTS.md"]
}

/**
 * List every file under a repository directory, recursively.
 *
 * @param {string} directory - Directory from the repository root.
 * @returns {string[]} Repository-relative file paths.
 */
function filesUnder(directory) {
  return readdirSync(join(ROOT, directory), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath ?? entry.path, entry.name).slice(ROOT.length))
}

describe("runtime and page files (ST-5)", () => {
  it("leaves no page, runtime module, build script, runtime test, or map group", () => {
    for (const path of [
      "discovery-ui",
      "scripts/build-discovery-ui.mjs",
      "codeops/test-map/discovery-ui.json",
    ]) {
      assert.equal(existsSync(join(ROOT, path)), false, `${path} must not exist`)
    }
    assert.deepEqual(entriesStartingWith("bin/lib", "discovery-"), [])
    assert.deepEqual(entriesStartingWith("bin", "discovery-"), [])
    assert.deepEqual(entriesStartingWith("plugin", "discovery-"), [])
    assert.deepEqual(entriesStartingWith("scripts", "discovery-ui"), [])
  })
})

describe("package manifest (ST-4)", () => {
  it("has no Discovery build, prepack, typecheck project, or files entry", () => {
    const manifest = JSON.parse(read("package.json"))
    assert.equal(manifest.scripts["build:discovery"], undefined)
    assert.equal(manifest.scripts.prepack, undefined)
    assert.equal(manifest.scripts.typecheck, "tsc --noEmit")
    assert.deepEqual(
      manifest.files.filter((entry) => entry.includes("discovery-ui")),
      []
    )
  })

  it("has no UI-only dependency in the manifest or the lockfile root", () => {
    const manifest = JSON.parse(read("package.json"))
    const lockRoot = JSON.parse(read("package-lock.json")).packages[""]
    for (const source of [manifest, lockRoot]) {
      for (const field of ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"]) {
        const names = Object.keys(source[field] ?? {})
        for (const name of UI_PACKAGES) {
          assert.ok(!names.includes(name), `${name} must not be in ${field}`)
        }
      }
    }
  })
})

describe("config schema (ST-6)", () => {
  it("has no discovery property and stays closed", () => {
    const schema = JSON.parse(read("schemas/codeops-config.schema.json"))
    assert.equal(schema.properties.discovery, undefined)
    assert.equal(schema.additionalProperties, false)
  })
})

describe("toggle and page protocol files (ST-8)", () => {
  it("leaves no toggle script, page protocol, or discovery-* script", () => {
    for (const path of ["scripts/discovery-toggle.mjs", "_shared/discovery.md"]) {
      assert.equal(existsSync(join(ROOT, path)), false, `${path} must not exist`)
    }
    assert.deepEqual(entriesStartingWith("scripts", "discovery-"), [])
  })
})

describe("shipped references (ST-9, ST-10)", () => {
  const files = shippedFiles()
  const texts = files.map((path) => [path, read(path)])

  it("names no page asset, tool, or page protocol", () => {
    const hits = []
    for (const [path, text] of texts) {
      for (const term of [/discovery-ui/, /codeops_discovery_/, /_shared\/discovery\.md/, /[/(]discovery\.md\b/]) {
        if (term.test(text)) hits.push(`${path}: ${term}`)
      }
    }
    assert.deepEqual(hits, [])
  })

  it("documents and forwards no Discovery flag", () => {
    const hits = []
    for (const [path, text] of texts) {
      for (const flag of FLAGS) if (text.includes(flag)) hits.push(`${path}: ${flag}`)
    }
    assert.deepEqual(hits, [])
    const description = read("skills/setup-codeops/SKILL.md").split("\n---")[0]
    assert.doesNotMatch(description, /discovery/i)
  })
})

describe("chat-only question rounds (ST-11)", () => {
  for (const skill of ["skills/make-plan/SKILL.md", "skills/make-requirements/SKILL.md"]) {
    it(`${skill} asks the consolidated round in chat`, () => {
      const text = read(skill)
      const rounds = flat(section(text, "### Question rounds"))
      assert.match(rounds, /asked in chat/)
      assert.match(rounds, /`CV-NNN`/)
      assert.match(rounds, /STOP packets stay in chat/)
      assert.match(rounds, /exact text/)
      assertNoHeading(skill, /^#+ Discovery integration/m)
    })
  }

  it("leaves no page wording under skills/ or _shared/", () => {
    const terms = [
      /chatMaxQuestions/,
      /discovery\.enabled/,
      /kind=plan/,
      /kind=requirements/,
      /DQ-/,
      /DQ\//,
      /Discovery is unavailable/,
      /local-only binding/,
      /discovery toggle/i,
    ]
    const hits = []
    for (const path of [...filesUnder("skills"), ...filesUnder("_shared")]) {
      const text = read(path)
      for (const term of terms) if (term.test(flat(text))) hits.push(`${path}: ${term}`)
    }
    assert.deepEqual(hits, [])
    assertNoHeading("_shared/zero-ambiguity-gate.md", /^#+ Discovery \(optional answer surface\)/m)
    assertNoHeading("skills/preflight/report-format.md", /^#+ Discovery path/m)
  })
})

describe("methodology kept (ST-12)", () => {
  it("keeps Full Discovery, the discovery phases, and the coverage hunt", () => {
    const requirements = read("skills/make-requirements/SKILL.md")
    assert.match(requirements, /\*\*Full Discovery\*\*/)
    assert.match(requirements, /discovery-phases\.md/)
    assert.ok(existsSync(join(ROOT, "skills/make-requirements/discovery-phases.md")))
    assert.notEqual(section(requirements, "## Phase 2A: Coverage Hunt (before the gate)"), "")
    assert.notEqual(section(read("skills/make-plan/SKILL.md"), "## Phase 1A: Coverage Hunt (before Phase 1B and 1C)"), "")
    assert.notEqual(section(read("_shared/coverage-hunt.md"), "## Cluster Partition"), "")
  })
})

describe("legacy managed line (ST-13)", () => {
  it("setup-codeops removes it with the full contract", () => {
    const cleanup = flat(section(read("skills/setup-codeops/SKILL.md"), "## Legacy guidance cleanup"))
    for (const phrase of [
      LEGACY_LINE,
      "trimmed full-line match",
      "`CODEOPS-PROJECT`",
      "`CODEOPS-TESTING`",
      "only the line and its own line terminator",
      "edits only `AGENTS.md`, never `codeops/`",
      "symlinked `AGENTS.md`",
      "`--dry-run`",
      "not-a-git-repo refusal",
      "declined migration",
      "invalid `codeops/codeops.json`",
      "suggest `analyze-project`",
    ]) {
      assert.ok(cleanup.includes(phrase), `setup-codeops cleanup must state: ${phrase}`)
    }
  })

  it("analyze-project never renders it and scaffold stop rules cover only codeops/", () => {
    const analyze = flat(read("skills/analyze-project/SKILL.md"))
    assert.ok(analyze.includes(LEGACY_LINE), "analyze-project must name the legacy line")
    assert.match(analyze, /never rendered/)
    assertNoHeading("skills/analyze-project/SKILL.md", /^#+ Discovery switch/m)
    const scaffold = flat(read("skills/setup-codeops/scaffold.md"))
    assert.match(scaffold, /change nothing under `codeops\/`/)
  })
})

describe("scaffold payload (ST-14)", () => {
  it("validates against the closed schema without a discovery key", () => {
    const block = read("skills/setup-codeops/scaffold.md").match(/```json\n([\s\S]*?)\n```/)
    assert.ok(block, "scaffold.md must carry the JSON payload")
    const payload = JSON.parse(block[1])
    assert.equal(payload.discovery, undefined)
    const repo = mkdtempSync(join(tmpdir(), "codeops-page-removal-"))
    fixtures.push(repo)
    assert.equal(spawnSync("git", ["init", "--quiet"], { cwd: repo }).status, 0)
    mkdirSync(join(repo, "codeops"))
    writeFileSync(join(repo, "codeops", "codeops.json"), JSON.stringify(payload, null, 2) + "\n")
    const result = spawnSync("python3", [join(ROOT, "scripts", "codeops_config.py"), "validate", "--root", "."], {
      cwd: repo,
      encoding: "utf8",
    })
    assert.equal(result.status, 0, result.stdout + result.stderr)
  })
})

describe("README (ST-15)", () => {
  it("has no Discovery section and still documents the data directory", () => {
    const readme = read("README.md")
    assertNoHeading("README.md", /^#+ Discovery\s*$/m)
    for (const term of ["localhost:4747", "CODEOPS_DISCOVERY_PORT", "build:discovery"]) {
      assert.ok(!readme.includes(term), term)
    }
    assert.match(section(readme, "## Repository provider"), /\$CODEOPS_DATA_DIR/)
  })
})

describe("release note (ST-16)", () => {
  it("records the removal durably in Compatibility", () => {
    const note = flat(section(read("CHANGELOG.md"), "## Compatibility"))
    for (const term of [
      "Discovery page",
      "`codeops_discovery_publish`",
      "`codeops_discovery_answers`",
      "`codeops_discovery_resolve`",
      ...FLAGS.map((flag) => `\`${flag}\``),
      "`discovery` config key",
      "`/discovery: unknown property`",
      "`CODEOPS_DISCOVERY_PORT`",
      "`$CODEOPS_DATA_DIR/discovery`",
      "`~/.local/share/opencode/codeops/discovery`",
      "removed by hand",
      "never deletes",
      "asked again in chat",
    ]) {
      assert.ok(note.includes(term), `Compatibility must mention ${term}`)
    }
  })
})

describe("AGENTS.md (ST-17)", () => {
  it("reports five groups and no Discovery fact", () => {
    const agents = read("AGENTS.md")
    assert.match(agents, /Test map: `codeops\/test-map\/` \(5 groups, 5 slices\)/)
    assert.ok(!agents.includes("discovery-ui"))
    assert.ok(!agents.split("\n").some((line) => line.trim().startsWith("- Discovery:")))
  })
})
