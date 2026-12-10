// @ts-check
/**
 * Builds a name that won't collide with data created by other tests running in parallel.
 * e.g. uniqueName('invoice') → "invoice-1765380000000-k3x9"
 *
 * @param {string} prefix
 */
export function uniqueName(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}
