/**
 * Run: timeout 30s node --test --test-timeout=10000 --experimental-strip-types utils/is-international-phone.test.ts
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import {
  isInternationalPhone,
  normalizeInternationalPhone,
} from './is-international-phone.ts'

test('isInternationalPhone accepts CN 11-digit mobile numbers', () => {
  assert.equal(isInternationalPhone('13800138000'), true)
})

test('isInternationalPhone accepts Mexico 10-digit numbers and +52', () => {
  assert.equal(isInternationalPhone('5512345678'), true)
  assert.equal(isInternationalPhone('+52 55 1234 5678'), true)
  assert.equal(isInternationalPhone('+525512345678'), true)
})

test('isInternationalPhone rejects too-short numbers and those starting with 0', () => {
  assert.equal(isInternationalPhone('123456'), false)
  assert.equal(isInternationalPhone('0123456789'), false)
  assert.equal(isInternationalPhone('abc'), false)
  assert.equal(isInternationalPhone(''), false)
})

test('normalizeInternationalPhone strips spaces and dashes', () => {
  assert.equal(normalizeInternationalPhone('+52-55-1234-5678'), '+525512345678')
  assert.equal(isInternationalPhone('+52-55-1234-5678'), true)
})

test('column watch phone modal allows international numbers', async () => {
  const pagePath = fileURLToPath(new URL('../pages/column/[id]/index.vue', import.meta.url))
  const content = await readFile(pagePath, 'utf8')

  assert.match(content, /isInternationalPhone/)
  assert.match(content, /maxlength="16"/)
  assert.doesNotMatch(content, /maxlength="11"/)
  assert.doesNotMatch(content, /\^1\[3-9\]\\d\{9\}\$/)
})
