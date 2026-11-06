/**
 * Mobile password panel must be centered with horizontal inset,
 * not a full-bleed bottom sheet (keyboard covers bottom sheet).
 *
 * Run: timeout 45s node --experimental-strip-types --test src/core/svelte/video-password-panel.mobile-layout.test.ts
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const src = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), 'video-password-panel.svelte'),
  'utf8',
)

test('mobile password panel is vertically and horizontally centered', () => {
  assert.match(
    src,
    /\.kwplayer-password-panel--mobile\s*\{[^}]*justify-content:\s*center/s,
  )
  assert.match(
    src,
    /\.kwplayer-password-panel--mobile\s*\{[^}]*align-items:\s*center/s,
  )
  assert.doesNotMatch(
    src,
    /\.kwplayer-password-panel--mobile\s*\{[^}]*justify-content:\s*flex-end/s,
  )
})

test('mobile password sheet keeps horizontal padding and is not full-bleed', () => {
  assert.match(
    src,
    /\.kwplayer-password-panel__sheet\s*\{[^}]*padding:\s*24px/s,
  )
  assert.match(
    src,
    /\.kwplayer-password-panel__sheet\s*\{[^}]*width:\s*min\(320px,\s*100%\)/s,
  )
  assert.doesNotMatch(src, /kwplayer-password-panel__handle/)
})
