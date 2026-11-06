import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getPasswordPanelCopy,
  resolvePasswordPanelLocale
} from './password-panel-i18n.ts'

test('browser Spanish maps to Spanish password copy', () => {
  assert.equal(resolvePasswordPanelLocale({ browserLang: 'es-MX' }), 'es')
  const copy = getPasswordPanelCopy('es')
  assert.equal(copy.title, 'Se requiere un código de acceso para ver')
  assert.equal(copy.placeholder, 'Introduce la contraseña')
  assert.equal(copy.confirm, 'Confirmar')
  assert.equal(copy.verifying, 'Verificando...')
})

test('explicit player language wins over English browser', () => {
  assert.equal(
    resolvePasswordPanelLocale({ hint: 'Spanish', browserLang: 'en-US' }),
    'es'
  )
  assert.equal(
    resolvePasswordPanelLocale({ hint: 'Chinese', browserLang: 'en-US' }),
    'zh'
  )
})

test('unknown locale falls back to Spanish for Mexico', () => {
  assert.equal(resolvePasswordPanelLocale({ browserLang: 'fr-FR' }), 'es')
})

test('non-string hint does not throw (Vue Ref / number must be ignored)', () => {
  assert.equal(
    resolvePasswordPanelLocale({
      hint: { value: 'Spanish' } as unknown as string,
      browserLang: 'es-MX',
    }),
    'es',
  )
  assert.equal(
    resolvePasswordPanelLocale({
      hint: 123 as unknown as string,
      browserLang: 'en-US',
    }),
    'en',
  )
})

test('Chinese and English copy stay distinct', () => {
  assert.equal(getPasswordPanelCopy('zh').placeholder, '请输入密码')
  assert.equal(getPasswordPanelCopy('en').placeholder, 'Enter password')
})

test('password panel converges core english errors into locale copy (PQYO-22640)', async () => {
	const { readFile } = await import('node:fs/promises')
	const { fileURLToPath } = await import('node:url')
	const path = fileURLToPath(
		new URL('../svelte/video-password-panel.svelte', import.meta.url)
	)
	const source = await readFile(path, 'utf8')
	assert.match(source, /errorMessage = copy\.verifyFailed/)
	assert.doesNotMatch(source, /errorMessage = error instanceof Error \? error\.message/)
})
