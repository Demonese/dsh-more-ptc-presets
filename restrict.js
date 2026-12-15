/** Enforce the minimal-ptc tool allowlist for Agents and withdraw host-only prompt instructions. */

/** Cordis plugin identity. */
export const name = 'more-ptc-presets-restrict'
/** Services whose inherited contributions this preset controls. */
export const inject = ['tools', 'systemPrompt', 'agents']

/** Preset id this restrictor belongs to; keep in sync with presets/minimal-ptc.patch.yml config.id. */
const PRESET_ID = 'minimal-ptc'
/** Reserved PTC program entry; tools.restrict() cannot name it. */
const RUN_CODE_NAME = 'run_code'
/** Host section that advertises Agent Teams and its subagent tools. */
const TEAM_POLICY_SECTION = 'team:policy'
/** File tools mounted by tool-fs with its default configuration. */
const FILE_TOOL_NAMES = ['read', 'write', 'edit', 'apply_patch']
/** Background job tools mounted by tool-jobs. */
const JOB_TOOL_NAMES = ['job_output', 'job_list', 'job_kill']
/** Platform-specific shell tool; only one is mounted by the preset. */
const SHELL_TOOL_NAME = process.platform === 'win32' ? 'pwsh' : 'bash'
/** Image reader registered only when the host mounts attachment storage. */
const READ_IMAGE_TOOL_NAME = 'read_image'
/** Fragment of the validation error emitted for an unknown inherited tool. */
const UNKNOWN_INHERITED_TOOL_ERROR = 'unknown inherited tool'

/**
 * Build the positive tool allowlist for run_code.
 * Keep in sync with presets/minimal-ptc.patch.yml: tool-fs registers read_image
 * only when attachments is available, and tool-bash/tool-pwsh are mutually exclusive.
 * @param ctx - Preset plugin context.
 * @returns Allowed tool names, without run_code itself.
 */
function allowedToolNames(ctx) {
  const names = [...FILE_TOOL_NAMES, SHELL_TOOL_NAME, ...JOB_TOOL_NAMES]
  if (ctx.get('attachments') !== undefined) names.push(READ_IMAGE_TOOL_NAME)
  return names
}

/**
 * Whether tools.restrict() rejected the allowlist only because read_image is not registered.
 * @param error - Error thrown by tools.restrict().
 * @returns True when the core allowlist can be retried without read_image.
 */
function isMissingReadImageError(error) {
  const message = error instanceof Error ? error.message : String(error)
  return message.includes(UNKNOWN_INHERITED_TOOL_ERROR) && message.includes(`"${READ_IMAGE_TOOL_NAME}"`)
}

/**
 * Install the positive tool allowlist and shadow host Team policy within this preset's scope.
 * @param ctx - Preset plugin context.
 */
