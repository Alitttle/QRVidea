/** Minimal debug stub (CJS default interop breaks on workerd). */
function createDebug(_namespace?: string) {
  const log = (..._args: unknown[]) => undefined
  log.enabled = false
  return log
}
createDebug.enable = () => undefined
createDebug.disable = () => undefined
createDebug.enabled = () => false

export default createDebug
export { createDebug as debug }
