import assert from 'node:assert/strict'
import test from 'node:test'
import { formatAppI18nMessage } from './useAppI18n.ts'

test('watch form validation strings are localized (en-US)', () => {
  assert.equal(
    formatAppI18nMessage('en-US', 'msgPleaseSelectRegion'),
    'Please select a region'
  )
  assert.equal(
    formatAppI18nMessage('en-US', 'msgPleaseInputLabel', { label: 'Email' }),
    'Please enter Email'
  )
  assert.equal(
    formatAppI18nMessage('en-US', 'fillField', { label: 'Full name' }),
    'Please fill in Full name'
  )
  assert.equal(formatAppI18nMessage('en-US', 'detailAddress'), 'Detailed address')
  assert.equal(
    formatAppI18nMessage('es-ES', 'viewCount', { count: 12 }),
    '12 visualizaciones'
  )
  assert.equal(
    formatAppI18nMessage('es-ES', 'likeCount', { count: 8 }),
    '8 me gusta'
  )
})

test('watch form validation strings fall back for unknown keys', () => {
  assert.equal(formatAppI18nMessage('en-US', '___missing___'), '___missing___')
})

test('zh-CN form helper keys use {label} placeholder for fillField', () => {
  assert.match(formatAppI18nMessage('zh-CN', 'fillField', { label: '姓名' }), /姓名/)
})

test('es-ES region picker chrome is Spanish', () => {
  assert.equal(formatAppI18nMessage('es-ES', 'chooseRegion'), 'Selecciona la región')
  assert.equal(formatAppI18nMessage('es-ES', 'msgPleaseSelectRegion'), 'Selecciona la región')
  assert.equal(formatAppI18nMessage('es-ES', 'detailAddress'), 'Dirección detallada')
  assert.equal(formatAppI18nMessage('es-ES', 'areaProvince'), 'Estado')
  assert.equal(formatAppI18nMessage('es-ES', 'areaCity'), 'Municipio')
  assert.equal(formatAppI18nMessage('es-ES', 'areaDistrict'), 'Colonia')
  assert.equal(formatAppI18nMessage('es-ES', 'cancel'), 'Cancelar')
  assert.equal(formatAppI18nMessage('es-ES', 'confirm'), 'Aceptar')
  assert.equal(formatAppI18nMessage('es-ES', 'relatedDoc'), 'Documento relacionado')
})

test('es-ES password gate and catalog footer are Spanish', () => {
  assert.equal(formatAppI18nMessage('es-ES', 'enterPasswordTitle'), 'Introduce la contraseña')
  assert.equal(formatAppI18nMessage('es-ES', 'placeholderPassword'), 'Introduce la contraseña')
  assert.equal(formatAppI18nMessage('es-ES', 'toastEnterPassword'), 'Introduce la contraseña')
  assert.equal(formatAppI18nMessage('es-ES', 'toastWrongPassword'), 'Contraseña incorrecta')
  assert.equal(formatAppI18nMessage('es-ES', 'allVideosLoaded'), 'Se cargaron todos los videos')
})
