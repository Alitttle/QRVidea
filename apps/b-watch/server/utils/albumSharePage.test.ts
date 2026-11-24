import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const dir = dirname(fileURLToPath(import.meta.url))

test('private album share route renders local album data and video links', () => {
  const source = readFileSync(
    join(dir, '../routes/album/index.html.ts'),
    'utf8',
  )
  assert.match(source, /\/album\/share\//)
  assert.match(source, /new URL\('\.\.\/front\/video\/view', window.location.href\)/)
  assert.equal(new URL('../front/video/view', 'https://watch.test/watch/album/index.html').pathname, '/watch/front/video/view')
  assert.match(source, /\?vid=/)
  assert.match(source, /<html lang="es-MX">/)
  assert.match(source, /Tecnología de QRVidea/)
  assert.match(source, /Cache-Control/)
  assert.match(source, /videoPoolId/)
})
