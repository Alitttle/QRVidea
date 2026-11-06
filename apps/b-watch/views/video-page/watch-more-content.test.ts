import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { hasWatchMoreBody } from './watch-more-content.ts'

test('watch more body is empty when description and related doc are missing', () => {
  assert.equal(hasWatchMoreBody({}), false)
  assert.equal(hasWatchMoreBody({ description: '  ', pdfUrl: '' }), false)
})

test('watch more body is present for description or related pdf', () => {
  assert.equal(hasWatchMoreBody({ description: '简介' }), true)
  assert.equal(hasWatchMoreBody({ pdfUrl: 'https://cdn.example/a.pdf' }), true)
  assert.equal(hasWatchMoreBody({ isOpenSummary: true }), true)
})

test('mobile more popup renders description and related document', async () => {
  const path = fileURLToPath(new URL('./mobile-layout.vue', import.meta.url))
  const content = await readFile(path, 'utf8')
  assert.match(content, /videoDescription/)
  assert.match(content, /p-mobile-video-layout__description/)
  assert.match(content, /SafeHtml/)
  assert.match(content, /:html="videoDescription"/)
  assert.match(content, /videoPdfUrl/)
  assert.match(content, /\$t\("video\.relatedDoc"\)/)
  assert.doesNotMatch(
    content,
    /<!-- description 变成 Meta description, 隐藏, 只出现在 meta 标签中 -->/,
  )
})

test('mobile popup opens when mounted with visible already true', async () => {
  const path = fileURLToPath(
    new URL('../../components/common/mobile-popup/mobile-popup.vue', import.meta.url),
  )
  const content = await readFile(path, 'utf8')
  assert.match(content, /immediate:\s*true/)
})

test('mobile player intercepts more clicks on every swipe item', async () => {
  const path = fileURLToPath(
    new URL(
      '../../components/video/video-player/mobile-item/use-mobile-player-item.ts',
      import.meta.url,
    ),
  )
  const content = await readFile(path, 'utf8')
  const moreIndex = content.indexOf('clickMoreCallback:')
  const seoIndex = content.indexOf(
    'props.videoId === videoDetail.value?.sourceVideoId',
  )
  assert.ok(moreIndex > 0, 'clickMoreCallback should be set')
  assert.match(content, /return true;/)
  assert.ok(
    moreIndex < seoIndex,
    'clickMoreCallback should not be gated on the SEO video id',
  )
})

test('es-ES related document label is Spanish', async () => {
  const path = fileURLToPath(
    new URL('../../composables/useAppI18n.ts', import.meta.url),
  )
  const content = await readFile(path, 'utf8')
  assert.match(content, /relatedDoc: 'Documento relacionado'/)
})

test('pc watch page shows video description', async () => {
  const path = fileURLToPath(new URL('./pc-layout.vue', import.meta.url))
  const content = await readFile(path, 'utf8')
  assert.match(content, /videoDescription/)
  assert.match(content, /p-pc-video-layout__player-description/)
  assert.doesNotMatch(
    content,
    /<!-- description 变成 Meta description, 隐藏, 只出现在 meta 标签中 -->/,
  )
})

test('description component renders rich-text html in a block container (PQYO-22491)', async () => {
  const path = fileURLToPath(
    new URL('../../components/common/description/index.vue', import.meta.url),
  )
  const content = await readFile(path, 'utf8')
  // <p v-html> 会把富文本简介的块级标签变成非法嵌套，导致 SSR 后简介丢失
  assert.doesNotMatch(content, /<p[^>]*v-html/)
  assert.match(content, /c-description__html"?\s+v-html|v-html="formattedContent"/)
})
