/**
 * Specification tests for `scripts/codeops_repo.py`.
 *
 * The cases drive the real script through its command line against fake `gh`
 * and `git` executables placed first on `PATH`. The fakes answer from canned
 * state and record every argument list, so each assertion covers only the
 * observable envelope, exit status, and filesystem effects the adapter
 * promises. No case contacts GitHub.
 *
 * This is the specification oracle: a failing case means the adapter is
 * wrong, never the test.
 *
 * @module codeops_repo.spec.test
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { after, describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const SCRIPT = join(ROOT, "scripts", "codeops_repo.py")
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
  const dir = mkdtempSync(join(TMP_BASE, prefix))
  fixtures.push(dir)
  return dir
}

/**
 * Create a fixture repository directory.
 *
 * The directory is not a real Git checkout: the fake `git` answers the
 * repository questions the adapter asks, including the top-level path.
 *
 * @param {object} [options] - Fixture options.
 * @param {Record<string, string>} [options.remotes] - Remote name to URL.
 * @param {string} [options.branch] - Current branch name.
 * @param {object|null} [options.config] - `codeops/codeops.json` content.
 * @param {Record<string, string>} [options.gitConfig] - Fake `git config` values.
 * @param {Record<string, string>} [options.files] - Extra repository files.
 * @returns {{repo: string, gitState: object}}
 */
function makeRepo({ remotes = {}, branch = "main", config = null, gitConfig = {}, files = {} } = {}) {
  const repo = tempDir("codeops-repo-spec-")
  if (config !== null) {
    mkdirSync(join(repo, "codeops"), { recursive: true })
    writeFileSync(join(repo, "codeops", "codeops.json"), JSON.stringify(config, null, 2), "utf8")
  }
  for (const [path, content] of Object.entries(files)) {
    const full = join(repo, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content, "utf8")
  }
  return {
    repo,
    gitState: { toplevel: repo, branch, remotes, config: gitConfig },
  }
}

/**
 * Build the fake `gh` and `git` executables for one fixture.
 *
 * @param {object} options - Fake state.
 * @param {object} options.gitState - Answers for the fake `git`.
 * @param {object} [options.ghState] - Answers for the fake `gh`.
 * @param {boolean} [options.noGh] - Install only the fake `git`.
 * @returns {{bin: string, env: NodeJS.ProcessEnv, ghLog: () => object[], gitLog: () => object[]}}
 */
function makeBin({ gitState, ghState, noGh = false }) {
  const bin = tempDir("codeops-repo-bin-")
  const env = {
    FAKE_GIT_STATE: join(bin, "git-state.json"),
    FAKE_GIT_LOG: join(bin, "git.log"),
    GH_HOST: "",
    GH_REPO: "",
  }
  writeFileSync(env.FAKE_GIT_STATE, JSON.stringify(gitState), "utf8")
  writeFileSync(join(bin, "git"), fakeGitSource(), "utf8")
  chmodSync(join(bin, "git"), 0o755)
  if (!noGh) {
    env.FAKE_GH_STATE = join(bin, "gh-state.json")
    env.FAKE_GH_LOG = join(bin, "gh.log")
    env.FAKE_GH_COUNTER = join(bin, "gh.counter")
    writeFileSync(env.FAKE_GH_STATE, JSON.stringify({ version: "2.103.0", signedIn: true, ...ghState }), "utf8")
    writeFileSync(join(bin, "gh"), fakeGhSource(), "utf8")
    chmodSync(join(bin, "gh"), 0o755)
  }
  return {
    bin,
    env,
    ghLog: () => readJsonLines(env.FAKE_GH_LOG),
    gitLog: () => readJsonLines(env.FAKE_GIT_LOG),
  }
}

/**
 * Read a JSON-lines log, returning an empty list when it does not exist.
 *
 * @param {string} path - Log path.
 * @returns {object[]} Parsed records.
 */
