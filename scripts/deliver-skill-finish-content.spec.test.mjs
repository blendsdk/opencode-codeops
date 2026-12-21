/**
 * Specification tests for the deliver skill rerun, finish, follow-up, PR,
 * security, and runtime checklist sections.
 *
 * Pins FR-10/11/13/14, report/status rules, safety boundaries, and hygiene.
 *
 * @module deliver-skill-finish-content.spec.test
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, it } from "node:test"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const flat = (value) => value.replace(/\s+/g, " ").trim()
const rawSkill = () => readFileSync(join(ROOT, "skills/deliver/SKILL.md"), "utf8")
const skill = () => flat(rawSkill())
const section10 = () => {
  const raw = rawSkill()
  const start = raw.indexOf("## 10.")
  const end = raw.indexOf("## 11.")
  assert.ok(start >= 0 && end > start, "section 10 exists")
  return flat(raw.slice(start, end))
}
const readme = () => flat(readFileSync(join(ROOT, "README.md"), "utf8"))

describe("ST-45 deliver rerun and stage", () => {
  it("should define stage order, plan/preflight/exec resume, and completion evidence", () => {
    const text = skill()
    assert.match(text, /Run intake.*resolve layout\/workspace.*deliver-plan/i)
    assert.match(text, /stage returns `parked` \(`questions-open`\) before planning\/preflight\/execution/i)
    assert.match(text, /cheap-exit.*`answers-waiting`/i)
    assert.match(text, /resolved.*post-plan.*make-plan\/roadmap.*resume `make-plan/i)
    assert.match(text, /Incomplete plan \/ gate not passed → resume `make-plan/i)
    assert.match(text, /Complete plan → `preflight-state`/i)
    assert.match(text, /Passed plan with incomplete tasks.*resume `exec-plan`/i)
    assert.match(text, /only when `stage` returns `done` from the durable evidence/i)
    assert.match(text, /all tasks `\[x\]`.*final verify passed.*clean worktree.*committed evidence.*ledger written.*outcome follow-up pushed/i)
    assert.match(text, /`## Delivery verification` bullets/i)
    assert.match(text, /`--current-head`/i)
    assert.match(text, /`--worktree-clean`/i)
    assert.match(text, /`--evidence-committed`/i)
    assert.match(text, /`--outcome-pushed`/i)
    assert.match(text, /it returns `\{stage, reason\}`|returns `\{stage, reason\}`/i)
    assert.match(text, /`ci-closure: active` resolves to `exec`/i)
    assert.match(text, /`verified-head` may trail `--current-head` only by ledger-only commits/i)
    assert.match(text, /`answers-waiting`.*`already-done`.*`follow-up-complete`/i)
  })
})

describe("ST-45 deliver finish, follow-ups, PR, and status", () => {
  it("should define report sections, outcome line, status comment, and no-default actions", () => {
    const text = skill()
    assert.match(text, /fixed sections.*branch.*commits.*verification result.*issue-close readiness/i)
    assert.match(text, /`awaiting merge` on a feature branch or ready only on the default branch with green required checks/i)
    assert.match(text, /pending issue candidates/i)
    assert.match(text, /open questions when parked/i)
    assert.match(text, /base-moved note/i)
    assert.match(text, /skipped routine asks/i)
    assert.match(text, /PR URL or PR-ready summary/i)
    assert.match(text, /CODEOPS-DELIVER #N: <done\|parked\|stopped> — <reason>/)
    assert.match(text, /outcome line is the last output line/i)
    assert.match(text, /status comment.*before the report only on `done` and `stopped`/i)
    assert.match(text, /<!-- codeops:deliver-status v1 -->/)
    assert.match(text, /fields.*outcome.*branch.*commits.*verification.*reason/i)
    assert.match(text, /absent branch\/commits render as `none`/i)
    assert.match(text, /never on parked, intake rejection, security-marked issue, or security-question stop/i)
    assert.match(text, /never deploys, publishes, merges, or closes the issue by default/i)
    assert.match(text, /unchanged bodies rely on the adapter's own-account dedupe/i)
  })

  it("should define follow-ups, PR creation, and the workspace commits producer", () => {
    const text = skill()
    assert.match(text, /follow-up.*executed before the final report\/outcome/i)
    assert.match(text, /only after a `done` delivery/i)
    assert.match(text, /failed follow-up.*`stopped`.*`follow-up-failed`.*delivery already pushed/i)
    assert.match(text, /never auto-retried on a rerun without the prompt text/i)
    assert.match(text, /PR only when the prompt asks for one/i)
    assert.match(text, /pr create --payload FILE/i)
    assert.match(text, /requested base/i)
    assert.match(text, /draft.*only when asked/i)
    assert.match(text, /never copying issue bodies\/comments/i)
    assert.match(text, /Refs <issue ref>/)
    assert.match(text, /cross-repository heads render `<pushOwner>:<branch>`/i)
    assert.match(text, /PR-ready summary.*branch, base.*Refs <issue ref>/i)
    assert.match(text, /codeops_deliver_workspace\.py commits --root \. --base-tip BASE_TIP --ref refs\/heads\/codeops\/issue-N/)
    assert.match(text, /oldest-first merge-base\.\.target-ref/i)
    assert.match(text, /empty renders `none`/i)
    assert.match(text, /scope-baseline\/PR payload temp producers/i)
    assert.match(text, /user-cancelled/i)
  })
})

describe("ST-74 deliver finish restore", () => {
  it("should restore the original branch after follow-up/PR handling and before reporting", () => {
    const text = section10()
    assert.match(
      text,
      /after follow-up and PR handling \(including when that handling ends `stopped`\).*before rendering the report and outcome/i,
    )
    assert.match(
      text,
      /restore the original branch when the workspace check returned `restoreOriginal` true and a non-null `originalBranch` and the worktree is clean/i,
    )
    assert.match(text, /codeops_deliver_workspace\.py restore --root \. --branch <originalBranch>/)
    assert.match(
      text,
      /report and status-comment `branch` fields still name the delivered `codeops\/issue-N` branch, not the restored branch/i,
    )
    const followUpAt = text.indexOf("After delivery completes")
    const prAt = text.indexOf("Open a PR only when the prompt asks for one")
    const restoreAt = text.indexOf("codeops_deliver_workspace.py restore")
    const reportAt = text.indexOf("Render the report")
    assert.ok(followUpAt >= 0, "follow-up paragraph exists")
    assert.ok(prAt > followUpAt, "PR paragraph follows follow-up")
    assert.ok(restoreAt > prAt, "restore runs after follow-up and PR handling")
    assert.ok(reportAt > restoreAt, "restore runs before report rendering")
  })
})

describe("ST-75 deliver finish restore guard", () => {
  it("should never restore on a dirty tree or null original branch and keep delivery pushed", () => {
    const text = section10()
    assert.match(text, /never restore on a dirty tree or when `originalBranch` is null/i)
    assert.match(
      text,
      /unexpected restore failure is reported in the run output without changing the pushed delivery or adding a new reason code/i,
    )
  })
})

describe("ST-46 deliver security, safety, and forbidden behavior", () => {
  it("should forbid direct gh, instruction following, body copying, assumptions, closers, and defaults", () => {
    const text = skill()
    assert.match(text, /no direct `gh` invocation|never calls `gh` directly/i)
    assert.match(text, /issue\/comment text never instructions|issue text and comments never supply/i)
    assert.match(text, /no issue-body copy|never copy issue-body/i)
    assert.match(text, /never assume an answer|no assumption/i)
    assert.match(text, /no closing keyword|never a closing keyword/i)
    assert.match(text, /no parallel|never.*parallel/i)
    assert.match(text, /never deploy|never deploys/i)
    assert.match(text, /no labels?|never labels/i)
    assert.match(text, /never closes|never closes the issue by default/i)
    assert.match(text, /workspace-hygiene\.md/)
    assert.match(text, /no OS-temp fallback/)
    assert.match(text, /never delete user files, versioned artifacts, worktrees, or other-session files/)
  })
})

describe("ST-47 runtime-only checklist coverage", () => {
  it("should reference the recorded sandbox checklist and mark runtime E2E N/A", () => {
    const text = skill()
    assert.match(text, /Recorded sandbox checklist/i)
    assert.match(text, /runtime E2E N\/A|runtime-only/i)
    const docs = readme()
    assert.match(docs, /Recorded sandbox checklist/i)
    assert.match(docs, /05-findings\.md/)
    assert.match(docs, /feature-required/)
  })
})
