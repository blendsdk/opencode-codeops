# Preflight Report: project-registry

> **CodeOps Artifact Schema**: 1
> **Audit target**: `plans/project-registry/` (full plan; git tree `8f3a63d74485adf9ecdf3a1a89623373c9660df1` at HEAD `86b2958`)
> **Context documents**: `bin/index.mjs`, `bin/lib/upgrade.mjs`, `bin/lib/opencode-plugin.mjs`, `bin/lib/opencode-install.mjs`, `bin/install-skills.mjs`, `bin/install-agents.mjs`, `bin/lib/tmp-hygiene.mjs`, `plugin/index.ts`, `bin/index.spec.test.mjs`, `bin/upgrade.spec.test.mjs`, `plugin/repository-effort.spec.test.mjs`, `plugin/tool-surface.spec.test.mjs`, `tsconfig.json`, `codeops/test-map/bin.json`
> **Independence**: fresh session, not the plan author · **Effort**: inherited (no level active)
> **Mode**: auto-design active (eligible technical fixes selected and recorded; none applied — fixes not authorized) · scope: strict
> **Date**: 2026-12-19

Repo integration is off — run setup-repo to enable issue capture and CI watching.

## Verdict

❌ PREFLIGHT BLOCKED — 2 major unresolved (fixes selected under auto-design, not yet applied).
**Ready after fixes**: applying PF-001..PF-004 as recorded below makes the plan executable. User decisions AR-1..AR-9 were not reopened.

## Codebase Context Summary

- `dispatch` is async (`bin/index.mjs:185`); `upgrade()` is synchronous and returns `{code, message}` (`bin/lib/upgrade.mjs:67-148`); `bin/upgrade.spec.test.mjs` calls it synchronously 7 times.
- Children run through `defaultRun` → `spawnSync` with `options` spread last (`bin/lib/opencode-plugin.mjs:100-115`), so `env` overrides work.
- Project-scope installers write under `cwd` only (`bin/lib/opencode-install.mjs:175`); a guarded child touches no HOME state. The marker shape the fixtures need is tolerated (`bin/install-skills.mjs:287-293`).
- Plugin specs import `plugin/index.ts` directly and change `HOME` via env helpers (`plugin/repository-effort.spec.test.mjs:62-75,103`); `os.homedir()` follows `HOME` on POSIX. ST-18's "one `setImmediate` turn" holds (immediates run FIFO).
- Existing `bin/index.spec.test.mjs` install/update calls pass no `home` (`:114,140,142,160,172,183,193`); fixtures sit in non-Git `tmpdir()` (`:26-27`).

## Findings

### PF-001 🟠 Synchronous `ask` cannot be implemented with a readline prompt
**Evidence:** `03-02-update-loop.md:22,25,76` types `ask: (question) => string` and `runProjectLoop` as returning a plain object, with `<readline prompt>` as the default; `node:readline` only answers asynchronously. `upgrade()` is synchronous (`bin/lib/upgrade.mjs:67`), and 03-02:87-92 has it ask questions.
**Selected fix (auto-design):** make `ask` return `Promise<string>` (default: `node:readline/promises`) and make `runProjectLoop` async; `dispatch` awaits it. Keep `upgrade()` synchronous: `dispatch` reads the registry and asks the AR-14 question before it calls `upgrade`, then passes `allProjects`. Rewrite ST-36/ST-38 against `dispatch(["upgrade"], { run, home, interactive, ask })`. ST-35/ST-37 stay on `upgrade()`. Update 03-02 §runProjectLoop and §Upgrade to match, and task 2.1.4.

### PF-002 🟠 Existing suites would read and write the real `~/.codeops` registry
**Evidence:** 03-02:74 defaults to `home: io.home ?? homedir()`, and step 6 (03-02:63-65) writes back on every non-dry run. The existing install/update specs pass no `home` (`bin/index.spec.test.mjs:114,140-142,160,172,183,193`), so after phase 2 every `npm run verify` and CI run refreshes or prunes the developer's real registry. `upgrade()` would also read it, which makes ST-35..38's forwarding depend on the machine. 02-current-state lists no test files among the changed files.
**Selected fix (auto-design):** add to 07 §Testing Overview: "every test that reaches registration, the loop or upgrade injects a temporary `home` (or `HOME` for the plugin); no test uses the default home." In task 2.1.3, add `home: tempDir("codeops-home-")` to those `bin/index.spec.test.mjs` calls. In task 2.1.4, pass `home` in `bin/upgrade.spec.test.mjs`. List both files as changed in `02-current-state.md` and `00-index.md` §Related Files.

### PF-003 🟡 The phase-1 red-phase claim is false for several cases
**Evidence:** 99:57 says "every case fails" and 07:105-107 exempts only ST-34. Before implementation, ST-19, ST-20 and ST-21 pass: no registry is ever created, the file is unchanged and setup doesn't throw. ST-2 and ST-4, which only check that nothing was registered, also pass vacuously.
**Selected fix:** list ST-19..ST-21 as guard cases next to ST-34 in 07 and in 99 tasks 1.1.2 and 2.1.2. Give ST-2 and ST-4 a positive control: exit 0, and the main project or `<scan>/a` is registered.

### PF-004 🟡 The upgrade echo filter also catches installer output
**Evidence:** 03-02:94-95 echoes child lines that start with `skipped `. The skills installer prints `skipped (not managed by opencode-codeops): …` (`bin/install-skills.mjs:332`).
**Selected fix:** echo lines that match `^(updated|current|skipped|failed|removed|behind) [^(]`, plus lines that start with `Projects:` or `[dry-run] would update `. Add one such installer line to ST-35's fake stdout and assert it is not echoed.

### PF-005 🔵 Upgrade walks the registry twice
**Evidence:** the unchanged current-project child (`bin/lib/upgrade.mjs:134`) runs at top level, so it walks the registry again with its output discarded. AR-14 already accepts this ("second visit a `current`"). No action needed.

## Resolution ledger

| PF | Severity | Ruling | Authority |
|----|----------|--------|-----------|
| 001 | 🟠 | Fixed — 03-02 §runProjectLoop async, §Upgrade (dispatch asks), ST-36..ST-38 on dispatch, task 2.1.4; AR-28 | AI — auto-design |
| 002 | 🟠 | Fixed — 07 home isolation rule; tasks 1.1.3, 2.1.3, 2.1.4; 02 and 00 list the two existing specs; AR-29 | AI — auto-design |
| 003 | 🟡 | Fixed — guards ST-19..ST-21, ST-34; ST-2/ST-4 positive checks; tasks 1.1.2 | AI — auto-design |
| 004 | 🟡 | Fixed — line filter regex in 03-02 §Upgrade; ST-35 asserts the installer line is not echoed | AI — auto-design |
| 005 | 🔵 | No action (covered by AR-14) | — |

Confidence: High for PF-001, PF-002 and PF-004 (checked against code); Med-High for PF-003. Hardening: in-context only, because no subagent tool was available for an independent challenger.

**Verdict after plan-author fixes (2026-12-19):** ✅ READY — no unresolved critical/major findings. PF-001 and PF-002 are verified by executable checks during execution (ST-24..ST-25, ST-36..ST-38; home-isolated suites), within the one re-review cap.
