/** Keep server redirects and direct links within the configured Nuxt mount. */
export function withWatchBase(path: string, base = '/'): string {
  const prefix = '/' + base.split('/').filter(Boolean).join('/')
  const clean = '/' + path.replace(/^\/+/, '')
  if (prefix === '/' || clean === prefix || clean.startsWith(prefix + '/')) return clean
  return prefix + clean
}
export function withoutWatchBase(path: string, base = '/'): string {
  const prefix = '/' + base.split('/').filter(Boolean).join('/')
  if (prefix !== '/' && (path === prefix || path.startsWith(prefix + '/'))) return path.slice(prefix.length) || '/'
  return path
}
