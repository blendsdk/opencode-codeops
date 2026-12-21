/**
 * Shared fixtures for the `scripts/codeops_repo.py` specification suites.
 *
 * The suites drive the real adapter through its command line against fake `gh`
 * and `git` executables placed first on `PATH`. The fakes answer from canned
 * state and record every argument list. This module owns that harness and the
 * throwaway-directory cleanup; it is not a test suite, so `node --test` does
 * not run it directly.
 *
 * @module codeops_repo_fixtures
 */

import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { after } from "node:test"
import { fileURLToPath } from "node:url"

/** Repository root, resolved from this module's location. */
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
/** Absolute path of the provider adapter under test. */
export const SCRIPT = join(ROOT, "scripts", "codeops_repo.py")
/** Interpreter used to run the adapter and the fake executables. */
export const PYTHON = spawnSync("python3", ["-c", "import sys; print(sys.executable)"], {
  encoding: "utf8",
}).stdout.trim()

/** Directory under which fixture directories are created. */
const TMP_BASE = process.env.CODEOPS_TMPDIR || tmpdir()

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
export function tempDir(prefix) {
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
export function makeRepo({ remotes = {}, branch = "main", config = null, gitConfig = {}, files = {} } = {}) {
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
export function makeBin({ gitState, ghState, noGh = false }) {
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
 * @param {Record<string, string>} [options.env] - Extra environment variables.
 * @returns {{status: number, stdout: string, stderr: string, json: () => any}}
 * @throws {Error} The original spawn, timeout or output-capture error, before any partial JSON is parsed.
 */
export function run(fixture, bin, args, { cwd, noGh = false, env = {} } = {}) {
  const path = noGh ? bin.bin : `${bin.bin}:${process.env.PATH}`
  const result = spawnSync(PYTHON, [SCRIPT, ...args], {
    cwd: cwd || fixture.repo,
    encoding: "utf8",
    input: "",
    timeout: 30000,
    // Full pagination JSON exceeds Node's default 1 MiB; retain a bounded capture budget.
    maxBuffer: 4 * 1024 * 1024,
    env: { ...process.env, ...bin.env, ...env, PATH: path },
  })
  if (result.error) throw result.error
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
    json: () => JSON.parse(result.stdout),
  }
}

/**
 * Build a complete `repo` section, deep-merging overrides into the defaults.
 *
 * A partial override keeps every default label, so a case can change one field
 * without accidentally making the section invalid.
 *
 * @param {object} [partial] - Fields that replace the defaults.
 * @returns {object} A complete `repo` object.
 */
function repoSection(partial = {}) {
  const base = {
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
  }
  return {
    ...base,
    ...partial,
    labels: { ...base.labels, ...(partial.labels || {}) },
  }
}

/** Minimal configuration that satisfies the committed schema and enables integration. */
export function validConfig(extra = {}) {
  const { repo, ...rest } = extra
  return {
    schema: 1,
    mode: "strict",
    artifacts: { layout: "flat", root: "." },
    repo: repoSection(repo || {}),
    ...rest,
  }
}

/** Minimal valid configuration without a repo section. */
export function baseConfig() {
  return { schema: 1, mode: "strict", artifacts: { layout: "flat", root: "." } }
}

/** Repository metadata used by the visibility and permission checks. */
export function metadata(visibility = "private", permissions = { pull: true, push: true, triage: true }) {
  return { visibility, permissions, default_branch: "main" }
}

/** A successful fake `gh api` response carrying JSON. */
export function ok(json) {
  return { json }
}

/** A failed fake `gh api` response. */
export function fail(stderr, exit = 1) {
  return { stderr, exit }
}

/**
 * Standard fake `gh` state for a two-remote GitHub fixture.
 *
 * @param {object} [responses] - Extra API responses keyed by method and path.
 * @returns {object} Fake `gh` state.
 */
export function githubGh(responses = {}) {
  return {
    version: "2.103.0",
    signedIn: true,
    responses: {
      "api:GET /user": ok({ login: "alice" }),
      "api:GET /repos/org/proj": ok(metadata()),
      "api:GET /repos/org/proj/issues": ok([]),
      "api:GET /repos/org/proj/issues/101": ok(
        issueFixture({ number: 101, labels: [{ name: "bug" }, { name: "codeops" }] }),
      ),
      ...responses,
    },
  }
}

/** The standard two-remote fixture used by most cases. */
export function forkFixture(options = {}) {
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
if argv[:2] == ["rev-parse", "HEAD"]:
    head = state.get("head")
    if head is None:
        sys.exit(1)
    out(head + "\\n")
if argv[:1] == ["symbolic-ref"]:
    value = state.get("remoteHead")
    if value is None:
        sys.exit(1)
    out(value + "\\n")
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
import base64, json, os, sys, time

state = json.load(open(os.environ["FAKE_GH_STATE"]))
log = os.environ.get("FAKE_GH_LOG")
counter_path = os.environ.get("FAKE_GH_COUNTER")
stdin_text = ""
try:
    stdin_text = sys.stdin.read()
except Exception:
    stdin_text = ""
argv = sys.argv[1:]

def record(key, request=None):
    body_file = None
    if "--body-file" in argv:
        position = argv.index("--body-file")
        if position + 1 < len(argv):
            try:
                body_file = open(argv[position + 1], encoding="utf-8").read()
            except OSError:
                body_file = None
    if log:
        with open(log, "a", encoding="utf-8") as handle:
            handle.write(json.dumps({"argv": argv, "stdin": stdin_text, "key": key,
                                     "request": request or key, "bodyFile": body_file}) + "\\n")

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
    if argv[:2] == ["pr", "create"]:
        return "pr create"
    if argv[:1] == ["api"]:
        method, path = api_key(argv[1:])
        return "api:" + method + " " + path
    if argv[:1] in (["issue"], ["label"]):
        return argv[0] + " " + (argv[1] if len(argv) > 1 else "")
    return " ".join(argv)

key = key_for(argv)
responses = state.get("responses", {})
base = key.split("?", 1)[0] if key.startswith("api:") else key
chosen_key = key if key in responses else base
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
if value is None and argv[:2] == ["pr", "create"]:
    record(key)
    sys.stdout.write("https://github.com/org/proj/pull/42\\n")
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
record(chosen_key, key)
if value.get("delay"):
    time.sleep(value["delay"])
if value.get("base64") is not None:
    sys.stdout.buffer.write(base64.b64decode(value["base64"]))
elif value.get("json") is not None:
    sys.stdout.write(json.dumps(value["json"]))
else:
    sys.stdout.write(value.get("stdout", ""))
if value.get("stderr"):
    sys.stderr.write(value["stderr"])
sys.exit(int(value.get("exit", 0)))
`
}

/** Assert that a text does not contain a secret. */
export function assertNoSecret(text, secret) {
  assert.equal(text.includes(secret), false, `output leaked ${secret}`)
}

/**
 * Replace the fake `gh` state between two runs of one fixture.
 *
 * @param {{env: NodeJS.ProcessEnv}} bin - Fake executable directory.
 * @param {object} state - New fake `gh` state.
 */
export function setGhState(bin, state) {
  writeFileSync(bin.env.FAKE_GH_STATE, JSON.stringify({ version: "2.103.0", signedIn: true, ...state }), "utf8")
}

/** Write a payload file into the fixture repository and return its path. */
export function writePayload(fixture, name, payload) {
  const path = join(fixture.repo, name)
  writeFileSync(path, JSON.stringify(payload), "utf8")
  return path
}

/** Return the fingerprint of an issue identity, mirroring the published algorithm. */
export function fingerprint(kind, title, path) {
  const normalized = title
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
  const digest = createHash("sha256").update(`${kind}\n${normalized}\n${path || "-"}`).digest("hex")
  return `v1:${digest.slice(0, 16)}`
}

/** Render the hidden fingerprint body line. */
export function fingerprintLine(value) {
  return `<!-- codeops:fp=${value} -->`
}

/** Return the deterministic operation marker for a comment or update. */
export function operationMarker(number, body) {
  const digest = createHash("sha256").update(`${number}\n${body}`).digest("hex")
  return `<!-- codeops:op=v1:${digest.slice(0, 16)} -->`
}

/** Recursively sort object keys so the marker matches the Python serializer. */
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === "object") {
    const result = {}
    for (const key of Object.keys(value).sort()) result[key] = canonical(value[key])
    return result
  }
  return value
}

/** Return the deterministic marker for the whole advisory request. */
export function advisoryMarker(summary, description, severity, vulnerabilities) {
  const identity = [
    summary,
    description,
    severity,
    JSON.stringify(canonical(vulnerabilities)),
  ].join("\n")
  const digest = createHash("sha256").update(identity).digest("hex")
  return `<!-- codeops:advisory=v1:${digest.slice(0, 16)} -->`
}

/** Build the exact API key for one issue-listing page. */
export function issuesQuery(page) {
  const params = {
    direction: "desc",
    page,
    per_page: 100,
    sort: "created",
    state: "all",
  }
  const query = Object.keys(params)
    .sort()
    .map((key) => `${key}=${encodeURIComponent(params[key])}`)
    .join("&")
  return `api:GET /repos/org/proj/issues?${query}`
}

/** Build the exact API key for one comment-listing page. */
export function commentsQuery(page) {
  return `api:GET /repos/org/proj/issues/7/comments?page=${page}&per_page=100`
}

/** Build one provider issue object. */
export function issueFixture(overrides = {}) {
  return {
    number: 7,
    state: "open",
    state_reason: null,
    title: "Parser drops trailing comments",
    body: "A body",
    user: { login: "alice" },
    author_association: "CONTRIBUTOR",
    labels: [{ name: "bug" }],
    html_url: "https://github.com/org/proj/issues/7",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-02T00:00:00Z",
    ...overrides,
  }
}

/** Build one provider comment object. */
export function commentFixture(overrides = {}) {
  return {
    id: 900,
    body: "A comment",
    user: { login: "alice" },
    author_association: "NONE",
    html_url: "https://github.com/org/proj/issues/7#issuecomment-900",
    created_at: "2026-01-03T00:00:00Z",
    ...overrides,
  }
}

/** Build the repository metadata that carries a readable default branch. */
export function repositoryFixture(overrides = {}) {
  return {
    default_branch: "main",
    visibility: "private",
    permissions: { pull: true, push: true, triage: true },
    ...overrides,
  }
}

/** Build one merged pull request that targets the issue repository. */
export function pullRequestFixture(overrides = {}) {
  return {
    number: 42,
    state: "closed",
    merged: true,
    merged_at: "2026-11-20T10:00:00Z",
    merge_commit_sha: "9a2b3c4",
    base: { ref: "main", repo: { full_name: "org/proj" } },
    head: { sha: "4f1c2a9", ref: "feat/cache", repo: { full_name: "org/proj" } },
    ...overrides,
  }
}

/** Build a successful compare response for one commit and default branch. */
export function compareFixture(status, behindBy) {
  return ok({ status, behind_by: behindBy })
}

/** Build one workflow-run object. */
export function runFixture({
  id,
  name,
  status = "completed",
  conclusion = "success",
  createdAt = "2026-01-01T00:00:00Z",
}) {
  return {
    id,
    name,
    status,
    conclusion,
    html_url: `https://github.com/me/fork/actions/runs/${id}`,
    head_sha: "4f1c2a9b8d03b77c0ffee1abcdef0123456789ab",
    created_at: createdAt,
  }
}

/** Build the exact API key for one branch run-listing page. */
export function branchRunsQuery(page) {
  return `api:GET /repos/me/fork/actions/runs?branch=main&page=${page}&per_page=100`
}

/** Build one workflow-job object. */
export function jobFixture({ id, name, conclusion = "failure" }) {
  return { id, name, status: "completed", conclusion }
}

/** The base fake state for pipeline cases. */
export function pipelineGh(responses = {}) {
  return githubGh({
    "api:GET /repos/me/fork": { json: { default_branch: "main" } },
    "api:GET /repos/org/proj/commits/4f1c2a9b8d03b77c0ffee1abcdef0123456789ab/pulls": { json: [] },
    "api:GET /repos/org/proj/commits/4f1c2a9b8d03b77c0ffee1abcdef0123456789ab/branches-where-head": {
      json: [],
    },
    "api:GET /repos/me/fork/rules/branches/main": { json: [] },
    "api:GET /repos/me/fork/actions/runs": { json: { total_count: 0, workflow_runs: [] } },
    ...responses,
  })
}

/** Base64 zip with `a.txt` and `b.txt` entries. */
export const SAMPLE_ZIP =
  "UEsDBBQAAAAAAOCOgV27zyhbBwAAAAcAAAAFAAAAYi50eHRsaW5lIGIKUEsDBBQAAAAAAOCOgV14nAVwBwAAAAcAAAAFAAAAYS50eHRsaW5lIGEKUEsBAhQDFAAAAAAA4I6BXbvPKFsHAAAABwAAAAUAAAAAAAAAAAAAAIABAAAAAGIudHh0UEsBAhQDFAAAAAAA4I6BXXicBXAHAAAABwAAAAUAAAAAAAAAAAAAAIABKgAAAGEudHh0UEsFBgAAAAACAAIAZgAAAFQAAAAAAA=="

/** Base64 zip whose only entry escapes the extraction root. */
export const TRAVERSAL_ZIP =
  "UEsDBBQAAAAAAC+SgV2hRlKgCwAAAAsAAAAQAAAALi4vLi4vZXRjL3Bhc3N3ZHJvb3Q6eDowOjAKUEsBAhQDFAAAAAAAL5KBXaFGUqALAAAACwAAABAAAAAAAAAAAAAAAIABAAAAAC4uLy4uL2V0Yy9wYXNzd2RQSwUGAAAAAAEAAQA+AAAAOQAAAAAA"