function readJsonLines(path) {
  if (!existsSync(path)) return []
  return readFileSync(path, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
}

/**
 * Run the adapter once.
 *
 * @param {{repo: string, gitState: object}} fixture - Repository fixture.
 * @param {{bin: string, env: NodeJS.ProcessEnv}} bin - Fake executable directory.
 * @param {string[]} args - Adapter arguments.
 * @param {object} [options] - Run options.
 * @param {string} [options.cwd] - Working directory; defaults to the repository.
 * @param {boolean} [options.noGh] - Run with only the fake `git` on `PATH`.
 * @returns {{status: number, stdout: string, stderr: string, json: () => any}}
 */
function run(fixture, bin, args, { cwd, noGh = false } = {}) {
  const path = noGh ? bin.bin : `${bin.bin}:${process.env.PATH}`
  const result = spawnSync(PYTHON, [SCRIPT, ...args], {
    cwd: cwd || fixture.repo,
    encoding: "utf8",
    input: "",
    timeout: 30000,
    env: { ...process.env, ...bin.env, PATH: path },
  })
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
    json: () => JSON.parse(result.stdout),
  }
}

/** Minimal configuration that satisfies the committed schema. */
function validConfig(extra = {}) {
  return { schema: 1, mode: "strict", artifacts: { layout: "flat", root: "." }, ...extra }
}

/** Repository metadata used by the visibility and permission checks. */
function metadata(visibility = "private", permissions = { pull: true, push: true, triage: true }) {
  return { visibility, permissions }
}

/** A successful fake `gh api` response carrying JSON. */
function ok(json) {
  return { json }
}

/** A failed fake `gh api` response. */
function fail(stderr, exit = 1) {
  return { stderr, exit }
}

/**
 * Standard fake `gh` state for a two-remote GitHub fixture.
 *
 * @param {object} [responses] - Extra API responses keyed by method and path.
 * @returns {object} Fake `gh` state.
 */
function githubGh(responses = {}) {
  return {
    version: "2.103.0",
    signedIn: true,
    responses: {
      "api:GET /repos/org/proj": ok(metadata()),
      "api:GET /repos/org/proj/issues": ok([]),
      ...responses,
    },
  }
}

/** The standard two-remote fixture used by most cases. */
function forkFixture(options = {}) {
  return makeRepo({
    remotes: {
      origin: "git@github.com:me/fork.git",
      upstream: "https://github.com/org/proj.git",
    },
    config: validConfig(),
    ...options,
  })
}

/**
 * Source of the fake `git` executable.
 *
 * It answers only the read-only questions the adapter asks and records each
 * argument list. Any other invocation fails like a missing repository.
 *
 * @returns {string} Python source with an absolute interpreter line.
 */
function fakeGitSource() {
  return `#!${PYTHON}
import json, os, sys

state = json.load(open(os.environ["FAKE_GIT_STATE"]))
log = os.environ.get("FAKE_GIT_LOG")
if log:
    with open(log, "a", encoding="utf-8") as handle:
        handle.write(json.dumps({"argv": sys.argv[1:]}) + "\\n")

argv = sys.argv[1:]

def out(text):
    sys.stdout.write(text)
    sys.exit(0)

if state.get("outside"):
    sys.stderr.write("fatal: not a git repository\\n")
    sys.exit(128)
if argv[:2] == ["rev-parse", "--show-toplevel"]:
    out(state["toplevel"] + "\\n")
if argv[:2] == ["rev-parse", "--abbrev-ref"]:
    out(state.get("branch", "main") + "\\n")
if argv[:1] == ["remote"] and argv[1:2] == ["-v"]:
    lines = []
    for name, url in state.get("remotes", {}).items():
        lines.append(name + "\\t" + url + " (fetch)")
        lines.append(name + "\\t" + url + " (push)")
    out("\\n".join(lines) + ("\\n" if lines else ""))
if argv[:2] == ["remote", "get-url"] and len(argv) == 3:
    url = state.get("remotes", {}).get(argv[2])
    if url is None:
        sys.stderr.write("error: No such remote '" + argv[2] + "'\\n")
        sys.exit(2)
    out(url + "\\n")
if argv[:2] == ["config", "--get"] and len(argv) == 3:
    value = state.get("config", {}).get(argv[2])
    if value is None:
        sys.exit(1)
    out(value + "\\n")
sys.stderr.write("fake git: unsupported " + " ".join(argv) + "\\n")
sys.exit(1)
`
}

