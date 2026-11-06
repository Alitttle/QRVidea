import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

test('column page defaults to catalog tab', async () => {
  const pagePath = fileURLToPath(new URL('./index.vue', import.meta.url))
  const content = await readFile(pagePath, 'utf8')

  assert.match(
    content,
    /const activeTab = ref<'detail' \| 'catalog'>\('catalog'\)/
  )
})
