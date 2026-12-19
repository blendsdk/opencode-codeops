/**
 * Specification tests for `scripts/codeops_config.py`.
 *
 * The helper owns the deterministic config work: whole-file validation, a
 * span-preserving write of the `repo` section, a validated whole-config write,
 * and the per-user auto-create consent file. These cases drive the real
 * command line against throwaway Git repositories, so each assertion covers
 * only the observable envelope, exit status, and filesystem effects the helper
 * promises. No case reads the helper's implementation.
 *
 * This is the specification oracle: a failing case means the helper is wrong,
 * never the test.
 *
 * @module codeops_config.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const SCRIPT = join(ROOT, "scripts", "codeops_config.py")
const SCHEMA = join(ROOT, "schemas", "codeops-config.schema.json")
const TMP_BASE = process.env.CODEOPS_TMPDIR || tmpdir()
const PYTHON = spawnSync("python3", ["-c", "import sys; print(sys.executable)"], {
  encoding: "utf8",
}).stdout.trim()

/** Throwaway directories created by this suite; removed afterward. */
const fixtures = []

after(() => {
  while (fixtures.length > 0) {
    rmSync(fixtures.pop(), { recursive: true, force: true })
  }
})

/**
 * Create a throwaway directory for one fixture.
 *
 * @param {string} prefix - Directory name prefix.
 * @returns {string} Absolute path of the new directory.
 */
function tempDir(prefix) {
  const directory = mkdtempSync(join(TMP_BASE, prefix))
  fixtures.push(directory)
  return directory
}

/**
 * Create a throwaway Git repository.
 *
 * @param {object} [options] - Fixture options.
 * @param {object|string|null} [options.config] - `codeops/codeops.json` content.
 * @param {boolean} [options.codeopsDir] - Create an empty `codeops/` directory.
 * @param {boolean} [options.marker] - Add the nested-layout marker file.
 * @param {Record<string, string>} [options.files] - Extra repository files.
 * @returns {string} Absolute path of the repository root.
 */
function gitRepo({ config = null, codeopsDir = false, marker = false, files = {} } = {}) {
  const repo = tempDir("codeops-config-spec-")
  const init = spawnSync("git", ["init", "--quiet"], { cwd: repo, encoding: "utf8" })
  assert.equal(init.status, 0, init.stderr)
  if (config !== null || codeopsDir || marker) {
    mkdirSync(join(repo, "codeops"), { recursive: true })
  }
  if (marker) {
    writeFileSync(join(repo, "codeops", ".codeops.yml"), "layoutVersion: 1\n", "utf8")
  }
  if (config !== null) {
    writeFileSync(
      join(repo, "codeops", "codeops.json"),
      typeof config === "string" ? config : JSON.stringify(config, null, 2) + "\n",
      "utf8",
    )
  }
  for (const [path, content] of Object.entries(files)) {
    const full = join(repo, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content, "utf8")
  }
  return repo
}

/**
 * Build a complete valid `repo` section.
 *
 * @param {object} [partial] - Fields that replace the defaults.
 * @returns {object} A complete `repo` object.
 */
function repoSection(partial = {}) {
  return {
    enabled: true,
    provider: "github",
    labels: {
      bug: "bug",
      gap: "enhancement",
      "tech-debt": "tech-debt",
      task: "task",
      provenance: "codeops",
    },
    pinDashboard: false,
    ...partial,
  }
}

/**
 * Build a complete valid project configuration.
 *
 * @param {object} [partial] - Fields that replace the defaults.
 * @returns {object} A complete config object.
 */
function configSection(partial = {}) {
  return {
    schema: 1,
    mode: "strict",
    artifacts: { layout: "flat", root: "." },
    repo: repoSection(),
    ...partial,
  }
}

/**
 * Write a payload file outside the repository.
 *
 * @param {object} payload - JSON payload.
 * @returns {string} Absolute payload path.
 */
function payloadFile(payload) {
  const path = join(tempDir("codeops-config-payload-"), "payload.json")
  writeFileSync(path, JSON.stringify(payload, null, 2) + "\n", "utf8")
  return path
}