/**
 * Source of the fake `gh` executable.
 *
 * Responses are resolved by `api:<METHOD> <path>` (query-insensitive fallback)
 * or by `<group> <subcommand>`. A list value is consumed by call count so a
 * case can model a retry sequence.
 *
 * @returns {string} Python source with an absolute interpreter line.
 */
function fakeGhSource() {
  return `#!${PYTHON}
import json, os, sys, time

state = json.load(open(os.environ["FAKE_GH_STATE"]))
log = os.environ.get("FAKE_GH_LOG")
counter_path = os.environ.get("FAKE_GH_COUNTER")
stdin_text = ""
try:
    stdin_text = sys.stdin.read()
except Exception:
    stdin_text = ""
argv = sys.argv[1:]

def record(key):
    if log:
        with open(log, "a", encoding="utf-8") as handle:
            handle.write(json.dumps({"argv": argv, "stdin": stdin_text, "key": key}) + "\\n")

def value_args(argv):
    result = []
    skip = False
    for index, item in enumerate(argv):
        if skip:
            skip = False
            continue
        if item in ("--method", "-X", "--hostname", "--jq", "--input", "-f", "-F", "--repo", "-R"):
            skip = True
            continue
        if item.startswith("-"):
            continue
        result.append(item)
    return result

def api_key(argv):
    method = "GET"
    path = None
    index = 0
    while index < len(argv):
        item = argv[index]
        if item in ("--method", "-X"):
            method = argv[index + 1]
            index += 2
            continue
        if item.startswith("-"):
            index += 2 if item in ("--hostname", "--input", "-f", "-F", "--jq") else 1
            continue
        if path is None:
            path = item
        index += 1
    return method.upper(), path or ""

def key_for(argv):
    if argv[:1] == ["--version"]:
        return "--version"
    if argv[:2] == ["auth", "status"]:
        return "auth status"
    if argv[:1] == ["api"]:
        method, path = api_key(argv[1:])
        return "api:" + method + " " + path
    if argv[:1] in (["issue"], ["label"]):
        return argv[0] + " " + (argv[1] if len(argv) > 1 else "")
    return " ".join(argv)

key = key_for(argv)
responses = state.get("responses", {})
base = key.split("?", 1)[0] if key.startswith("api:") else key
chosen_key = base if base in responses else key
value = responses.get(chosen_key)
if value is None:
    value = responses.get(key)
if value is None and key.startswith("api:"):
    method, path = api_key(argv[1:])
    base = "api:" + method + " " + path.split("?", 1)[0]
    value = responses.get(base)
    chosen_key = base
if value is None and argv[:1] == ["auth"]:
    value = {"exit": 0 if state.get("signedIn", True) else 1,
             "stderr": "" if state.get("signedIn", True) else "You are not logged into any GitHub hosts."}
if value is None and argv[:1] == ["--version"]:
    version = state.get("version", "2.103.0")
    record(key)
    sys.stdout.write("gh version " + version + " (2026-01-01)\\n")
    sys.exit(0)
if value is None and argv[:1] == ["issue"] and argv[1:2] == ["create"]:
    record(key)
    sys.stdout.write("https://github.com/org/proj/issues/101\\n")
    sys.exit(0)
if value is None and argv[:1] == ["issue"] and argv[1:2] == ["comment"]:
    record(key)
    sys.stdout.write("https://github.com/org/proj/issues/7#issuecomment-1\\n")
    sys.exit(0)
if value is None and argv[:1] == ["issue"]:
    record(key)
    sys.exit(0)
if value is None and argv[:1] == ["label"]:
    record(key)
    sys.stdout.write("[]\\n")
    sys.exit(0)
if value is None:
    record(key)
    sys.stderr.write("gh: Not Found (HTTP 404)\\n")
    sys.exit(1)

counter = {}
if counter_path and os.path.exists(counter_path):
    try:
        counter = json.load(open(counter_path))
    except Exception:
        counter = {}
index = counter.get(chosen_key, 0)
counter[chosen_key] = index + 1
if counter_path:
    with open(counter_path, "w", encoding="utf-8") as handle:
        json.dump(counter, handle)

if isinstance(value, list):
    value = value[min(index, len(value) - 1)]
record(chosen_key)
if value.get("delay"):
    time.sleep(value["delay"])
if value.get("json") is not None:
    sys.stdout.write(json.dumps(value["json"]))
else:
    sys.stdout.write(value.get("stdout", ""))
if value.get("stderr"):
    sys.stderr.write(value["stderr"])
sys.exit(int(value.get("exit", 0)))
`
}

