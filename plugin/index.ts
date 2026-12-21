import { Plugin } from "@opencode/plugin"
import { randomUUID } from "node:crypto"
import { readFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import {
  ensureSessionTmpDir,
  resolveRepositoryRoot,
  validateSessionTmpDir,
} from "../bin/lib/tmp-hygiene.mjs"
import {
  buildCompactionNote,
  createCodeOpsProgress,
  registerCodeOpsProgressTool,
} from "../bin/lib/codeops-progress.mjs"
import { registerCodeOpsRpc } from "../bin/lib/codeops-rpc.mjs"
import { registerProject } from "../bin/lib/project-registry.mjs"
import { registerEnhanceCommand } from "../bin/lib/enhance-command.mjs"
import { registerDeliverCommand } from "../bin/lib/deliver-command.mjs"
import {
  appendEffortTrace,
  applyEffort,
  buildEffortCapabilityLine,
  findEffortMarker,
  isEffortLevel,
  isEffortTraceEnabled,
  isRoutingReasoning,
  normalizeModelVariants,
  readRoutingReasoning,
  readSessionEffort,
  resolveEffort,
  resolveEffortVariant,
} from "../bin/lib/reasoning-effort.mjs"
import type { EffortLevel } from "../bin/lib/reasoning-effort.mjs"

// ---------------------------------------------------------------------------
// Package root — resolved at module load time so it is always the plugin's
// installed directory, regardless of the working directory at event time.
// PLUGIN_DIR contains this entry point (plugin/); PACKAGE_ROOT is one level
// above it and holds standards/, skills/, scripts/, and the agent templates.
// ---------------------------------------------------------------------------
const PLUGIN_DIR = dirname(fileURLToPath(import.meta.url))
const PACKAGE_ROOT = dirname(PLUGIN_DIR)

// ---------------------------------------------------------------------------
// The plugin's own version, read from the package it shipped in. There is no
// separate hardcoded version: the running plugin always reports the version of
// the npm package that was installed, so it cannot drift from the package.
// ---------------------------------------------------------------------------
const packageVersion = readPackageVersion()

/** Reads the `version` field of this package's package.json. */
function readPackageVersion(): string {
  try {
    const manifest = JSON.parse(readFileSync(join(PACKAGE_ROOT, "package.json"), "utf8"))
    return typeof manifest.version === "string" ? manifest.version : "0.0.0"
  } catch {
    return "0.0.0"
  }
}

// ---------------------------------------------------------------------------
// Load standards at startup (once). Both files are injected into every request
// as system instructions, so they also survive context compaction.
// ---------------------------------------------------------------------------
const codingStandards = readFileSync(
  join(PACKAGE_ROOT, "standards", "coding-standards.md"),
  "utf8"
)
const outputStyle = readFileSync(
  join(PACKAGE_ROOT, "standards", "output-style.md"),
  "utf8"
)
const standardsText = `${codingStandards}\n\n${outputStyle}`

/** Heading prefixed to the standards block injected into compaction summaries. */
const STANDARDS_HEADING = "## CodeOps Standards (always active)"

/**
 * Check whether a value is a plain object (not an array, class instance, or
 * `null`). Used to read unknown hook payloads without unsafe casts.
 *
 * @param value - Value to inspect
 * @returns True for `{}`-shaped objects
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/**
 * Log one content-free warning. Logging is best effort: a failed log must never
 * break a request.
 *
 * @param message - Warning text that never contains prompt or file content
 */
function warnContentFree(message: string): void {
  console.warn(`CodeOps: ${message}`)
}

/**
 * Read the version recorded in an installed skills marker, if any.
 *
 * The marker (`.opencode-codeops.json`) is written by the skills installer.
 * Its absence means the skills are not managed — for example a development
 * symlink — so there is no version to compare against.
 *
 * @param skillsDir - Directory that may hold the installer marker
 * @returns The recorded version, or `undefined`
 */
function installedSkillsVersion(skillsDir: string): string | undefined {
  try {
    const marker = JSON.parse(
      readFileSync(join(skillsDir, ".opencode-codeops.json"), "utf8")
    )
    return typeof marker.version === "string" ? marker.version : undefined
  } catch {
    return undefined
  }
}

/**
 * Warn (non-blocking) when the installed skills were written by a different
 * CodeOps version than this plugin. The plugin and the files are installed by
 * separate commands, so their versions can drift; a mismatch usually means the
 * skills need `npx opencode-codeops update` again.
 *
 * @param directory - Project directory whose local skills should be checked
 */
function warnOnVersionSkew(directory: string): void {
  const skillsDirs = [
    join(homedir(), ".config", "opencode", "skills"),
    join(directory, ".opencode", "skills"),
  ]

  for (const skillsDir of skillsDirs) {
    const installed = installedSkillsVersion(skillsDir)
    if (!installed || installed === packageVersion) continue

    warnContentFree(
      `CodeOps skills at ${skillsDir} are version ${installed}, ` +
        `but the plugin is version ${packageVersion}. ` +
        `Run \`npx opencode-codeops@${packageVersion} update\` to match them.`
    )
  }
}

/**
 * Read the project routing config fresh on every request, so an edit applies
 * without restarting the session. Any failure means "no routing".
 *
 * @param directory - Project directory holding `codeops/codeops.json`
 * @returns The parsed config, or an empty object
 */
function readRoutingConfig(directory: string): unknown {
  try {
    return JSON.parse(readFileSync(join(directory, "codeops", "codeops.json"), "utf8"))
  } catch {
    return {}
  }
}

/**
 * Facts the effort resolver needs from the model registry.
 */
interface ModelResolutionInfo {
  /** Variant settings keyed by variant id, normalized for the resolver. */
  variants: Record<string, unknown>
  /** Advertised context window, when the registry reports one. */
  contextLimit: number | undefined
}

/**
 * Look up the active model's variants and context limit in the registry.
 *
 * OpenCode 2 request hooks carry only a model reference (provider and model
 * id), while the provider-specific option sets live on the registered model as
 * a `variants` array. Any lookup failure means "no usable model facts", which
 * leaves the request unchanged and discloses a fail-open mapping.
 *
 * @param ctx - Plugin context whose model registry is queried
 * @param ref - Model reference from the request hook
 * @returns Normalized variants and the context limit when known
 */
async function readModelInfo(
  ctx: Plugin.Context,
  ref: { providerID: string; id: string }
): Promise<ModelResolutionInfo> {
  try {
    const listed = await ctx.model.list()
    const info = listed.data.find(
      (model) => model.providerID === ref.providerID && model.id === ref.id
    )
    if (info === undefined) return { variants: {}, contextLimit: undefined }
    const limit = isRecord(info.limit) ? info.limit.context : undefined
    return {
      variants: normalizeModelVariants(info.variants),
      contextLimit:
        typeof limit === "number" && Number.isInteger(limit) && limit > 0 ? limit : undefined,
    }
  } catch {
    return { variants: {}, contextLimit: undefined }
  }
}

// ---------------------------------------------------------------------------
// CodeOps plugin for OpenCode 2
// Replaces: hooks/hooks.json + hook_session_context.sh + hook_marker_guard.sh
// ---------------------------------------------------------------------------
export default Plugin.define({
  id: "opencode-codeops",
  async setup(ctx) {
    const directory = ctx.location.directory
    /** Repeated setups of one imported module must never share a runtime identity. */
    const runtimeID = `runtime-${randomUUID()}`
    /** Capture the owning worktree, not the package, common Git directory or later shell CWD. */
    const repositoryRoot = resolveRepositoryRoot(directory)
    const scratchContext = repositoryRoot === undefined ? undefined : { repositoryRoot }
    // Remember CodeOps projects as they are opened so one install can update them all.
    // Deferred and best-effort: registration must never slow down or break a session.
    if (repositoryRoot !== undefined) {
      setImmediate(() => {
        try {
          registerProject(repositoryRoot)
        } catch {
          // Registration is optional; a failure leaves the registry as it was.
        }
      })
    }
    let scratchReady = false
    const warnedScratchFailures = new Set<string>()

    /**
     * Warn once per distinct root/failure without exposing file contents or stack traces.
     * @param location - Owning or rejected shell location.
     * @param failure - Stable failure code or an operating-system error.
     */
    function warnScratch(location: string, failure: unknown): void {
      const raw = typeof failure === "string" ? failure
        : isRecord(failure) && typeof failure.code === "string" ? failure.code : "UNAVAILABLE"
      const code = raw.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64) || "UNAVAILABLE"
      const path = location.replace(/[\x00-\x1f\x7f-\x9f]/g, "?").slice(0, 512)
      const key = `${path}:${code}`
      if (warnedScratchFailures.has(key)) return
      warnedScratchFailures.add(key)
      warnContentFree(
        `Repository scratch unavailable at ${path} (${code}); ` +
        "scratch-dependent automatic effort is disabled; no OS-temp fallback."
      )
    }

    /**
     * Obtain the one setup-owned binding, revalidating it before reads, exports or traces.
     * A failed existing binding cannot expose a readable old override until re-established.
     * @param create - Whether this operation may provision the owning runtime.
     * @returns Ready runtime path, or undefined without any alternate-root attempt.
     */
    function scratchBinding(create: boolean): string | undefined {
      if (scratchContext === undefined) {
        warnScratch(directory, "NO_REPOSITORY")
        return undefined
      }
      try {
        if (!scratchReady) {
          if (!create) return undefined
          ensureSessionTmpDir(runtimeID, scratchContext)
          scratchReady = true
        }
        return validateSessionTmpDir(runtimeID, scratchContext)
      } catch (error) {
        scratchReady = false
        warnScratch(repositoryRoot ?? directory, error)
        return undefined
      }
    }

    /**
     * Append a content-free optional trace only through this instance's ready binding.
     * @param enabled - Whether tracing was explicitly enabled.
     * @param sessionID - Host session associated with the trace record.
     * @param entry - Content-free resolution facts, never prompt/file contents.
     */
    function traceEffort(enabled: boolean, sessionID: string, entry: Record<string, unknown>): void {
      if (!enabled || scratchBinding(true) === undefined || scratchContext === undefined) return
      if (!appendEffortTrace(runtimeID, { ts: new Date().toISOString(), sessionID, ...entry }, scratchContext)) {
        warnScratch(repositoryRoot ?? directory, "TRACE_UNAVAILABLE")
      }
    }

    // Reasoning-effort state lives for the lifetime of this plugin instance:
    // the latest dispatch-marker level per session, a deduplication set for
    // unsupported-level warnings, and the last disclosed resolution tuple per
    // session so the capability line appears once per change.
    const effortMarkers = new Map<string, EffortLevel>()
    const warnedEffortLevels = new Set<string>()
    const effortDisclosures = new Map<
      string,
      { requested: string; applied: string | null; mapping: string }
    >()
    const effortTraceEnabled = isEffortTraceEnabled(process.env.CODEOPS_EFFORT_TRACE)

    // The live run state is memory-only, for the lifetime of this plugin
    // instance: it is never persisted and clears when the reporting session
    // ends, so it can never outlive the run it describes.
    const progress = createCodeOpsProgress()

    warnOnVersionSkew(directory)

    // ---------------------------------------------------------------------
    // Session lifecycle: drop captured markers and the session's live run
    // when a session is deleted, so a long-lived runtime does not remember
    // ended sessions.
    // ---------------------------------------------------------------------
    const controller = new AbortController()
    void (async () => {
      try {
        for await (const event of ctx.event.subscribe({ signal: controller.signal })) {
          if (event.type === "session.deleted") {
            effortMarkers.delete(event.data.sessionID)
            effortDisclosures.delete(event.data.sessionID)
            progress.clearSession(event.data.sessionID)
          }
        }
      } catch {
        // The stream ended or the plugin unloaded; nothing to do.
      }
    })()

    // ---------------------------------------------------------------------
    // Standards injection: add the CodeOps standards to every agent-loop
    // request and to every compaction summary, so every agent and every turn
    // sees them and they cannot be lost to compaction.
    // ---------------------------------------------------------------------
    await ctx.session.hook("context", (event) => {
      event.system.push({ type: "text", text: standardsText })
    })

    // When this session owns an unfinished CodeOps run, the compaction request
    // also carries a short note naming the plan, phase, and task, so the summary
    // keeps the run's place and the agent re-reads the plan instead of trusting
    // memory. A failure here never blocks compaction: the standards are already in.
    await ctx.session.hook("compaction", (event) => {
      event.system.push({ type: "text", text: `${STANDARDS_HEADING}\n\n${standardsText}` })
      try {
        const note = buildCompactionNote(progress.snapshot(), event.sessionID)
        if (note !== null) event.system.push({ type: "text", text: note })
      } catch {
        warnContentFree("Could not build the CodeOps compaction note.")
      }
    })

    // ---------------------------------------------------------------------
    // Effort capture: a dispatch marker travels in the incoming user prompt.
    // It is remembered for the whole session, because the later request hook
    // sees the same session rather than the message that carried it.
    // ---------------------------------------------------------------------
    await ctx.session.hook("prompt", (event) => {
      try {
        const level = findEffortMarker([event.prompt.text])
        if (level !== undefined) {
          effortMarkers.set(event.sessionID, level)
          traceEffort(effortTraceEnabled, event.sessionID, {
            event: "capture",
            messageID: event.messageID,
            level,
          })
        }
      } catch {
        warnContentFree("Could not scan a message for a reasoning-effort marker.")
      }
    })

    // ---------------------------------------------------------------------
    // Effort apply: resolve the request's reasoning level (dispatch marker,
    // then session flag, then routing default) and merge the model's own
    // variant options. Any failure leaves the request unchanged.
    // ---------------------------------------------------------------------
    await ctx.session.hook("context", async (event) => {
      try {
        const marker = effortMarkers.get(event.sessionID)
        const session = scratchBinding(false) === undefined || scratchContext === undefined
          ? undefined : readSessionEffort(runtimeID, scratchContext)
        const routing = readRoutingReasoning(readRoutingConfig(directory), event.agent)
        const level = resolveEffort({ marker, session, routing })
        const source = isEffortLevel(marker)
          ? "marker"
          : isEffortLevel(session)
            ? "session"
            : isRoutingReasoning(routing)
              ? "routing"
              : "none"
        if (level === undefined) {
          traceEffort(effortTraceEnabled, event.sessionID, {
            event: "apply",
            agent: event.agent,
            level: null,
            source,
            applied: false,
          })
          return
        }

        const modelInfo = await readModelInfo(ctx, event.model)
        const model = {
          variants: modelInfo.variants,
          providerID: event.model.providerID,
          modelID: event.model.id,
        }
        const resolution = resolveEffortVariant(level, model)
        const applied = applyEffort(event.options, level, model)
        const changed = applied !== event.options
        traceEffort(effortTraceEnabled, event.sessionID, {
          event: "apply",
          agent: event.agent,
          level,
          source,
          applied: changed,
          variant: resolution.variant ?? null,
          mapping: resolution.mapping,
          variantLevels: Object.keys(modelInfo.variants),
        })

        // One content-free line per changed resolution tuple. The line is
        // disclosure, not a gate: a fail-open resolution is still reported.
        const disclosure = {
          requested: level,
          applied: resolution.variant ?? null,
          mapping: resolution.mapping,
        }
        const previous = effortDisclosures.get(event.sessionID)
        if (
          previous === undefined ||
          previous.requested !== disclosure.requested ||
          previous.applied !== disclosure.applied ||
          previous.mapping !== disclosure.mapping
        ) {
          effortDisclosures.set(event.sessionID, disclosure)
          event.system.push({
            type: "text",
            text: buildEffortCapabilityLine({
              providerID: event.model.providerID,
              modelID: event.model.id,
              variants: Object.keys(modelInfo.variants),
              contextLimit: modelInfo.contextLimit,
              requested: level,
              applied: resolution.variant,
              mapping: resolution.mapping,
            }),
          })
        }

        if (!changed) {
          if (marker !== undefined) {
            const warningKey = `${event.sessionID}:${marker}`
            if (!warnedEffortLevels.has(warningKey)) {
              warnedEffortLevels.add(warningKey)
              warnContentFree(
                `Reasoning effort ${marker} is not available for agent ${event.agent}; ` +
                  "request left unchanged."
              )
            }
          }
          return
        }
        Object.assign(event.options, applied)
      } catch {
        warnContentFree("Could not apply a reasoning-effort level to a request.")
      }
    })

    // ---------------------------------------------------------------------
    // Shell environment: export CODEOPS_PLUGIN_ROOT so skills can call
    // scripts as: python3 "${CODEOPS_PLUGIN_ROOT}/scripts/codeops_plan.py".
    // CODEOPS_TMPDIR is this runtime's scratch directory; skills and agents
    // put every scratch file there and delete it when done.
    // ---------------------------------------------------------------------
    await ctx.shell.hook("create.before", (event) => {
      event.env.CODEOPS_PLUGIN_ROOT = PACKAGE_ROOT
      // Clear inherited storage before any failure can leave a foreign writer connected.
      delete event.env.CODEOPS_TMPDIR
      const shellRoot = resolveRepositoryRoot(event.cwd)
      if (repositoryRoot === undefined || shellRoot !== repositoryRoot) {
        warnScratch(shellRoot ?? event.cwd, "FOREIGN_OR_UNAVAILABLE_WORKTREE")
        return
      }
      const binding = scratchBinding(true)
      if (binding !== undefined) event.env.CODEOPS_TMPDIR = binding
    })

    // ---------------------------------------------------------------------
    // Advisory guard: warn (non-blocking) if any edit tool targets
    // codeops/.codeops.yml, which is owned exclusively by the setup-codeops
    // skill.
    // ---------------------------------------------------------------------
    await ctx.tool.hook("execute.before", (event) => {
      const editTools = ["write", "edit", "apply_patch", "multiedit", "patch"]
      if (!editTools.includes(event.tool)) return

      const input = isRecord(event.input) ? event.input : undefined
      const filePath =
        (typeof input?.filePath === "string" ? input.filePath : undefined) ??
        (typeof input?.path === "string" ? input.path : undefined) ??
        ""

      if (filePath.includes("codeops/.codeops.yml")) {
        process.stderr.write(
          "CodeOps warning: codeops/.codeops.yml is the layout marker and is " +
            "owned by setup-codeops. Edit it only through the setup/migration " +
            "workflow (run the setup-codeops skill).\n"
        )
      }
    })

    // ---------------------------------------------------------------------
    // CodeOps RPC: expose the plugin identity and the live run snapshot for
    // the sidebar. Registration is feature-detected and never blocks the
    // plugin: builds without custom RPCs keep working unchanged, and the
    // sidebar simply stays hidden. When the host hands back an event emitter,
    // the registration binds it into the runtime, so accepted reports and
    // clears push live events to connected clients.
    // ---------------------------------------------------------------------
    try {
      const registered = await registerCodeOpsRpc(ctx, {
        pluginVersion: packageVersion,
        runtime: progress,
      })
      if (!registered) {
        warnContentFree(
          "The codeops status RPC is unavailable in this OpenCode build; " +
            "the sidebar status stays hidden."
        )
      }
    } catch {
      warnContentFree("Could not register the codeops status RPC.")
    }

    // ---------------------------------------------------------------------
    // Progress tool: let the agent report live task progress for the sidebar.
    // The tool registers behind feature-detection; on every failure the
    // plugin, the agent loop, and the Markdown execution plan keep working
    // exactly as before.
    // ---------------------------------------------------------------------
    try {
      const registered = await registerCodeOpsProgressTool(ctx, progress)
      if (!registered) {
        warnContentFree(
          "The codeops progress tool is unavailable in this OpenCode build; " +
            "the sidebar stays hidden."
        )
      }
    } catch {
      warnContentFree("Could not register the codeops progress tool.")
    }

    // ---------------------------------------------------------------------
    // /enhance: improve a question or research prompt, then run it. The
    // command registers behind feature-detection; a host without the command
    // API simply has no /enhance.
    // ---------------------------------------------------------------------
    try {
      const registered = await registerEnhanceCommand(ctx)
      if (!registered) {
        warnContentFree("The /enhance command is unavailable in this OpenCode build.")
      }
    } catch {
      warnContentFree("Could not register the /enhance command.")
    }

    // ---------------------------------------------------------------------
    // /deliver: hand one tracker issue to the CodeOps deliver skill. The
    // command registers behind feature-detection beside /enhance.
    // ---------------------------------------------------------------------
    try {
      const registered = await registerDeliverCommand(ctx)
      if (!registered) {
        warnContentFree("The /deliver command is unavailable in this OpenCode build.")
      }
    } catch {
      warnContentFree("Could not register the /deliver command.")
    }

    // ---------------------------------------------------------------------
    // Plugin cleanup: stop listening for events.
    // The runtime's scratch directory is deliberately left in place — other
    // sessions may still be using it. Other runtime directories also remain
    // untouched: age alone cannot establish that their sessions are inactive.
    // ---------------------------------------------------------------------
    return async () => {
      controller.abort()
    }
  },
})