/**
 * Run the helper once.
 *
 * @param {string} cwd - Working directory.
 * @param {string[]} args - Helper arguments.
 * @param {NodeJS.ProcessEnv} [env] - Extra environment variables.
 * @returns {import("node:child_process").SpawnSyncReturns<string>} The result.
 */
function run(cwd, args, env = {}) {
  return spawnSync(PYTHON, [SCRIPT, ...args], {
    cwd,
    encoding: "utf8",
    input: "",
    timeout: 30000,
    env: { ...process.env, ...env },
  })
}

/**
 * Parse the single JSON object a successful or failing command prints.
 *
 * @param {import("node:child_process").SpawnSyncReturns<string>} result - Command result.
 * @returns {any} The parsed envelope.
 */
function envelope(result) {
  try {
    return JSON.parse(result.stdout)
  } catch (error) {
    assert.fail(`expected one JSON object, got: ${result.stdout || result.stderr}`)
  }
}

/**
 * Read the repository config as text.
 *
 * @param {string} repo - Repository root.
 * @returns {string} File text.
 */
function configText(repo) {
  return readFileSync(join(repo, "codeops", "codeops.json"), "utf8")
}

/**
 * Read the repository config as JSON.
 *
 * @param {string} repo - Repository root.
 * @returns {any} Parsed config.
 */
function configJson(repo) {
  return JSON.parse(configText(repo))
}

/**
 * Find the byte span of one top-level member's value in a JSON text.
 *
 * The test-side scanner tracks strings and escapes so a `repo` substring or a
 * nested object cannot fool it. It returns the half-open value span and the
 * member key span, which lets the test compare the bytes outside the value
 * before and after a write.
 *
 * @param {string} text - JSON text.
 * @param {string} key - Decoded top-level key.
 * @returns {{ keyStart: number, valueStart: number, valueEnd: number } | null} The span.
 */
function topLevelMember(text, key) {
  /** Skip one JSON string, returning its decoded value and the index after it. */
  function readString(start) {
    let index = start + 1
    while (index < text.length) {
      if (text[index] === "\\") {
        index += 2
        continue
      }
      if (text[index] === '"') {
        return { end: index + 1, value: JSON.parse(text.slice(start, index + 1)) }
      }
      index += 1
    }
    throw new Error("unterminated string")
  }

  let depth = 0
  let index = 0
  let pendingKey = null
  let keyStart = -1
  while (index < text.length) {
    const character = text[index]
    if (character === '"') {
      const parsed = readString(index)
      if (depth === 1) {
        pendingKey = parsed.value
        keyStart = index
      }
      index = parsed.end
      continue
    }
    if (character === "{" || character === "[") {
      if (depth === 1 && pendingKey === key && character === "{") {
        const valueStart = index
        let nested = 0
        let cursor = index
        while (cursor < text.length) {
          const current = text[cursor]
          if (current === '"') {
            cursor = readString(cursor).end
            continue
          }
          if (current === "{" || current === "[") nested += 1
          if (current === "}" || current === "]") {
            nested -= 1
            if (nested === 0) return { keyStart, valueStart, valueEnd: cursor + 1 }
          }
          cursor += 1
        }
      }
      depth += 1
      index += 1
      continue
    }
    if (character === "}" || character === "]") {
      depth -= 1
      pendingKey = null
    }
    index += 1
  }
  return null
}