/**
 * Parse the single JSON object printed by a successful run.
 *
 * @param {{status: number, stdout: string, json: () => any}} result - Run result.
 * @returns {any} Parsed envelope.
 */
function envelope(result) {
  assert.equal(result.status === 2, false, `unexpected usage error: ${result.stderr}`)
  return result.json()
}

/** Assert that a text does not contain a secret. */
function assertNoSecret(text, secret) {
  assert.equal(text.includes(secret), false, `output leaked ${secret}`)
}

describe("envelope, exit codes, and usage", () => {
  it("should print exactly the five envelope keys on success and on error", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const okResult = run(fixture, bin, ["detect"])
    assert.equal(okResult.status, 0)
    const success = okResult.json()
    assert.deepEqual(Object.keys(success).sort(), ["error", "ok", "provider", "result", "warnings"])
    assert.equal(success.ok, true)
    assert.equal(success.error, null)

    const failed = run(fixture, bin, ["issue", "get", "999"])
    assert.equal(failed.status, 1)
    const error = failed.json()
    assert.deepEqual(Object.keys(error).sort(), ["error", "ok", "provider", "result", "warnings"])
    assert.equal(error.ok, false)
    assert.equal(error.error.code, "not-found")
    assert.equal(typeof error.error.message, "string")
  })

  it("should reject a usage error with exit 2, argparse stderr, and no JSON", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["issue", "get"])
    assert.equal(result.status, 2)
    assert.equal(result.stdout, "")
    assert.match(result.stderr, /usage:/)
  })

  it("should reject a command outside a git repository as invalid input", () => {
    const outside = tempDir("codeops-repo-outside-")
    const fixture = { repo: outside, gitState: { outside: true } }
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["detect"], { cwd: outside })
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
  })
})

