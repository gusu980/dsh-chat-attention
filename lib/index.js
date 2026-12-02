/**
 * Host half of dsh-chat-attention.
 *
 * All work happens in the browser: the stream is decorated from what is already
 * on screen, so this half only needs its Loader row to exist — dsh-client-modules
 * discovers `dsh.client` by walking the enabled rows' manifests, and without a
 * mounted row the browser bundle is never served.
 *
 * Deliberately declares no `inject`: a host service dependency would leave the
 * row pending in profiles that do not compose that service.
 */

/** Stable plugin name; matches the row id in cordis.patch.yml. */
export const name = 'dsh-chat-attention'

/** No host-side setup. */
export function apply() {}