describe("codeops_config.py validation", () => {
  it("ST-1 — validates a valid config and refuses a root outside a Git repository", () => {
    const repo = gitRepo({ config: configSection() })
    const valid = run(repo, ["validate", "--root", "."])
    assert.equal(valid.status, 0, valid.stderr)
    const result = envelope(valid)
    assert.equal(result.ok, true)
    assert.equal(result.present, true)
    assert.deepEqual(result.errors, [])

    // Repository scratch lives inside a checkout, so the non-repository root
    // comes from the OS temp directory instead.
    const outside = mkdtempSync(join(tmpdir(), "codeops-config-not-git-"))
    fixtures.push(outside)
    const rejected = run(outside, ["validate", "--root", "."])
    assert.equal(rejected.status, 1)
    assert.match(`${rejected.stdout}${rejected.stderr}`, /not a git repository/i)
  })

  it("ST-2 — reports a missing config and reads valid, missing, and invalid files", () => {
    const empty = gitRepo({ codeopsDir: true })
    const missing = run(empty, ["validate", "--root", "."])
    assert.equal(missing.status, 0, missing.stderr)
    assert.equal(envelope(missing).present, false)

    const repo = gitRepo({ config: configSection() })
    const read = run(repo, ["read", "--root", "."])
    assert.equal(read.status, 0, read.stderr)
    const value = envelope(read)
    assert.equal(value.ok, true)
    assert.equal(value.present, true)
    assert.deepEqual(value.config, configSection())

    const readMissing = run(empty, ["read", "--root", "."])
    assert.equal(readMissing.status, 0, readMissing.stderr)
    const absent = envelope(readMissing)
    assert.equal(absent.present, false)
    assert.equal(absent.config, null)

    const invalidRepo = gitRepo({ config: configSection({ mode: "loose" }) })
    const readInvalid = run(invalidRepo, ["read", "--root", "."])
    assert.equal(readInvalid.status, 1)
    const broken = envelope(readInvalid)
    assert.equal(broken.ok, false)
    assert.ok(Array.isArray(broken.errors) && broken.errors.length > 0)
  })

  it("ST-3 — rejects an invalid mode and names its path", () => {
    const repo = gitRepo({ config: configSection({ mode: "loose" }) })
    const result = run(repo, ["validate", "--root", "."])
    assert.equal(result.status, 1)
    const value = envelope(result)
    assert.equal(value.ok, false)
    assert.ok(value.errors.some((error) => error.includes("/mode")), value.errors.join("; "))
  })
})

