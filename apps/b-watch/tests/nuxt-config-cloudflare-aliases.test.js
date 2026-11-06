/**
 * Private build typeCheck requires alias to be Record<string, string>, not `{}` with undefined values.
 * Run: node --test --test-timeout=10000 tests/nuxt-config-cloudflare-aliases.test.js
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = fs.readFileSync(path.join(root, 'nuxt.config.ts'), 'utf8')

test('cloudflareServerAliases is typed as Record<string, string>', () => {
  assert.match(
    source,
    /const cloudflareServerAliases:\s*Record<\s*string\s*,\s*string\s*>/,
  )
})
