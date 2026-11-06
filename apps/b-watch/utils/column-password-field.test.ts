import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import {
  keyboardInsetPx,
  resolvePasswordFieldValue,
} from './column-password-field.ts'

test('resolvePasswordFieldValue prefers live DOM value over empty v-model', () => {
  assert.equal(resolvePasswordFieldValue({ value: 'secret ' }, ''), 'secret')
  assert.equal(resolvePasswordFieldValue({ value: '' }, ' bound '), 'bound')
  assert.equal(resolvePasswordFieldValue(null, '  '), '')
})

test('keyboardInsetPx lifts bottom sheet above the software keyboard', () => {
  assert.equal(keyboardInsetPx(null, 800), 0)
  assert.equal(keyboardInsetPx({ height: 500, offsetTop: 0 }, 800), 300)
  assert.equal(keyboardInsetPx({ height: 500, offsetTop: 50 }, 800), 250)
})

test('column password modal syncs DOM value and lifts for keyboard', async () => {
  const path = fileURLToPath(new URL('../pages/column/[id]/index.vue', import.meta.url))
  const content = await readFile(path, 'utf8')
  assert.match(content, /resolvePasswordFieldValue/)
  assert.match(content, /keyboardInsetPx/)
  assert.match(content, /passwordInputEl/)
  assert.match(content, /pendingPassword\.value = password/)
  assert.match(content, /passwordKeyboardInset/)
})