describe("codeops_config.py schema contract", () => {
  /** Build a repository whose config is the base config with one replacement. */
  function invalidWith(replace) {
    const config = configSection()
    replace(config)
    return gitRepo({ config })
  }

  /** Run `validate` and return the envelope, asserting a validation failure. */
  function invalid(repo) {
    const result = run(repo, ["validate", "--root", "."])
    assert.equal(result.status, 1, result.stdout)
    const value = envelope(result)
    assert.equal(value.ok, false)
    return value
  }

  it("ST-4 — rejects unknown repo fields with a path", () => {
    const repo = invalidWith((config) => {
      config.repo.unexpected = true
    })
    assert.ok(invalid(repo).errors.some((error) => error.includes("/repo/unexpected")))
  })

  it("ST-4 — rejects remote values that are URLs or contain separators/whitespace", () => {
    for (const remote of ["https://x/y", "a b", "a/b", "a:b", "a\nb", "a\n"]) {
      const repo = invalidWith((config) => {
        config.repo.remote = remote
      })
      const value = invalid(repo)
      assert.ok(value.errors.some((error) => error.includes("/repo/remote")), `${JSON.stringify(remote)}: ${value.errors}`)
    }
  })

  it("ST-4 — rejects host values with a scheme, userinfo, path, port, uppercase, or trailing dot", () => {
    for (const host of ["https://ghe", "user@h", "h/p", "-h", "H.EXAMPLE", "h:8443", "h."]) {
      const repo = invalidWith((config) => {
        config.repo.host = host
      })
      const value = invalid(repo)
      assert.ok(value.errors.some((error) => error.includes("/repo/host")), `${host}: ${value.errors}`)
    }
  })

  it("ST-4 — accepts an ordinary host and remote name", () => {
    const repo = gitRepo({
      config: configSection({ repo: repoSection({ host: "ghe.example.com", remote: "upstream" }) }),
    })
    const result = run(repo, ["validate", "--root", "."])
    assert.equal(result.status, 0, result.stdout)
    assert.deepEqual(envelope(result).errors, [])
  })

  it("RD-12 ST-3 — rejects the removed discovery key and leaves the file unchanged", () => {
    const repo = gitRepo({ config: configSection({ discovery: { enabled: true } }) })
    const before = configText(repo)
    const value = invalid(repo)
    assert.ok(value.errors.includes("/discovery: unknown property"), String(value.errors))
    assert.equal(configText(repo), before)
  })

  it("ST-4 — requires every label kind and enforces the length boundary", () => {
    const missing = invalidWith((config) => {
      delete config.repo.labels.bug
    })
    assert.ok(invalid(missing).errors.some((error) => error.includes("/repo/labels/bug")))

    const tooLong = invalidWith((config) => {
      config.repo.labels.bug = "x".repeat(51)
    })
    assert.ok(invalid(tooLong).errors.some((error) => error.includes("/repo/labels/bug")))

    const boundaryRepo = gitRepo({
      config: configSection({
        repo: repoSection({
          labels: { ...repoSection().labels, bug: "y".repeat(50) },
        }),
      }),
    })
    const result = run(boundaryRepo, ["validate", "--root", "."])
    assert.equal(result.status, 0, result.stdout)
  })

  it("ST-4 — requires all three priority labels or none", () => {
    const partial = invalidWith((config) => {
      config.repo.priorityLabels = { critical: "critical" }
    })
    assert.ok(invalid(partial).errors.some((error) => error.includes("/repo/priorityLabels")))

    const complete = gitRepo({
      config: configSection({
        repo: repoSection({
          priorityLabels: { critical: "critical", major: "major", minor: "minor" },
        }),
      }),
    })
    const result = run(complete, ["validate", "--root", "."])
    assert.equal(result.status, 0, result.stdout)
  })

  it("ST-4 — rejects duplicate label values", () => {
    const repo = invalidWith((config) => {
      config.repo.labels.bug = config.repo.labels.gap
    })
    assert.ok(invalid(repo).errors.length > 0)
  })

  it("ST-4 — the committed schema validates under the helper's own keyword rules", () => {
    const plugin = tempDir("codeops-config-plugin-")
    mkdirSync(join(plugin, "scripts"), { recursive: true })
    mkdirSync(join(plugin, "schemas"), { recursive: true })
    for (const name of ["codeops_config.py", "codeops_repo.py"]) {
      writeFileSync(join(plugin, "scripts", name), readFileSync(join(ROOT, "scripts", name), "utf8"))
    }
    const schema = JSON.parse(readFileSync(SCHEMA, "utf8"))
    schema.unexpectedKeyword = true
    schema.properties.repo.properties.enabled.type = "booleen"
    writeFileSync(join(plugin, "schemas", "codeops-config.schema.json"), JSON.stringify(schema), "utf8")

    const repo = gitRepo({ config: configSection() })
    const result = spawnSync(PYTHON, [join(plugin, "scripts", "codeops_config.py"), "validate", "--root", "."], {
      cwd: repo,
      encoding: "utf8",
      env: { ...process.env },
    })
    assert.equal(result.status, 1)
    assert.match(result.stdout, /unsupported keyword unexpectedKeyword/)
    assert.match(result.stdout, /unsupported type booleen/)
  })
})

