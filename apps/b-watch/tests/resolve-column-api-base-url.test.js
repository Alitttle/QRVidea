/**
 * Column API base URL helper smoke test.
 * Run: node --test --test-timeout=10000 tests/resolve-column-api-base-url.test.js
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const helperFile = path.join(process.cwd(), 'utils/resolveColumnApiBaseUrl.ts')

test('resolveColumnApiBaseUrl exports server/client aware helper', () => {
  const source = fs.readFileSync(helperFile, 'utf8')
  assert.match(source, /export function resolveColumnApiBaseUrl/)
  assert.match(source, /import\.meta\.server/)
  assert.match(source, /serviceApiDomain/)
  assert.match(source, /readClientPublicConfig/)
  assert.match(source, /__NUXT__/)
})
