import assert from 'node:assert/strict'
import test from 'node:test'
import {
  detectLangFromAcceptLanguage,
  detectLangFromLocale,
  readAcceptLanguageHeader
} from './detectAppLang.ts'

test('maps traditional chinese locales to zh-TW', () => {
  assert.equal(detectLangFromLocale('zh-TW'), 'zh-TW')
  assert.equal(detectLangFromLocale('zh-HK'), 'zh-TW')
  assert.equal(detectLangFromLocale('zh-MO'), 'zh-TW')
})

test('maps known locales to app languages', () => {
  assert.equal(detectLangFromLocale('en-US'), 'en-US')
  assert.equal(detectLangFromLocale('ko-KR'), 'ko-KR')
  assert.equal(detectLangFromLocale('ja-JP'), 'ja-JP')
  assert.equal(detectLangFromLocale('zh-CN'), 'zh-CN')
})

test('maps spanish locales to es-ES', () => {
  assert.equal(detectLangFromLocale('es-ES'), 'es-ES')
  assert.equal(detectLangFromLocale('es-MX'), 'es-ES')
})

test('falls back to es-ES for unknown locale', () => {
  assert.equal(detectLangFromLocale('fr-FR'), 'es-ES')
  assert.equal(detectLangFromLocale(undefined), 'es-ES')
  assert.equal(detectLangFromLocale(null), 'es-ES')
})

test('reads Accept-Language from raw headers when the parsed map is empty', () => {
  assert.equal(
    readAcceptLanguageHeader({}, ['Host', '127.0.0.1', 'accept-language', 'en-US,en;q=0.9']),
    'en-US,en;q=0.9'
  )
  assert.equal(readAcceptLanguageHeader({ 'accept-language': 'es-MX' }), 'es-MX')
})

test('reads the preferred language from Accept-Language', () => {
  assert.equal(detectLangFromAcceptLanguage('en-US,en;q=0.9'), 'en-US')
  assert.equal(detectLangFromAcceptLanguage('es-MX,es;q=0.9,en;q=0.8'), 'es-ES')
  assert.equal(
    detectLangFromAcceptLanguage('fr-FR;q=0.2,en-US;q=0.8,zh-CN;q=0.5'),
    'en-US'
  )
  assert.equal(detectLangFromAcceptLanguage(undefined), 'es-ES')
})