describe("codeops_config.py write-repo", () => {
  it("ST-5 — creates the minimal config and resolves artifacts from the marker", () => {
    const repo = gitRepo({ marker: true })
    const payload = payloadFile(repoSection())
    const result = run(repo, ["write-repo", "--root", ".", "--payload", payload, "--create"])
    assert.equal(result.status, 0, result.stderr)
    const value = envelope(result)
    assert.equal(value.ok, true)
    assert.equal(value.action, "created")
    assert.deepEqual(Object.keys(configJson(repo)).sort(), ["artifacts", "mode", "repo", "schema"])
    assert.deepEqual(configJson(repo).artifacts, { layout: "nested", root: "codeops" })
    assert.equal(configJson(repo).mode, "strict")
    assert.equal(configJson(repo).schema, 1)
    assert.deepEqual(configJson(repo).repo, repoSection())
  })

  it("ST-6 — replaces only the top-level repo value and preserves every other byte", () => {
    const before = {
      schema: 1,
      mode: "strict",
      artifacts: { layout: "flat", root: "." },
      quality: { independentReview: true },
      routing: { maxConcurrentAgents: 2 },
      metrics: { enabled: false },
      repo: repoSection({ pinDashboard: false }),
    }
    const text = JSON.stringify(before, null, 4) + "\n"
    const repo = gitRepo({ config: text })
    const payload = payloadFile(repoSection({ pinDashboard: true }))
    const result = run(repo, ["write-repo", "--root", ".", "--payload", payload])
    assert.equal(result.status, 0, result.stderr)
    assert.equal(envelope(result).action, "updated")
    const after = configText(repo)
    const oldSpan = topLevelMember(text, "repo")
    const newSpan = topLevelMember(after, "repo")
    assert.ok(oldSpan && newSpan, "both files carry a top-level repo member")
    assert.equal(after.slice(0, newSpan.valueStart), text.slice(0, oldSpan.valueStart))
    assert.equal(after.slice(newSpan.valueEnd), text.slice(oldSpan.valueEnd))
    assert.match(after, /\n {4}"quality"/)
    assert.equal(configJson(repo).repo.pinDashboard, true)
  })

  it("ST-7 — refuses a non-repo validation error and leaves the file byte-identical", () => {
    const original = JSON.stringify(configSection({ mode: "loose" }), null, 2) + "\n"
    const repo = gitRepo({ config: original })
    const payload = payloadFile(repoSection())
    const result = run(repo, ["write-repo", "--root", ".", "--payload", payload])
    assert.equal(result.status, 1)
    assert.equal(envelope(result).ok, false)
    assert.equal(configText(repo), original)
  })

  it("ST-8 — repairs a partial repo section", () => {
    const repo = gitRepo({ config: { ...configSection(), repo: { enabled: true } } })
    const payload = payloadFile(repoSection())
    const result = run(repo, ["write-repo", "--root", ".", "--payload", payload])
    assert.equal(result.status, 0, result.stderr)
    assert.equal(envelope(result).action, "updated")
    assert.deepEqual(configJson(repo).repo, repoSection())
    const check = run(repo, ["validate", "--root", "."])
    assert.equal(check.status, 0, check.stdout)
  })

  it("ST-9 — previews the merged object without writing, including --dry-run --create", () => {
    const repo = gitRepo({ config: configSection() })
    const original = configText(repo)
    const payload = payloadFile(repoSection({ enabled: false }))
    const preview = run(repo, ["write-repo", "--root", ".", "--payload", payload, "--dry-run"])
    assert.equal(preview.status, 0, preview.stderr)
    const value = envelope(preview)
    assert.equal(value.action, "updated")
    assert.equal(value.config.repo.enabled, false)
    assert.equal(configText(repo), original)

    const fresh = gitRepo()
    const created = run(fresh, ["write-repo", "--root", ".", "--payload", payload, "--dry-run", "--create"])
    assert.equal(created.status, 0, created.stderr)
    assert.equal(envelope(created).action, "created")
    assert.equal(existsSync(join(fresh, "codeops")), false)
  })

  it("ST-10 — returns unchanged for identical payloads and repairs a type-mismatched enabled flag", () => {
    const repo = gitRepo({ config: configSection() })
    const payload = payloadFile(repoSection())
    const first = run(repo, ["write-repo", "--root", ".", "--payload", payload])
    assert.equal(first.status, 0, first.stderr)
    assert.equal(envelope(first).action, "unchanged")

    const broken = gitRepo({
      config: configSection({ repo: repoSection({ enabled: 1 }) }),
    })
    const repaired = run(broken, ["write-repo", "--root", ".", "--payload", payload])
    assert.equal(repaired.status, 0, repaired.stderr)
    assert.equal(envelope(repaired).action, "updated")
    assert.equal(configJson(broken).repo.enabled, true)
  })

  it("ST-11 — rejects a payload with any top-level key", () => {
    const repo = gitRepo({ config: configSection() })
    const original = configText(repo)
    for (const payload of [{ repo: repoSection() }, { schema: 1 }, { mode: "strict" }]) {
      const result = run(repo, ["write-repo", "--root", ".", "--payload", payloadFile(payload)])
      assert.equal(result.status, 1)
      assert.match(envelope(result).errors.join(" "), /payload must be the repo object/)
      assert.equal(configText(repo), original)
    }
  })

  it("ST-12 — rejects a duplicate top-level repo key, plain or escaped", () => {
    const duplicated =
      "{\n"
      + '  "schema": 1,\n'
      + '  "mode": "strict",\n'
      + '  "artifacts": {"layout": "flat", "root": "."},\n'
      + `  "repo": ${JSON.stringify(repoSection())},\n`
      + `  "\\u0072epo": ${JSON.stringify(repoSection())}\n`
      + "}\n"
    const repo = gitRepo({ config: duplicated })
    const result = run(repo, ["write-repo", "--root", ".", "--payload", payloadFile(repoSection())])
    assert.equal(result.status, 1)
    assert.match(envelope(result).errors.join(" "), /duplicate "repo" key/)
    assert.equal(configText(repo), duplicated)
  })

  it("ST-13 — refuses a symlinked codeops directory, a symlinked config, and a directory at the config path", () => {
    const outside = tempDir("codeops-config-outside-")
    const symlinkedDir = gitRepo()
    symlinkSync(outside, join(symlinkedDir, "codeops"))
    const payload = payloadFile(repoSection())
    for (const extra of [["--dry-run"], []]) {
      const result = run(symlinkedDir, ["write-repo", "--root", ".", "--payload", payload, ...extra])
      assert.equal(result.status, 1, extra.join(" "))
      assert.match(envelope(result).errors.join(" "), /config path is not contained/)
    }
    assert.equal(existsSync(join(outside, "codeops.json")), false)

    const outsideFile = join(outside, "codeops.json")
    writeFileSync(outsideFile, JSON.stringify(configSection(), null, 2) + "\n", "utf8")
    const symlinkedConfig = gitRepo({ codeopsDir: true })
    symlinkSync(outsideFile, join(symlinkedConfig, "codeops", "codeops.json"))
    for (const extra of [["--dry-run"], []]) {
      const result = run(symlinkedConfig, ["write-repo", "--root", ".", "--payload", payload, ...extra])
      assert.equal(result.status, 1, extra.join(" "))
      assert.match(envelope(result).errors.join(" "), /config path is not contained/)
    }
    assert.equal(readFileSync(outsideFile, "utf8"), JSON.stringify(configSection(), null, 2) + "\n")

    const directoryConfig = gitRepo({ codeopsDir: true })
    mkdirSync(join(directoryConfig, "codeops", "codeops.json"))
    for (const extra of [["--dry-run"], []]) {
      const result = run(directoryConfig, ["write-repo", "--root", ".", "--payload", payload, ...extra])
      assert.equal(result.status, 1, extra.join(" "))
      assert.match(envelope(result).errors.join(" "), /config path is not contained/)
    }
  })

  it("ST-14 — requires --create to create an absent codeops directory", () => {
    const repo = gitRepo()
    const result = run(repo, ["write-repo", "--root", ".", "--payload", payloadFile(repoSection())])
    assert.equal(result.status, 1)
    assert.match(envelope(result).errors.join(" "), /codeops\/ is missing/)
  })
})

