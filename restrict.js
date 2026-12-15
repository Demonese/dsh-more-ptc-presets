/** Hide the host-level workspace dependencies tool from this preset's Agents. */

/** Cordis plugin identity. */
export const name = 'more-ptc-presets-restrict'
/** Tool registry whose inherited tools this preset restricts. */
export const inject = ['tools']

/**
 * Deny the Desktop-only tool mounted by the web-app profile, in this preset's scope.
 * @param ctx - Preset plugin context.
 */
export function apply(ctx) {
  ctx.tools.restrict({ deny: ['load_workspace_dependencies'] })
}
