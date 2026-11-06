/**
 * Qrveo platform watch hosts must be recognized.
 * Run: node --test --test-timeout=10000 tests/qrveo-platform-hosts.test.js
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')

test('PLATFORM_DEFAULT_HOSTS includes Qrveo Pages and CNAME hosts', () => {
  const source = fs.readFileSync(
    path.join(root, 'server/utils/platformWatchConfig.ts'),
    'utf8',
  )
  for (const host of [
    'qrveo-front-pre.pages.dev',
    'qrveo-front.pages.dev',
    'pre-v.qrveo.com',
    'v.qrveo.com',
  ]) {
    assert.match(source, new RegExp(`'${host.replace(/\./g, '\\.')}'`))
  }
})

test('use-location treats Qrveo platform hosts as non-cname', () => {
  const source = fs.readFileSync(
    path.join(root, 'hooks/use-location/index.ts'),
    'utf8',
  )
  assert.match(source, /v\.qrveo\.com/)
  assert.match(source, /pre-v\.qrveo\.com/)
  assert.match(source, /qrveo-front\.pages\.dev/)
  assert.match(source, /isPlatformWatchHost/)
})

test('CF build/deploy scripts map pre and prod Qrveo domains', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  assert.match(pkg.scripts['build:cf:pre'], /pre-v\.qrveo\.com/)
  assert.match(pkg.scripts['build:cf:pre'], /pre-api\.qrveo\.com/)
  assert.match(pkg.scripts['build:cf:prod'], /NUXT_PUBLIC_WATCH_DOMAIN=https:\/\/v\.qrveo\.com/)
  assert.equal(pkg.scripts['deploy:cf:pre'], 'wrangler pages deploy dist --branch=main')
  assert.match(pkg.scripts['deploy:cf:prod'], /wrangler\.prod\.toml/)
  const preToml = fs.readFileSync(path.join(root, 'wrangler.toml'), 'utf8')
  const prodToml = fs.readFileSync(path.join(root, 'wrangler.prod.toml'), 'utf8')
  assert.match(preToml, /name\s*=\s*"qrveo-front-pre"/)
  assert.match(prodToml, /name\s*=\s*"qrveo-front"/)
  assert.match(preToml, /NUXT_CLIENT_API_DOMAIN\s*=\s*"https:\/\/pre-api\.qrveo\.com"/)
  assert.match(prodToml, /NUXT_CLIENT_API_DOMAIN\s*=\s*"https:\/\/api\.qrveo\.com"/)
})