export function apply(ctx) {
  // A nearer registration shadows the host section; empty text withdraws its instructions.
  ctx.systemPrompt.section({
    name: TEAM_POLICY_SECTION,
    order: ctx.systemPrompt.getSectionOrder('TEAM_POLICY'),
    text: '',
  })

  /** @type {Map<object, { allowed: Set<string>, dispose: () => void, installed: boolean, omittedReadImage?: boolean }>} */
  const masks = new Map()
  let readImageFallbackReported = false

  const warn = (message) => {
    try {
      ctx.logger?.warn(message)
    } catch {
      // Logging must never affect tool policy or mask bookkeeping.
    }
  }

  const restrictAgent = (agent) => {
    const names = allowedToolNames(ctx)
    try {
      return {
        allowed: new Set(names),
        dispose: agent.ctx.tools.restrict({ allow: names }),
        installed: true,
      }
    } catch (error) {
      // read_image may be absent even when attachments exists; keep the core
      // allowlist working but fail closed when a required tool name is missing.
      if (!names.includes(READ_IMAGE_TOOL_NAME) || !isMissingReadImageError(error)) throw error
      const reduced = names.filter((name) => name !== READ_IMAGE_TOOL_NAME)
      let dispose
      try {
        dispose = agent.ctx.tools.restrict({ allow: reduced })
      } catch {
        throw error
      }
      return { allowed: new Set(reduced), dispose, installed: true, omittedReadImage: true }
    }
  }

  const mask = (agent) => {
    const existing = masks.get(agent)
    if (existing !== undefined) {
      if (existing.installed) return
      // A previous cleanup failed; retry it before installing a fresh restriction
      // so stale restrictions cannot stack.
      try {
        existing.dispose()
      } catch (error) {
        warn(`minimal-ptc: could not retry the previous tool allowlist cleanup: ${String(error)}`)
        return
      }
      masks.delete(agent)
    }
    const entry = restrictAgent(agent)
    masks.set(agent, entry)
    if (entry.omittedReadImage && !readImageFallbackReported) {
      readImageFallbackReported = true
      warn('minimal-ptc: read_image is not registered; omitted it from the tool allowlist.')
    }
  }

  const unmask = (agent) => {
    const entry = masks.get(agent)
    if (entry === undefined) return
    try {
      entry.dispose()
    } catch (error) {
      entry.installed = false
      warn(`minimal-ptc: could not remove the tool allowlist: ${String(error)}`)
      return
    }
    masks.delete(agent)
  }

  // The guard checks each Agent's effective allowlist and fails closed until that
  // allowlist is installed, so an omitted read_image does not stay executable.
  ctx.tools.guard((execution) => {
    const entry = execution.agent === undefined ? undefined : masks.get(execution.agent)
    if (entry?.installed !== true) {
      return {
        reason: 'The minimal-ptc tool allowlist is not active for this Agent; no tools may run until it is re-applied.',
      }
    }
    if (execution.name === RUN_CODE_NAME || entry.allowed.has(execution.name)) return undefined
    return {
      reason: `The tool "${execution.name}" is not in this Agent's minimal-ptc tool allowlist.`,
    }
  })

  // agent/created is serial and runs before the first ToolStep capture and prompt assembly.
  ctx.on('agent/created', ({ agent }) => {
    mask(agent)
  })

  // Covers live preset switches and retries a mask that could not be installed at creation.
  // A running status is emitted before the driver starts its next step.
  ctx.on('agent/status', ({ agent, status }) => {
    if (status !== 'running') return
    try {
      mask(agent)
    } catch (error) {
      warn(`minimal-ptc: could not apply the tool allowlist: ${String(error)}`)
    }
  })

  // The only event available when a live Agent changes presets. Remove a mask when
  // leaving this preset or when the same preset id is selected while idle (for
  // example, a new preset revision). First-turn composition fires while running and
  // must not remove the mask.
  ctx.on('agent-preset/selected', (sessionId, agentPreset) => {
    const agent = ctx.agents.get(sessionId)
    if (agent === undefined) return
    if (agentPreset !== PRESET_ID || agent.status === 'idle') unmask(agent)
  }, { global: true })

  ctx.on('agent/disposed', ({ agent }) => {
    unmask(agent)
  })

  // Final fail-closed boundary. ToolStep capture and prompt assembly have already run
  // here, but throwing before next() stops any model request. The turn error path
  // returns claimed input to the inbox; the preset may already be locked to this session.
  ctx.on('agent/pre-step', async ({ agent }, next) => {
    if (masks.get(agent)?.installed !== true) {
      throw new Error(
        'minimal-ptc: the tool allowlist is not active for this agent; refusing to start a model step. '
          + 'Check the preset tool configuration or plugin errors, then retry or start a new session.',
      )
    }
    return next()
  }, { prepend: true })

  // Agent-scope registrations have a second owner; release them if this preset
  // plugin unloads or is replaced.
  ctx.effect(() => () => {
    for (const agent of [...masks.keys()]) unmask(agent)
  }, 'minimal-ptc: allow masks')
}
