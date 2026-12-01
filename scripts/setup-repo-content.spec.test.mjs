/**
 * Specification tests for the `setup-repo` skill.
 *
 * The skill is the connection step: it discovers the provider and labels,
 * asks only the gaps, previews the exact committed change, writes the
 * non-secret `repo` section, and records per-user consent outside the
 * repository. These tests pin the skill's contract and its agreement with the
 * schema and the test map before the skill text exists.
 *
 * This is the specification oracle: a failure here means the content is wrong,
 * never the test.
 *
 * @module setup-repo-content.spec.test
 */

import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const SKILL = "skills/setup-repo/SKILL.md"
const SCHEMA = "schemas/codeops-config.schema.json"
const TEST_MAP = "codeops/test-map/content.json"

/**
 * Read a repository file as UTF-8.
 *
 * @param {string} relativePath - Path relative to the repository root.
 * @returns {string} File content.
 */
function read(relativePath) {
  return readFileSync(join(ROOT, relativePath), "utf8")
}

/**
 * Read the skill text.
 *
 * @returns {string} The skill Markdown.
 */
function skill() {
  return read(SKILL)
}

/**
 * Collapse Markdown wrapping so phrase checks ignore line breaks.
 *
 * @param {string} text - Markdown text.
 * @returns {string} One-line text.
 */
function flat(text) {
  return text.replace(/\s+/g, " ")
}

/**
 * Assert every phrase is present in order.
 *
 * @param {string} text - Markdown text.
 * @param {string[]} phrases - Phrases that must appear in this order.
 * @param {string} label - Name used in the failure message.
 */
function containsInOrder(text, phrases, label) {
  const value = flat(text)
  let cursor = 0
  for (const phrase of phrases) {
    const index = value.indexOf(flat(phrase), cursor)
    assert.notEqual(index, -1, `${label} must contain "${phrase}" after the previous step`)
    cursor = index + phrase.length
  }
}

/**
 * Assert every phrase is present.
 *
 * @param {string} text - Markdown text.
 * @param {string[]} phrases - Phrases that must appear.
 * @param {string} label - Name used in the failure message.
 */
function containsAll(text, phrases, label) {
  const value = flat(text)
  for (const phrase of phrases) {
    assert.ok(value.includes(flat(phrase)), `${label} must contain: ${phrase}`)
  }
}

/**
 * Return the text between two markers.
 *
 * @param {string} text - Markdown text.
 * @param {string} start - Opening marker.
 * @param {string} end - Closing marker.
 * @returns {string} The section text.
 */
function section(text, start, end) {
  const from = text.indexOf(start)
  const to = text.indexOf(end, from + 1)
  assert.ok(from !== -1 && to !== -1, `the skill must order ${start} before ${end}`)
  return text.slice(from, to)
}

/**
 * Fold a skill's `description:` frontmatter value.
 *
 * @param {string} text - Skill Markdown.
 * @returns {string} The folded description.
 */
function description(text) {
  const lines = text.split("\n")
  assert.equal(lines[0], "---", "the skill must start with frontmatter")
  const end = lines.indexOf("---", 1)
  assert.notEqual(end, -1, "the frontmatter must close")
  const front = lines.slice(1, end)
  const at = front.findIndex((line) => line.startsWith("description:"))
  assert.notEqual(at, -1, "the skill must have a description")
  const raw = front[at].slice("description:".length).trim()
  if (raw !== ">-") return raw
  const parts = []
  for (let index = at + 1; index < front.length && /^\s+\S/.test(front[index]); index += 1) {
    parts.push(front[index].trim())
  }
  return parts.join(" ")
}

