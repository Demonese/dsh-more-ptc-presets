/** Hide host-level Agent Teams features from this preset's Agents. */

/** Cordis plugin identity. */
export const name = 'more-ptc-presets-restrict'
/** Registries whose inherited contributions this preset restricts. */
export const inject = ['tools', 'systemPrompt']

/** Host-level team task tools that this preset does not provide. */
const TEAM_TOOL_NAMES = ['team_task_create', 'team_task_list', 'team_task_get', 'team_task_update']
/** Host section that advertises Agent Teams and its subagent tools. */
const TEAM_POLICY_SECTION = 'team:policy'

/**
 * Deny inherited host tools and shadow the host Team policy within this preset's scope.
 * @param ctx - Preset plugin context.
 */
export function apply(ctx) {
  ctx.tools.restrict({ deny: ['load_workspace_dependencies', ...TEAM_TOOL_NAMES] })
  // A nearer registration shadows the host section; empty text withdraws its instructions.
  ctx.systemPrompt.section({
    name: TEAM_POLICY_SECTION,
    order: ctx.systemPrompt.getSectionOrder('TEAM_POLICY'),
    text: '',
  })
}
