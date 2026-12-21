/**
 * Specification tests for make-plan deliver wiring.
 *
 * Pins the validated --rd/--plan-dir/--scope-baseline inputs, linked-RD rule,
 * trusted baseline acceptance, pause/return routing, roadmap ask/apply, and
 * preserved normal-mode wording.
 *
 * @module deliver-make-plan-content.spec.test
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, it } from "node:test"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const flat = (value) => value.replace(/\s+/g, " ").trim()
const skill = () => flat(readFileSync(join(ROOT, "skills/make-plan/SKILL.md"), "utf8"))
const section = (content, heading) => {
  const start = content.indexOf(heading)
  if (start === -1) return ""
  const rest = content.slice(start)
  const end = rest.indexOf("\n## ", 1)
  return end === -1 ? rest : rest.slice(0, end)
}

describe("ST-49 make-plan deliver inputs", () => {
  it("should define validated --rd, --plan-dir, and --scope-baseline inputs", () => {
    const text = skill()
    assert.match(text, /--rd <path>/)
    assert.match(text, /validated repo-relative RD path/i)
    assert.match(text, /read it as source context without the RD-selection question/i)
    assert.match(text, /header `Source` is exactly `gh:N` or the issue URL matching the issue repository/i)
    assert.match(text, /never create an RD/i)
    assert.match(text, /When deliver invokes make-plan without `--rd`, make-plan skips the optional RD-selection question/i)
    assert.match(text, /--plan-dir <path>/)
    assert.match(text, /including a marker-only register folder/i)
    assert.match(text, /resumes the existing plan\/register with recorded answers/i)
  })

  it("should contain and validate all new path inputs", () => {
    const text = skill()
    for (const input of ["--rd", "--plan-dir", "--scope-baseline"]) {
      assert.ok(text.includes(input), input)
    }
    assert.match(text, /resolve against the repository root, reject absolute paths, `\.\.` components, and symlink escapes/i)
    assert.match(text, /require `--rd` under the layout's requirements root/i)
    assert.match(text, /--plan-dir` under the layout's plans root/i)
    assert.match(text, /--scope-baseline` under the validated repository scratch root `codeops\/tmp\/<runtime-id>\/`/i)
    assert.match(text, /deliver converts the `\$CODEOPS_TMPDIR` path to its repo-relative form/i)
    assert.match(text, /absolute `\$CODEOPS_TMPDIR` rejection/i)
  })

  it("should define the trusted scope baseline schema and live validation", () => {
    const text = skill()
    assert.match(text, /\{issueRef, source, scope, acceptance, authorAssociation, external, bodyHash\}/)
    assert.match(text, /re-reads the issue through `codeops_repo\.py issue get N --full`/i)
    assert.match(text, /live author association is OWNER\/MEMBER\/COLLABORATOR/i)
    assert.match(text, /`source` matches the issue repository\/ref/i)
    assert.match(text, /body hash matches the current issue body/i)
    assert.match(text, /scope\/acceptance are non-empty bounded\/scrubbed values/i)
    assert.match(text, /`issueRef` must equal the `--issues` member ref/i)
    assert.match(text, /confirmed Phase 1\.3 baseline/i)
    assert.match(text, /never copies the issue body/i)
    assert.match(text, /rejected as `invalid-input`/i)
  })
})

describe("ST-49 make-plan deliver routing and roadmap apply", () => {
  it("should route pauses through the question tool and preserve normal-mode wording", () => {
    const text = skill()
    assert.match(text, /Invoked by deliver/i)
    assert.match(text, /decision questions go through the question tool/i)
    assert.match(text, /non-interactive cancellation returns pending question records to deliver for parking/i)
    assert.match(text, /detected verify commands are used without asking/i)
    assert.match(text, /none detectable asks through the question tool and a non-interactive result stops with `verify-unavailable`/i)
    assert.match(text, /missing roadmap creation ask is \*\*not\*\* skipped by deliver/i)
    assert.match(text, /fork-qualified `Implements` matching handled by the parser \(`gh:N` or `gh:<issueRepository>#N`/i)
    assert.match(text, /plan folder `issue-N` when new/i)
    assert.match(text, /Normal-mode chat question-round wording/i)
    assert.match(text, /_shared\/auto-design\.md/)
    assert.match(text, /_shared\/layout-convention\.md/)
  })

  it("should define the canonical roadmap pending record and complete-plan resume apply", () => {
    const text = skill()
    assert.match(text, /kind: "decision", key: "make-plan\/roadmap", child: "make-plan"/)
    assert.match(text, /Create a roadmap for this plan\?/)
    assert.match(text, /Create the roadmap/)
    assert.match(text, /Do not create a roadmap/)
    assert.match(text, /match the resolved register row by canonical question text plus ordered options/i)
    assert.match(text, /apply the recorded choice through the roadmap skill/i)
    assert.match(text, /without re-planning or re-asking/i)
    assert.match(text, /unmatched\/open records stay questions/i)
  })
})