describe("provider and repository detection", () => {
  it("should resolve the issue repository from upstream and the push repository from origin", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const detected = run(fixture, bin, ["detect"]).json()
    assert.equal(detected.provider, "github")
    assert.equal(detected.result.host, "github.com")
    assert.equal(detected.result.issueRepository, "org/proj")
    assert.equal(detected.result.pushRepository, "me/fork")
    assert.equal(detected.result.signedIn, true)

    const ref = run(fixture, bin, ["issue", "ref", "12"]).json()
    assert.equal(ref.result.ref, "org/proj#12")
  })

  it("should return a bare reference when the issue and push repositories are the same", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: validConfig(),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const ref = run(fixture, bin, ["issue", "ref", "12"]).json()
    assert.equal(ref.result.ref, "#12")
  })

  it("should report Azure diagnostics but skip provider-requiring commands", () => {
    const fixture = makeRepo({
      remotes: { origin: "https://dev.azure.com/acme/Shop/_git/web" },
      config: validConfig(),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const detected = run(fixture, bin, ["detect"])
    assert.equal(detected.status, 0)
    assert.equal(detected.json().provider, "azure")
    assert.match(detected.json().warnings.join("\n"), /4\.1\.0/)

    const command = run(fixture, bin, ["issue", "get", "1"])
    assert.equal(command.status, 3)
    assert.equal(command.json().error.code, "unsupported-host")
    assert.match(command.json().warnings.join("\n"), /4\.1\.0/)

    const doctor = run(fixture, bin, ["doctor"])
    assert.equal(doctor.status, 0)
    assert.equal(doctor.json().ok, true)
  })

  it("should report an unknown host as no provider without failing diagnostics", () => {
    const fixture = makeRepo({
      remotes: { origin: "https://gitlab.com/org/proj.git" },
      config: validConfig(),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const detected = run(fixture, bin, ["detect"])
    assert.equal(detected.status, 0)
    assert.equal(detected.json().provider, null)
    assert.equal(detected.json().result.issueRepository, "org/proj")

    const command = run(fixture, bin, ["issue", "get", "1"])
    assert.equal(command.status, 3)
    assert.equal(command.json().error.code, "no-provider")
  })

  it("should keep a configured enterprise host pinned on every API call", () => {
    const fixture = makeRepo({
      remotes: { origin: "git@ghe.acme.test:org/proj.git" },
      config: validConfig({ repo: { provider: "github", host: "ghe.acme.test", enabled: true } }),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const detected = run(fixture, bin, ["detect"]).json()
    assert.equal(detected.provider, "github")
    assert.equal(detected.result.host, "ghe.acme.test")
    assert.equal(detected.result.issueRepository, "org/proj")

    const apiCalls = bin.ghLog().filter((entry) => entry.argv[0] === "api")
    assert.ok(apiCalls.length > 0)
    for (const call of apiCalls) {
      const index = call.argv.indexOf("--hostname")
      assert.ok(index >= 0, "api call lacks --hostname")
      assert.equal(call.argv[index + 1], "ghe.acme.test")
    }
  })

  it("should reject a provider mismatch and a missing configured remote", () => {
    const mismatch = makeRepo({
      remotes: { origin: "https://dev.azure.com/acme/Shop/_git/web" },
      config: validConfig({ repo: { provider: "github", host: "github.com" } }),
    })
    const mismatchBin = makeBin({ gitState: mismatch.gitState, ghState: githubGh() })
    const mismatchResult = run(mismatch, mismatchBin, ["issue", "get", "1"])
    assert.equal(mismatchResult.status, 1)
    assert.equal(mismatchResult.json().error.code, "invalid-input")

    const missing = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: validConfig({ repo: { remote: "nope" } }),
    })
    const missingBin = makeBin({ gitState: missing.gitState, ghState: githubGh() })
    const missingResult = run(missing, missingBin, ["issue", "get", "1"])
    assert.equal(missingResult.status, 1)
    assert.equal(missingResult.json().error.code, "invalid-input")
  })

  it("should take the push repository from the branch push remote", () => {
    const fixture = makeRepo({
      remotes: {
        origin: "git@github.com:me/fork.git",
        upstream: "https://github.com/org/proj.git",
      },
      config: validConfig(),
      gitConfig: { "branch.main.pushRemote": "upstream" },
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const detected = run(fixture, bin, ["detect"]).json()
    assert.equal(detected.result.issueRepository, "org/proj")
    assert.equal(detected.result.pushRepository, "org/proj")
  })

  it("should read visibility from the issue repository", () => {
    const cases = [
      ["public", "https://github.com/org/pub.git", "org/pub"],
      ["private", "https://github.com/org/priv.git", "org/priv"],
      ["internal", "https://github.com/org/int.git", "org/int"],
    ]
    for (const [visibility, origin, name] of cases) {
      const fixture = makeRepo({ remotes: { origin }, config: validConfig() })
      const bin = makeBin({
        gitState: fixture.gitState,
        ghState: {
          version: "2.103.0",
          signedIn: true,
          responses: {
            [`api:GET /repos/${name}`]: ok(metadata(visibility)),
          },
        },
      })
      const detected = run(fixture, bin, ["detect"]).json()
      assert.equal(detected.result.visibility, visibility)
    }
  })
})

describe("CLI presence, sign-in, and activation", () => {
  it("should warn about a missing CLI on detect and skip a provider-requiring command", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, noGh: true })
    const detected = run(fixture, bin, ["detect"], { noGh: true })
    assert.equal(detected.status, 0)
    const body = detected.json()
    assert.equal(body.result.signedIn, false)
    assert.equal(body.result.cli, null)
    assert.equal(body.result.visibility, null)
    assert.match(body.warnings.join("\n"), /cli-missing/)

    const command = run(fixture, bin, ["issue", "create", "--payload", join(fixture.repo, "issue.json")], {
      noGh: true,
    })
    assert.equal(command.status, 3)
    assert.equal(command.json().error.code, "cli-missing")
  })

  it("should skip a provider-requiring command when the CLI is not signed in", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: { version: "2.103.0", signedIn: false, responses: {} },
    })
    const payload = join(fixture.repo, "issue.json")
    writeFileSync(payload, JSON.stringify({ title: "T", body: "B", kind: "bug" }), "utf8")
    const command = run(fixture, bin, ["issue", "create", "--payload", payload])
    assert.equal(command.status, 3)
    assert.equal(command.json().error.code, "not-authenticated")
    assert.equal(bin.ghLog().filter((entry) => entry.argv[1] === "create").length, 0)
  })

  it("should gate capture and pipeline commands on the repo configuration", () => {
    const disabled = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: validConfig({ repo: { enabled: false } }),
    })
    const disabledBin = makeBin({ gitState: disabled.gitState, ghState: githubGh() })
    const payload = join(disabled.repo, "issue.json")
    writeFileSync(payload, JSON.stringify({ title: "T", body: "B", kind: "bug" }), "utf8")

    const capture = run(disabled, disabledBin, ["issue", "create", "--payload", payload, "--capture"])
    assert.equal(capture.status, 3)
    assert.equal(capture.json().error.code, "no-provider")
    assert.match(capture.json().warnings.join("\n"), /setup-repo/)

    const explicit = run(disabled, disabledBin, ["issue", "create", "--payload", payload])
    assert.notEqual(explicit.status, 3)
    assert.notEqual(explicit.json().error && explicit.json().error.code, "no-provider")

    const absent = makeRepo({ remotes: { origin: "git@github.com:org/proj.git" }, config: null })
    const absentBin = makeBin({ gitState: absent.gitState, ghState: githubGh() })
    const absentCapture = run(absent, absentBin, ["issue", "create", "--payload", payload, "--capture"])
    assert.equal(absentCapture.status, 3)
    assert.equal(absentCapture.json().error.code, "no-provider")

    assert.equal(run(absent, absentBin, ["detect"]).status, 0)
    assert.equal(run(absent, absentBin, ["doctor"]).status, 0)
  })
})