describe("ST-25 skill entry point", () => {
  it("exists with the required name, trigger description, and length budget", () => {
    assert.ok(existsSync(join(ROOT, SKILL)), `${SKILL} must exist`)
    const text = skill()
    assert.match(text, /^---\nname: setup-repo\n/m)
    const value = description(text)
    assert.ok(value.startsWith("Use when"), `description must start with "Use when": ${value}`)
    assert.ok(value.length <= 500, `description is ${value.length} characters`)
  })

  it("carries the mandatory workspace-hygiene link and no dangling issues skill", () => {
    const text = skill()
    assert.ok(text.includes("_shared/workspace-hygiene.md"), "the hygiene protocol must be linked")
    assert.doesNotMatch(flat(text), /issues skill/i)
    assert.doesNotMatch(text, /skills\/issues\//)
  })
})

describe("ST-26 skill flow", () => {
  it("names every adapter and helper command the flow uses", () => {
    containsAll(
      skill(),
      [
        'scripts/codeops_repo.py" detect',
        'scripts/codeops_repo.py" doctor',
        "label list",
        "label create",
        'scripts/codeops_config.py" read',
        "write-repo",
        "consent get",
        "consent set",
      ],
      SKILL,
    )
  })

  it("runs detect, remote choice, host, doctor, repair, labels, questions, preview, write, and consent in order", () => {
    containsInOrder(
      skill(),
      [
        "**Detect.**",
        "**Remote choice.**",
        "**Host / GHE.**",
        "**Doctor.**",
        "**Malformed repo repair.**",
        "**Labels.**",
        "**Other questions.**",
        "**Build the payload.**",
        "**Preview.**",
        "**Write the config.**",
        "**Create labels.**",
        "**Write consent.**",
        "**Report.**",
      ],
      SKILL,
    )
  })

  it("stops on Azure before any write and writes nothing", () => {
    const text = flat(skill())
    assert.match(text, /Azure support arrives in 4\.1\.0/)
    assert.match(text, /write nothing/)
  })

  it("stops only on Azure in detect and resolves an unknown host through the GHE question", () => {
    const text = skill()
    const detect = flat(section(text, "**Detect.**", "**Remote choice.**"))
    assert.match(detect, /Azure support arrives in 4\.1\.0/)
    assert.doesNotMatch(detect, /no supported provider/)
    const host = flat(section(text, "**Host / GHE.**", "**Doctor.**"))
    assert.match(host, /Is this repository on GitHub Enterprise\?/)
    assert.match(host, /no supported provider was found/)
  })

  it("composes --host and --remote on every rerun and keys consent from the chosen remote", () => {
    containsAll(
      skill(),
      [
        "detect --remote",
        "--host",
        "consent key use the chosen remote",
        "Skip the question only when the existing config has `repo.provider: github` and `repo.host`",
      ],
      SKILL,
    )
  })

  it("pins the label, priority, and stored-remote rules", () => {
    containsAll(
      skill(),
      ["pairwise distinct", "all-or-none", "never drop a stored remote"],
      SKILL,
    )
  })

  it("builds the complete payload with every repo field and excludes secrets", () => {
    containsAll(
      skill(),
      ["`enabled`", "`provider`", "`host`", "`remote`", "`labels`", "`priorityLabels`", "`pinDashboard`"],
      SKILL,
    )
    assert.match(flat(skill()), /No payload contains a URL, token, visibility, or issue number/)
  })

  it("previews with write-repo --dry-run and writes before it creates labels", () => {
    const text = skill()
    assert.match(flat(text), /write-repo --dry-run/)
    const preview = text.indexOf("**Preview.**")
    const write = text.indexOf("**Write the config.**")
    const create = text.indexOf("**Create labels.**")
    assert.ok(preview !== -1 && write !== -1 && create !== -1)
    assert.ok(preview < write && write < create, "preview, write, and create must be ordered")
  })

  it("writes consent only after a successful config write and skips unknown visibility", () => {
    const text = skill()
    const write = text.indexOf("**Write the config.**")
    const consent = text.indexOf("**Write consent.**")
    assert.ok(write !== -1 && consent !== -1 && write < consent, "consent must follow the config write")
    containsAll(
      text,
      [
        "config write succeeded",
        "skip the consent question",
        "Declined label creation",
        "User declines the write",
      ],
      SKILL,
    )
    const get = text.split("\n").find((line) => line.includes("consent get"))
    const set = text.split("\n").find((line) => line.includes("consent set"))
    assert.ok(get && set, "both consent commands must be shown")
    for (const flag of ["--host", "--owner", "--name"]) {
      assert.ok(get.includes(flag), `consent get must carry ${flag}`)
      assert.ok(set.includes(flag), `consent set must carry ${flag}`)
    }
    assert.ok(set.includes("--value"), "consent set must carry --value")
  })

  it("documents the error rows", () => {
    containsAll(
      skill(),
      [
        "No provider / GitLab",
        "Azure",
        "Consent file malformed",
        "Stored remote missing in this clone",
        "Visibility unknown",
      ],
      SKILL,
    )
  })
})

describe("ST-30 cross-file drift", () => {
  it("names every schema repo field", () => {
    const schema = JSON.parse(read(SCHEMA))
    const fields = Object.keys(schema.properties.repo.properties)
    const text = flat(skill())
    for (const field of fields) {
      assert.ok(text.includes(field), `the skill must name the repo field ${field}`)
    }
  })

  it("uses read on a rerun and keys consent from the detected issue repository", () => {
    containsAll(
      skill(),
      ['scripts/codeops_config.py" read', "issue repository", "consent"],
      SKILL,
    )
  })
})

describe("ST-27 workflow integration", () => {
  it("setup-codeops offers the step after its work and skips it on --yes/--dry-run", () => {
    const text = flat(read("skills/setup-codeops/SKILL.md"))
    containsAll(
      text,
      [
        "Connect the issue tracker and CI now (setup-repo)?",
        "skip the offer",
        "`--yes`",
        "`--dry-run`",
        "`repo` section exists",
        "show its status",
      ],
      "skills/setup-codeops/SKILL.md",
    )
  })

  it("scaffold refuses symlinks, preserves a valid config, and writes a fresh one through write-config", () => {
    const text = read("skills/setup-codeops/scaffold.md")
    containsAll(
      flat(text),
      [
        "Step 0",
        "symlink",
        "Validate the existing config",
        "leave it unchanged",
        "write-config --create",
        "marker last",
      ],
      "scaffold.md",
    )
    const steps = flat(section(text, "## Steps", "## `codeops/codeops.json`"))
    containsInOrder(
      steps,
      ["Validate the existing config", "codeops/features/", "00-roadmap.md", "marker"],
      "scaffold.md steps",
    )
  })

  it("migration corrects artifacts through write-config and is cited", () => {
    const skill = flat(read("skills/setup-codeops/SKILL.md"))
    const migration = flat(read("skills/setup-codeops/migration.md"))
    assert.ok(skill.includes("migration.md"))
    containsAll(migration, ["write-config", "`artifacts`", "nested"], "migration.md")
  })

  it("analyze-project routes both discovery flags through write-config", () => {
    const text = flat(read("skills/analyze-project/SKILL.md"))
    containsAll(
      text,
      [
        "When a config exists",
        "write-config",
        "`--dry-run`",
        "`--create`",
        "`--without-discovery`",
        "write no config at all",
        "do not invoke `write-config`",
      ],
      "skills/analyze-project/SKILL.md",
    )
  })
})

describe("ST-28 session hints", () => {
  const HINT = "Repo integration is off — run setup-repo to enable issue capture and CI watching."

  it("prints the exact hint from exec-plan and preflight", () => {
    for (const file of ["skills/exec-plan/SKILL.md", "skills/preflight/SKILL.md"]) {
      const text = flat(read(file))
      assert.ok(text.includes(flat(HINT)), `${file} must carry the exact hint`)
      assert.match(text, /enabled: false/, `${file} must skip the hint when integration is disabled`)
      assert.match(text, /this session has not shown/, `${file} must limit the hint to once per session`)
    }
  })

  it("keeps the three off messages distinct", () => {
    const source = read("scripts/codeops_repo.py")
    const warning = /SETUP_REPO_WARNING = "(.*)"/.exec(source)
    assert.ok(warning, "SETUP_REPO_WARNING must exist")
    const doctor = "the repo section is absent; run setup-repo to enable integration"
    assert.ok(source.includes(`"${doctor}"`), "the doctor absence detail must exist")
    assert.notEqual(HINT, warning[1])
    assert.notEqual(HINT, doctor)
    assert.notEqual(warning[1], doctor)
  })
})

describe("ST-29 documentation", () => {
  it("CHANGELOG carries the durable mixed-version note", () => {
    const text = read("CHANGELOG.md")
    assert.match(text, /^## Compatibility$/m)
    assert.match(flat(text), /4\.0\.0/)
    assert.match(flat(text), /ignores the section/)
  })

  it("layout-convention owns the artifacts mapping", () => {
    const text = flat(read("_shared/layout-convention.md"))
    assert.ok(text.includes("`artifacts` is informational"))
    assert.ok(text.includes('"layout": "nested"'))
    assert.ok(text.includes('"root": "codeops"'))
    assert.ok(text.includes('"layout": "flat"'))
    assert.ok(text.includes('"root": "."'))
  })

  it("README lists the setup-repo row", () => {
    assert.match(read("README.md"), /\| `setup-repo` \|/)
  })
})

describe("ST-31 test-map registration", () => {
  it("lists both content test files in content.guidance with the content sources", () => {
    const map = JSON.parse(read(TEST_MAP))
    const group = map.groups.find((entry) => entry.id === "content.guidance")
    assert.ok(group, "content.guidance must exist")
    for (const file of [
      "scripts/setup-repo-content.spec.test.mjs",
      "scripts/setup-repo-content.impl.test.mjs",
    ]) {
      assert.ok(group.run.command.includes(file), `content.guidance must run ${file}`)
    }
    assert.ok(group.sources.includes("skills/**"))
    assert.ok(group.sources.includes("_shared/**"))
    assert.deepEqual(group.dependsOn, ["shared.schemas"])
  })
})