describe("codeops_config.py write-config", () => {
  it("ST-15 — writes a validated complete config atomically and preserves its mode", () => {
    const repo = gitRepo({ config: configSection(), marker: true })
    chmodSync(join(repo, "codeops", "codeops.json"), 0o640)
    const next = configSection({
      metrics: { enabled: true },
      repo: repoSection({ enabled: false }),
    })
    const result = run(repo, ["write-config", "--root", ".", "--payload", payloadFile(next)])
    assert.equal(result.status, 0, result.stderr)
    const value = envelope(result)
    assert.equal(value.ok, true)
    assert.equal(value.action, "updated")
    assert.deepEqual(configJson(repo), next)
    assert.equal(statSync(join(repo, "codeops", "codeops.json")).mode & 0o777, 0o640)
    assert.deepEqual(readdirSync(join(repo, "codeops")).sort(), [".codeops.yml", "codeops.json"])

    const original = configText(repo)
    const invalidPayload = payloadFile(configSection({ mode: "loose" }))
    const rejected = run(repo, ["write-config", "--root", ".", "--payload", invalidPayload])
    assert.equal(rejected.status, 1)
    assert.equal(envelope(rejected).ok, false)
    assert.equal(configText(repo), original)
  })

  it("ST-15 — --create refuses an existing config and an invalid existing file is preserved", () => {
    const repo = gitRepo({ config: configSection(), marker: true })
    const original = configText(repo)
    const fresh = payloadFile(configSection({ metrics: { enabled: true } }))
    const create = run(repo, ["write-config", "--root", ".", "--payload", fresh, "--create"])
    assert.equal(create.status, 1)
    assert.match(envelope(create).errors.join(" "), /exists/)
    assert.equal(configText(repo), original)

    const invalidRepo = gitRepo({ config: configSection({ mode: "loose" }), marker: true })
    const invalidOriginal = configText(invalidRepo)
    const replace = run(invalidRepo, ["write-config", "--root", ".", "--payload", fresh])
    assert.equal(replace.status, 1)
    assert.match(envelope(replace).errors.join(" "), /mode/)
    assert.equal(configText(invalidRepo), invalidOriginal)
  })
})