describe("payload transport and roots", () => {
  it("should accept --root before and after the subcommand", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const before = run(fixture, bin, ["--root", fixture.repo, "detect"], { cwd: dirname(fixture.repo) })
    assert.equal(before.status, 0)
    const after = run(fixture, bin, ["detect", "--root", fixture.repo], { cwd: dirname(fixture.repo) })
    assert.equal(after.status, 0)
    assert.deepEqual(before.json().result, after.json().result)
  })

  it("should reject an unknown top-level payload field", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const payload = join(fixture.repo, "issue.json")
    writeFileSync(payload, JSON.stringify({ title: "T", body: "B", kind: "bug", surprise: true }), "utf8")
    const result = run(fixture, bin, ["issue", "create", "--payload", payload])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "invalid-input")
    assert.equal(bin.ghLog().filter((entry) => entry.argv[1] === "create").length, 0)
  })
})

describe("doctor", () => {
  it("should report the ordered checks and warn for a non-schema repo section", () => {
    const fixture = forkFixture({ config: validConfig({ repo: { enabled: true } }) })
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/rules/branches/main": ok([]),
      }),
    })
    const result = run(fixture, bin, ["doctor"])
    assert.equal(result.status, 0)
    const body = result.json()
    assert.equal(body.ok, true)
    const names = body.result.checks.map((check) => check.name)
    assert.deepEqual(names, [
      "cli-present",
      "cli-version",
      "signed-in",
      "provider-supported",
      "issue-repository",
      "push-repository",
      "visibility",
      "issue-permission",
      "sub-issues",
      "pin",
      "branch-rules",
      "repo-config",
    ])
    const config = body.result.checks.find((check) => check.name === "repo-config")
    assert.equal(config.status, "warn")
    assert.match(config.detail, /repo/)
  })

  it("should warn for a missing configuration file and fail an invalid one", () => {
    const missing = makeRepo({ remotes: { origin: "git@github.com:org/proj.git" }, config: null })
    const missingBin = makeBin({ gitState: missing.gitState, ghState: githubGh() })
    const missingBody = run(missing, missingBin, ["doctor"]).json()
    const missingRow = missingBody.result.checks.find((check) => check.name === "repo-config")
    assert.equal(missingRow.status, "warn")
    assert.match(missingRow.detail, /config-missing/)

    const invalid = makeRepo({
      remotes: { origin: "git@github.com:org/proj.git" },
      config: { schema: 1, mode: "wild", artifacts: { layout: "flat", root: "." } },
    })
    const invalidBin = makeBin({ gitState: invalid.gitState, ghState: githubGh() })
    const invalidResult = run(invalid, invalidBin, ["doctor"])
    assert.equal(invalidResult.status, 0)
    const invalidRow = invalidResult.json().result.checks.find((check) => check.name === "repo-config")
    assert.equal(invalidRow.status, "fail")
    assert.match(invalidRow.detail, /mode/)
  })

  it("should fail the CLI check when gh is absent", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, noGh: true })
    const body = run(fixture, bin, ["doctor"], { noGh: true }).json()
    const row = body.result.checks.find((check) => check.name === "cli-present")
    assert.equal(row.status, "fail")
  })

  it("should keep the JSON envelope and add a pre-rendered table with --format table", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const result = run(fixture, bin, ["doctor", "--format", "table"])
    assert.equal(result.status, 0)
    const body = result.json()
    assert.equal(body.ok, true)
    assert.ok(Array.isArray(body.result.checks))
    assert.match(body.result.table, /^Check \| Status \| Detail/)
    assert.equal(body.result.table.split("\n").length, body.result.checks.length + 2)
  })
})

