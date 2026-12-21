/**
 * Specification tests for the deliver skill preflight, execution, parking,
 * and answer sections.
 *
 * Pins FR-5/6/7/8/9/10 behavior and helper invocation order.
 *
 * @module deliver-skill-execution-content.spec.test
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, it } from "node:test"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const flat = (value) => value.replace(/\s+/g, " ").trim()
const skill = () => flat(readFileSync(join(ROOT, "skills/deliver/SKILL.md"), "utf8"))

describe("ST-43 deliver preflight and execution sections", () => {
  it("should define preflight authority, provenance, staleness, and blocked recovery", () => {
    const text = skill()
    assert.match(text, /preflight --auto-design/i)
    assert.match(text, /invoking deliver authorizes fixing eligible in-scope plan-document findings/i)
    assert.match(text, /eligible minor \(🟡\) notes under deliver \+ auto-design are recorded as accepted notes with delegated provenance/i)
    assert.match(text, /reserved rulings and CRITICAL\/MAJOR findings that remain unresolved end the run under FR-8/i)
    assert.match(text, /iteration bound/i)
    assert.match(text, /codeops_deliver\.py"? preflight-state/i)
    assert.match(text, /plan-design digest/i)
    assert.match(text, /completed report status\/digest takes precedence over leftover notes/i)
    assert.match(text, /blocked report.*interactive.*question-tool resolution attempt/i)
    assert.match(text, /non-interactive cancellation.*stops `preflight-blocked`\/`preflight-finding`/i)
  })

  it("should define execution, blocked tasks, hook resume, CI override, and completion evidence", () => {
    const text = skill()
    assert.match(text, /exec-plan --auto-design --auto-commit/i)
    assert.match(text, /push authority for `codeops\/issue-N` only/i)
    assert.match(text, /`Refs: <issue ref>` trailer/i)
    assert.match(text, /never a closing keyword/i)
    assert.match(text, /_shared\/ci-watch\.md/)
    assert.match(text, /explicit deliver plan-end override/i)
    assert.match(text, /TUI shows the normal approval batch/i)
    assert.match(text, /command line routes the batch pause through the question tool/i)
    assert.match(text, /non-interactive cancellation.*no filing\/auto-create.*pending in the plan\/report ledger/i)
    assert.match(text, /exec-plan marks the affected task\(s\) `\[!\]` with `Blocked: <short reason>`/i)
    assert.match(text, /rewrites those blocked notes.*deliver: Q<n>\/AR-<n>/i)
    assert.match(text, /sanctioned hand edit.*only tasks whose `deliver:` refs all name resolved deliver question\/AR rows/i)
    assert.match(text, /leave unmatched\/open blockers `\[!\]` and stop `blocked-task`/i)
    assert.match(text, /all-`\[x\]` plans.*resume `exec-plan`'s idempotent plan-end hooks/i)
    assert.match(text, /wait only for an already-running CI watch from this session within its existing 30-minute deadline/i)
    assert.match(text, /no watcher is running.*status-check once/i)
    assert.match(text, /`watching` after that check stops `ci-watch-active`/i)
    assert.match(text, /red \(ours\)\/uncertain\/fix-failure stops `ci-red`/i)
    assert.match(text, /green\/timed-out\/no-CI\/not-triggered and red \(unrelated\)\/red \(infrastructure\) are settled/i)
    assert.match(text, /records the resulting `ci-closure` in `## Delivery verification`/i)
    assert.match(text, /routine end-of-plan asks.*kind: "routine".*skipped and listed/i)
    assert.match(text, /in the TUI they behave as today \(asked inline, never parked\)/i)
  })
})

describe("ST-44 deliver parking and answers sections", () => {
  it("should define the parking order, security refusal, register, comment, and capture", () => {
    const text = skill()
    assert.match(text, /resolve workspace paths\/branch name\/plan folder first/i)
    assert.match(text, /collect every known decision question in one batch/i)
    assert.match(text, /write the batch as a JSON array to a temp file under `\$CODEOPS_TMPDIR`/i)
    assert.match(text, /check-questions.*before any parking register\/file write, commit, push, or comment/i)
    assert.match(text, /security-question.*no register\/file\/commit\/push\/comment change after detection and posts nothing/i)
    assert.match(text, /local branch and register.*may remain local and unpushed/i)
    assert.match(text, /private repository it may park/i)
    assert.match(text, /register-init --base BASE/i)
    assert.match(text, /park --issue-file FILE/i)
    assert.match(text, /deliver-owned plan\/register\/question artifacts/i)
    assert.match(text, /never stage implementation\/`\[~\]` files/i)
    assert.match(text, /JSON.*\{\"body\": <returned commentBody>\}/i)
    assert.match(text, /issue comment N --capture --payload FILE/i)
    assert.match(text, /parked.*post no status comment/i)
    assert.match(text, /<!-- codeops:deliver-questions v1 body=/)
    assert.match(text, /Repark-for:/)
    assert.match(text, /Q1/i)
  })

  it("should define trusted answer resolution, re-derivation, paraphrase, recovery, and repark", () => {
    const text = skill()
    assert.match(text, /resolve-answers --issue-file FILE --login LOGIN --visibility VISIBILITY/i)
    assert.match(text, /authoritative questions comment/i)
    assert.match(text, /trusted associations|OWNER, MEMBER, or COLLABORATOR/i)
    assert.match(text, /body hash/i)
    assert.match(text, /--rederived FILE/i)
    assert.match(text, /--paraphrases FILE/i)
    assert.match(text, /never write raw `other:` prose/i)
    assert.match(text, /needsParaphrase/i)
    assert.match(text, /needsRederivation/i)
    assert.match(text, /authoritativeMissing/i)
    assert.match(text, /cheap exit|answers-waiting/i)
    assert.match(text, /re-park|reparkRequired/i)
    assert.match(text, /all-row re-derivation|every row/i)
    assert.match(text, /missing authoritative questions comment|recovery/i)
    assert.match(text, /needsParaphrase\[\]\.text/i)
    assert.match(text, /security refusal.*before any write/i)
    assert.match(text, /no register change commits nothing/i)
  })
})
