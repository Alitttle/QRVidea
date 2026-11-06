/**
 * Cloudflare Pages 不支持 `wrangler pages deploy -c <file>`。
 * 发布前把 wrangler.<env>.toml 复制为 wrangler.toml，再执行 deploy。
 *
 * Usage: node scripts/deploy-cf-pages.mjs <pre|prod>
 */
import { copyFileSync, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const ALLOWED = new Set(['pre', 'prod'])
const env = process.argv[2]

if (!ALLOWED.has(env)) {
  console.error('Usage: node scripts/deploy-cf-pages.mjs <pre|prod>')
  process.exit(1)
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const src = resolve(root, `wrangler.${env}.toml`)
const dest = resolve(root, 'wrangler.toml')

if (!existsSync(src)) {
  console.error(`Missing config: ${src}`)
  process.exit(1)
}

copyFileSync(src, dest)
console.log(`[deploy-cf-pages] copied wrangler.${env}.toml → wrangler.toml`)

const wranglerBin = resolve(root, 'node_modules/.bin/wrangler')
const result = spawnSync(
  wranglerBin,
  ['pages', 'deploy', 'dist', '--branch=main'],
  { cwd: root, stdio: 'inherit' },
)

if (result.error) {
  console.error(result.error)
  process.exit(1)
}

process.exit(result.status ?? 1)
