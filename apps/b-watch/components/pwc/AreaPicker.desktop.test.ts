import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

test('area picker uses desktop columns instead of a mobile bottom sheet on web', async () => {
  const vuePath = fileURLToPath(new URL('./AreaPicker.vue', import.meta.url))
  const content = await readFile(vuePath, 'utf8')

  assert.match(content, /pwc-area-picker__columns/)
  assert.match(content, /pwc-area-picker__mobile/)
  assert.match(content, /@media \(min-width: 768px\)/)
  assert.match(content, /onClickColumnItem/)
  assert.match(content, /getAreaColumns/)
})

test('es-ES region picker chrome is Spanish in useAppI18n', async () => {
  const i18nPath = fileURLToPath(new URL('../../composables/useAppI18n.ts', import.meta.url))
  const content = await readFile(i18nPath, 'utf8')

  assert.match(content, /chooseRegion: 'Selecciona la región'/)
  assert.match(content, /areaProvince: 'Estado'/)
  assert.match(content, /areaCity: 'Municipio'/)
  assert.match(content, /areaDistrict: 'Colonia'/)
  assert.match(content, /detailAddress: 'Dirección detallada'/)
})
