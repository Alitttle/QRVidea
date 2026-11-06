/**
 * Cloudflare ping route must exist for Pages Function diagnostics.
 * Run: node --test --test-timeout=10000 tests/cf-ping-route.test.js
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')

test('server/routes/__cf_ping.get.ts exists', () => {
  const source = fs.readFileSync(
    path.join(root, 'server/routes/__cf_ping.get.ts'),
    'utf8',
  )
  assert.match(source, /ok:\s*true/)
})
