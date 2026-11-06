/**
 * Cloudflare Pages scripts must exist and avoid OSS CDN publicPath.
 * Run: node --test --test-timeout=10000 tests/package-cf-scripts.test.js
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))

test('package.json has cloudflare-pages build / preview / deploy scripts', () => {
  assert.match(pkg.scripts['build:cf'], /NITRO_PRESET=cloudflare-pages/)
  assert.doesNotMatch(pkg.scripts['build:cf'], /NUXT_BUILD_ENV=/)
  assert.match(pkg.scripts['build:cf:pre'], /pre-api\.qrveo\.com/)
  assert.doesNotMatch(pkg.scripts['build:cf:pre'], /NUXT_BUILD_ENV=/)
  assert.match(pkg.scripts['build:cf:prod'], /api\.qrveo\.com/)
  assert.doesNotMatch(pkg.scripts['build:cf:prod'], /NUXT_BUILD_ENV=/)
  assert.equal(pkg.scripts['preview:cf'], 'wrangler pages dev dist')
  assert.equal(pkg.scripts['deploy:cf:pre'], 'wrangler pages deploy dist --branch=main')
  assert.match(pkg.scripts['deploy:cf:prod'], /wrangler\.prod\.toml/)
  assert.equal(pkg.scripts['deploy:cf'], 'npm run deploy:cf:prod')
  assert.ok(pkg.devDependencies.wrangler)
})

test('wrangler.toml enables nodejs_compat for Pages SSR', () => {
  const toml = fs.readFileSync(path.join(root, 'wrangler.toml'), 'utf8')
  assert.match(toml, /name\s*=\s*"qrveo-front-pre"/)
  assert.match(toml, /nodejs_compat/)
  assert.match(toml, /no_nodejs_compat_v2/)
  assert.match(toml, /pages_build_output_dir\s*=\s*"dist"/)
  assert.match(toml, /\[vars\]/)
  assert.match(toml, /NUXT_ENV_NAME\s*=\s*"pre"/)
  assert.match(toml, /NUXT_SERVICE_API_DOMAIN\s*=\s*"https:\/\/pre-api\.qrveo\.com"/)
  assert.match(toml, /NUXT_PUBLIC_WATCH_DOMAIN\s*=\s*"https:\/\/pre-v\.qrveo\.com"/)
})

test('wrangler.prod.toml targets production Pages project', () => {
  const toml = fs.readFileSync(path.join(root, 'wrangler.prod.toml'), 'utf8')
  assert.match(toml, /name\s*=\s*"qrveo-front"/)
  assert.match(toml, /nodejs_compat/)
  assert.match(toml, /no_nodejs_compat_v2/)
  assert.match(toml, /\[vars\]/)
  assert.match(toml, /NUXT_ENV_NAME\s*=\s*"prod"/)
  assert.match(toml, /NUXT_SERVICE_API_DOMAIN\s*=\s*"https:\/\/api\.qrveo\.com"/)
  assert.match(toml, /NUXT_PUBLIC_WATCH_DOMAIN\s*=\s*"https:\/\/v\.qrveo\.com"/)
})
