/**
 * Run: timeout 60s node --experimental-strip-types --test --test-timeout=10000 tests/viewer-blocked-error.test.js
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { isViewerBlockedHttpError } from '../utils/viewer-blocked-error.ts'

const __dirname = dirname(fileURLToPath(import.meta.url))

test('403 拉黑 is treated as blocked', () => {
  assert.equal(
    isViewerBlockedHttpError({
      statusCode: 403,
      data: { message: '您已被拉黑，无法访问' },
    }),
    true
  )
})

test('403 password error is not blocked', () => {
  assert.equal(
    isViewerBlockedHttpError({
      statusCode: 403,
      data: { message: '密码错误' },
    }),
    false
  )
})

test('subscribe and form-status send blocked users to /forbidden', () => {
  const columnApi = readFileSync(
    join(__dirname, '../apis/column.ts'),
    'utf8'
  )
  assert.match(columnApi, /isViewerBlockedHttpError/)
  assert.match(columnApi, /navigateTo\('\/forbidden'\)/)
})
