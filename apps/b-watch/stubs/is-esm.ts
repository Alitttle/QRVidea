/**
 * ESM-friendly shim for the `is` package (CJS default export breaks on workerd).
 * vue-types and others call `is.string` / `is.object` etc.
 */
function typeOf(val: unknown): string {
  return Object.prototype.toString.call(val).slice(8, -1).toLowerCase()
}

function isFn(name: string) {
  return (val: unknown) => typeOf(val) === name
}

const api = {
  arguments: isFn('arguments'),
  array: Array.isArray,
  boolean: (v: unknown) => typeof v === 'boolean',
  date: isFn('date'),
  defined: (v: unknown) => typeof v !== 'undefined',
  element: (v: unknown) => typeof HTMLElement !== 'undefined' && v instanceof HTMLElement,
  empty: (v: unknown) => {
    if (v == null) return true
    if (Array.isArray(v) || typeof v === 'string') return (v as string | unknown[]).length === 0
    if (typeof v === 'object') return Object.keys(v as object).length === 0
    return false
  },
  error: isFn('error'),
  fn: (v: unknown) => typeof v === 'function',
  function: (v: unknown) => typeof v === 'function',
  number: (v: unknown) => typeof v === 'number',
  object: (v: unknown) => v !== null && typeof v === 'object' && !Array.isArray(v),
  string: (v: unknown) => typeof v === 'string',
  symbol: (v: unknown) => typeof v === 'symbol',
  undefined: (v: unknown) => typeof v === 'undefined',
}

export default api
export const {
  arguments: isArguments,
  array,
  boolean,
  date,
  defined,
  element,
  empty,
  error,
  fn,
  function: isFunction,
  number,
  object,
  string,
  symbol,
  undefined: isUndefined,
} = api
