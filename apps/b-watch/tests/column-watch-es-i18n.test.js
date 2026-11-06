/**
 * PQYO-22498: column watch Spanish copy for password gate and catalog footer.
 *
 * Run: node --test --test-timeout=10000 tests/column-watch-es-i18n.test.js
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

test('column watch es-ES password gate copy is Spanish', () => {
  const src = fs.readFileSync(
    path.join(process.cwd(), 'composables/useAppI18n.ts'),
    'utf8'
  )
  assert.match(src, /enterPasswordTitle: 'Introduce la contraseña'/)
  assert.match(src, /placeholderPassword: 'Introduce la contraseña'/)
  assert.match(src, /allVideosLoaded: 'Se cargaron todos los videos'/)
})