describe("rate limits and credential stripping", () => {
  it("should retry a rate-limited read twice and then succeed", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": [
          fail("gh: HTTP 429: Too Many Requests (https://api.github.com/repos/org/proj/issues)"),
          fail("gh: HTTP 429: Too Many Requests (https://api.github.com/repos/org/proj/issues)"),
          ok([]),
        ],
      }),
    })
    const result = run(fixture, bin, ["--test-clock", "issue", "list"])
    assert.equal(result.status, 0)
    assert.equal(result.json().ok, true)
    const calls = bin.ghLog().filter((entry) => entry.key === "api:GET /repos/org/proj/issues")
    assert.equal(calls.length, 3)
  })

  it("should stop after two retries and report a rate limit", () => {
    const fixture = forkFixture()
    const bin = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": fail("gh: HTTP 429: Too Many Requests"),
      }),
    })
    const result = run(fixture, bin, ["--test-clock", "issue", "list"])
    assert.equal(result.status, 1)
    assert.equal(result.json().error.code, "rate-limited")
  })

  it("should retry a rate-limit 403 but never retry a permission or SAML 403", () => {
    const retried = forkFixture()
    const retriedBin = makeBin({
      gitState: retried.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": [
          fail("gh: HTTP 403: rate limit exceeded"),
          ok([]),
        ],
      }),
    })
    const retriedResult = run(retried, retriedBin, ["--test-clock", "issue", "list"])
    assert.equal(retriedResult.status, 0)

    for (const stderr of ["gh: HTTP 403: Resource not accessible", "gh: HTTP 403: SAML enforcement required"]) {
      const fixture = forkFixture()
      const bin = makeBin({
        gitState: fixture.gitState,
        ghState: githubGh({ "api:GET /repos/org/proj/issues": fail(stderr) }),
      })
      const result = run(fixture, bin, ["issue", "list"])
      assert.equal(result.status, 1)
      assert.equal(result.json().error.code, "permission-denied")
      assert.equal(bin.ghLog().filter((entry) => entry.key === "api:GET /repos/org/proj/issues").length, 1)
    }
  })

  it("should strip URL credentials from detection and from passed-through errors", () => {
    const fixture = makeRepo({
      remotes: { origin: "https://alice:s3cret@github.com/org/proj.git" },
      config: validConfig(),
    })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const detected = run(fixture, bin, ["detect"])
    assertNoSecret(detected.stdout, "s3cret")
    assert.equal(detected.json().result.issueRepository, "org/proj")

    const failing = makeBin({
      gitState: fixture.gitState,
      ghState: githubGh({
        "api:GET /repos/org/proj/issues": fail(
          "gh: failed to reach https://alice:s3cret@github.com/org/proj.git",
        ),
      }),
    })
    const failed = run(fixture, failing, ["issue", "list"])
    assert.equal(failed.status, 1)
    assertNoSecret(failed.stdout, "s3cret")
    assertNoSecret(failed.stderr, "s3cret")
  })
})

