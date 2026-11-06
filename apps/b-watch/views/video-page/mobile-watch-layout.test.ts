import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

test('pc video layout does not force 1280px min-width on small screens', async () => {
  const path = fileURLToPath(new URL('./pc-layout.vue', import.meta.url))
  const content = await readFile(path, 'utf8')
  assert.match(content, /min-width: 0/)
  assert.match(content, /@media \(min-width: 1280px\)/)
  assert.doesNotMatch(
    content,
    /\.p-pc-video-layout \{\s*box-sizing: border-box;\s*min-width: 1280px;/
  )
})

test('watch page uses mobile layout for mini viewport as well as UA', async () => {
  const path = fileURLToPath(new URL('./index.vue', import.meta.url))
  const content = await readFile(path, 'utf8')
  assert.match(content, /useMobileWatchLayout/)
  assert.match(content, /LayoutResponse\.Mini/)
  assert.match(content, /query\.preview/)
  assert.match(content, /!isAdminPreview\.value/)
  assert.match(content, /useIframeWatchLayout/)
  assert.match(content, /isWebsiteEmbed/)
  assert.match(content, /query\.embed/)
})

test('mobile watch landscape player contains video in the phone viewport', async () => {
  const layout = await readFile(
    fileURLToPath(new URL('./mobile-layout.vue', import.meta.url)),
    'utf8',
  )
  const hook = await readFile(
    fileURLToPath(
      new URL('../../components/video/video-player/mobile-item/use-mobile-player-item.ts', import.meta.url),
    ),
    'utf8',
  )
  assert.match(layout, /object-fit:\s*contain/)
  assert.doesNotMatch(layout, /-20%/)
  assert.match(layout, /position:\s*fixed/)
  assert.match(hook, /resetMobileWatchPlayerSize/)
  assert.match(hook, /webkitendfullscreen/)
  assert.match(hook, /c-mobile-player-item/)
  assert.doesNotMatch(hook, /p-mobile-video-layout__swiper/)
})

test('admin preview query forces iframe layout instead of mini mobile', async () => {
  const iframeLayout = await readFile(
    fileURLToPath(new URL('./iframe-layout.vue', import.meta.url)),
    'utf8',
  )
  const iframePlayer = await readFile(
    fileURLToPath(
      new URL('../../components/video/video-player/iframe-player.vue', import.meta.url),
    ),
    'utf8',
  )
  assert.match(iframeLayout, /query\.preview/)
  assert.match(iframeLayout, /v-if="!isAdminPreview"/)
  assert.match(iframeLayout, /position:\s*fixed/)
  assert.match(iframeLayout, /inset:\s*0/)
  assert.match(iframeLayout, /background:\s*#000/)
  assert.match(iframePlayer, /showTitle: !isAdminPreview\.value/)
  assert.match(iframePlayer, /showDescription: !isAdminPreview\.value/)
  assert.match(iframePlayer, /object-fit:\s*contain/)
})
