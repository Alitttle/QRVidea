/**
 * Mobile password video: defaultLanguage must be a string, never a Vue Ref.
 * Passing Ref makes player password-panel i18n call .trim() on a non-string →
 * mount fails and the player root stays visibility:hidden (mobile black screen).
 *
 * Run: timeout 45s node --test tests/mobile-password-default-language.test.js
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = readFileSync(
  join(
    root,
    'components/video/video-player/mobile-item/use-mobile-player-item.ts',
  ),
  'utf8',
)

test('mobile player does not pass lang Ref as defaultLanguage', () => {
  assert.doesNotMatch(src, /defaultLanguage:\s*lang\b/)
  assert.match(src, /options\.defaultLanguage\s*=\s*defaultLanguage/)
})

test('mobile play click keeps poster when password panel failed to mount', () => {
  assert.match(src, /passwordPanelReady/)
  assert.match(
    src,
    /!needsPasswordInput\(\)\s*\|\|\s*passwordPanelReady/,
  )
})
