/**
 * PQYO-22640: player password panel copy must follow locale, not hardcoded English.
 *
 * Run: node --test --test-timeout=10000 tests/password-panel-i18n.test.js
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const panelFile = path.join(
  process.cwd(),
  '../kingsway-player/packages/vod/src/core/svelte/video-password-panel.svelte'
)

test('password panel uses i18n helper instead of hardcoded English chrome', () => {
  const src = fs.readFileSync(panelFile, 'utf8')
  assert.match(src, /getPasswordPanelCopy/)
  assert.match(src, /placeholder/)
  assert.doesNotMatch(src, /Access code required to view/)
})