describe("codeops_config.py consent", () => {
  /**
   * Build the consent commands for one repository identity.
   *
   * @param {string} dataDir - Value for `$CODEOPS_DATA_DIR`.
   * @param {string} [host] - Host spelling.
   * @returns {{ env: NodeJS.ProcessEnv, args: string[] }} The environment and base arguments.
   */
  function consent(dataDir, host = "github.com") {
    return {
      env: { CODEOPS_DATA_DIR: dataDir },
      args: ["consent", "get", "--root", ".", "--host", host, "--owner", "acme", "--name", "shop"],
    }
  }

  it("ST-16 — starts absent, stores a true value at 0600, and removes it on false", () => {
    const repo = gitRepo({ config: configSection() })
    const dataDir = tempDir("codeops-consent-data-")
    const base = consent(dataDir)

    const missing = run(repo, base.args, base.env)
    assert.equal(missing.status, 0, missing.stderr)
    assert.deepEqual(envelope(missing), { ok: true, value: false, key: "github.com/acme/shop" })
    assert.equal(existsSync(join(dataDir, "repo", "auto-create.json")), false)

    const setTrue = run(repo, ["consent", "set", ...base.args.slice(2), "--value", "true"], base.env)
    assert.equal(setTrue.status, 0, setTrue.stderr)
    assert.deepEqual(envelope(setTrue), { ok: true, value: true, key: "github.com/acme/shop" })
    const file = join(dataDir, "repo", "auto-create.json")
    assert.equal(statSync(file).mode & 0o777, 0o600)
    assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), {
      version: 1,
      autoCreate: { "github.com/acme/shop": true },
    })

    const setFalse = run(repo, ["consent", "set", ...base.args.slice(2), "--value", "false"], base.env)
    assert.equal(setFalse.status, 0, setFalse.stderr)
    assert.equal(envelope(setFalse).value, false)
    assert.equal(existsSync(file), true)
    assert.deepEqual(JSON.parse(readFileSync(file, "utf8")).autoCreate, {})
  })

  it("ST-16 — normalizes the host spelling in the key", () => {
    const repo = gitRepo({ config: configSection() })
    for (const host of ["GitHub.COM", "www.github.com"]) {
      const dataDir = tempDir("codeops-consent-data-")
      const base = consent(dataDir, host)
      const result = run(repo, base.args, base.env)
      assert.equal(result.status, 0, result.stderr)
      assert.equal(envelope(result).key, "github.com/acme/shop", host)
    }
  })

  it("ST-16 — never reads a malformed or non-boolean value as consent", () => {
    const repo = gitRepo({ config: configSection() })
    const dataDir = tempDir("codeops-consent-data-")
    const file = join(dataDir, "repo", "auto-create.json")
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
    const base = consent(dataDir)
    for (const stored of ['"true"', "1", "null", '"false"']) {
      writeFileSync(
        file,
        `{"version": 1, "autoCreate": {"github.com/acme/shop": ${stored}}}\n`,
        "utf8",
      )
      const result = run(repo, base.args, base.env)
      assert.equal(result.status, 1, stored)
      assert.equal(envelope(result).ok, false)
      assert.equal(envelope(result).value, undefined)
    }
  })

  it("ST-16 — rejects a non-integer version and a malformed file, and set refuses it", () => {
    const repo = gitRepo({ config: configSection() })
    const dataDir = tempDir("codeops-consent-data-")
    const file = join(dataDir, "repo", "auto-create.json")
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
    const base = consent(dataDir)

    writeFileSync(file, '{"version": true, "autoCreate": {"github.com/acme/shop": true}}\n', "utf8")
    const wrongVersion = run(repo, base.args, base.env)
    assert.equal(wrongVersion.status, 1)
    assert.equal(envelope(wrongVersion).ok, false)

    writeFileSync(file, "{not json\n", "utf8")
    const malformed = run(repo, base.args, base.env)
    assert.equal(malformed.status, 1)
    assert.equal(envelope(malformed).ok, false)
    const refused = run(repo, ["consent", "set", ...base.args.slice(2), "--value", "true"], base.env)
    assert.equal(refused.status, 1)
    assert.match(envelope(refused).errors.join(" "), /malformed/)
    assert.equal(readFileSync(file, "utf8"), "{not json\n")
  })

  it("ST-16 — refuses a data directory inside the project root, including from a subdirectory", () => {
    const repo = gitRepo({ config: configSection() })
    const base = consent(".")
    const get = run(repo, base.args, base.env)
    assert.equal(get.status, 1)
    assert.equal(envelope(get).ok, false)

    mkdirSync(join(repo, "nested"))
    const fromSubdirectory = run(join(repo, "nested"), base.args, base.env)
    assert.equal(fromSubdirectory.status, 1)
    assert.equal(envelope(fromSubdirectory).ok, false)
    assert.equal(existsSync(join(repo, "repo")), false)
  })

  it("ST-16 — refuses a consent file that resolves into the repository", () => {
    const outer = tempDir("codeops-consent-outer-")
    const repo = join(outer, "repo")
    mkdirSync(repo)
    const init = spawnSync("git", ["init", "--quiet"], { cwd: repo, encoding: "utf8" })
    assert.equal(init.status, 0, init.stderr)
    const base = {
      env: { CODEOPS_DATA_DIR: outer },
      args: ["consent", "get", "--root", ".", "--host", "github.com", "--owner", "acme", "--name", "shop"],
    }
    const get = run(repo, base.args, base.env)
    assert.equal(get.status, 1)
    assert.equal(envelope(get).ok, false)
    const set = run(repo, ["consent", "set", ...base.args.slice(2), "--value", "true"], base.env)
    assert.equal(set.status, 1)
    assert.equal(envelope(set).ok, false)
    assert.equal(existsSync(join(repo, "auto-create.json")), false)
  })

  it("ST-16 — rejects a repository identity that cannot name a real repository", () => {
    const repo = gitRepo({ config: configSection() })
    const dataDir = tempDir("codeops-consent-data-")
    for (const [owner, name] of [["..", "shop"], ["acme", ".."], ["-x", "shop"]]) {
      const result = run(
        repo,
        ["consent", "get", "--root", ".", "--host", "github.com", `--owner=${owner}`, `--name=${name}`],
        { CODEOPS_DATA_DIR: dataDir },
      )
      assert.equal(result.status, 1, `${owner}/${name}`)
      assert.equal(envelope(result).ok, false)
    }
  })
})