describe("scrubbing", () => {
  /**
   * Write a scrub payload file and run the scrub command.
   *
   * @param {object} fixture - Repository fixture.
   * @param {object} bin - Fake executable directory.
   * @param {any} payload - JSON payload.
   * @returns {any} Parsed envelope.
   */
  function scrub(fixture, bin, payload) {
    const file = join(fixture.repo, `scrub-${Math.random().toString(16).slice(2)}.json`)
    writeFileSync(file, JSON.stringify(payload), "utf8")
    return run(fixture, bin, ["scrub", "--payload", file]).json()
  }

  it("should redact every published credential type and rewrite a home path", () => {
    const fixture = forkFixture({ files: { "src/a.ts": "export const a = 1\n" } })
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const text = [
      "deploy token=abc123def456ghi789jkl012mno345pq",
      "ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
      "AKIAIOSFODNN7EXAMPLE",
      "ASIAIOSFODNN7EXAMPLE",
      "xoxb-123456789012-abcdefghij",
      "-----BEGIN RSA PRIVATE KEY-----",
      "MIIEowIBAAKCAQEA",
      "-----END RSA PRIVATE KEY-----",
      "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U",
      "/home/alice/repo/src/a.ts",
    ].join("\n")
    const body = scrub(fixture, bin, text)
    assert.equal(body.ok, true)
    assert.equal(body.result.scrubbed, true)
    for (const type of [
      "credential",
      "github-token",
      "aws-key",
      "slack-token",
      "private-key",
      "jwt",
    ]) {
      assert.match(body.result.payload, new RegExp(`\\[REDACTED:${type}\\]`))
    }
    assert.match(body.result.payload, /(^|\n)src\/a\.ts(\n|$)/)
    assert.equal(body.result.payload.includes("/home/alice"), false)
    assert.equal(body.result.payload.includes("abc123def456ghi789jkl012mno345pq"), false)
    const types = body.result.matches.map((match) => match.type)
    assert.equal(types.includes("path"), true)
    const pathMatch = body.result.matches.find((match) => match.type === "path")
    assert.equal(pathMatch.action, "rewritten")
    for (const match of body.result.matches) {
      assert.equal(typeof match.location, "string")
      assert.equal(Object.keys(match).sort().join(","), "action,location,type")
    }
  })

  it("should leave digests, references, URLs, and padded base64 unchanged", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const fingerprint = "<!-- codeops:fp=v1:0123456789abcdef -->"
    const safe = [
      "0123456789abcdef0123456789abcdef01234567",
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      "#42",
      fingerprint,
      "123e4567-e89b-12d3-a456-426614174000",
      "https://github.com/org/proj/issues/7",
      "c2VjcmV0LWZpeHR1cmU=",
    ].join("\n")
    const body = scrub(fixture, bin, safe)
    assert.equal(body.result.scrubbed, false)
    assert.equal(body.result.payload, safe)

    const boundary = "Zx9Q2wEr7Ty1Up3As5Df7Gh9Jk2Lm4Np"
    const redacted = scrub(fixture, bin, boundary)
    assert.equal(redacted.result.scrubbed, true)
    assert.match(redacted.result.payload, /\[REDACTED:high-entropy\]/)
  })

  it("should report locations without values for an object payload", () => {
    const fixture = forkFixture()
    const bin = makeBin({ gitState: fixture.gitState, ghState: githubGh() })
    const body = scrub(fixture, bin, { body: "token=supersecretvalue1234567890" })
    assert.equal(body.result.scrubbed, true)
    const match = body.result.matches[0]
    assert.match(match.location, /^\/body:\d+-\d+$/)
    assert.equal(JSON.stringify(body.result).includes("supersecretvalue1234567890"), false)
  })
})
