export type PasswordPanelLocale = 'es' | 'en' | 'zh' | 'zh-TW' | 'ja' | 'ko'

export type PasswordPanelCopy = {
	title: string
	placeholder: string
	confirm: string
	verifying: string
	emptyPassword: string
	verifyFailed: string
}

const COPY: Record<PasswordPanelLocale, PasswordPanelCopy> = {
	es: {
		title: 'Se requiere un código de acceso para ver',
		placeholder: 'Introduce la contraseña',
		confirm: 'Confirmar',
		verifying: 'Verificando...',
		emptyPassword: 'Introduce la contraseña',
		verifyFailed: 'No se pudo verificar la contraseña'
	},
	en: {
		title: 'Access code required to view',
		placeholder: 'Enter password',
		confirm: 'Confirm',
		verifying: 'Verifying...',
		emptyPassword: 'Please enter the access code',
		verifyFailed: 'Password verification failed'
	},
	zh: {
		title: '观看需输入访问密码',
		placeholder: '请输入密码',
		confirm: '确定',
		verifying: '验证中...',
		emptyPassword: '请输入密码',
		verifyFailed: '密码验证失败'
	},
	'zh-TW': {
		title: '觀看需輸入訪問密碼',
		placeholder: '請輸入密碼',
		confirm: '確定',
		verifying: '驗證中...',
		emptyPassword: '請輸入密碼',
		verifyFailed: '密碼驗證失敗'
	},
	ja: {
		title: '視聴するにはアクセスコードが必要です',
		placeholder: 'パスワードを入力してください',
		confirm: '確定',
		verifying: '確認中...',
		emptyPassword: 'パスワードを入力してください',
		verifyFailed: 'パスワードの確認に失敗しました'
	},
	ko: {
		title: '시청하려면 액세스 코드가 필요합니다',
		placeholder: '비밀번호를 입력하세요',
		confirm: '확인',
		verifying: '확인 중...',
		emptyPassword: '비밀번호를 입력해 주세요',
		verifyFailed: '비밀번호 확인에 실패했습니다'
	}
}

const NAME_TO_LOCALE: Record<string, PasswordPanelLocale> = {
	spanish: 'es',
	english: 'en',
	chinese: 'zh',
	korean: 'ko',
	japanese: 'ja'
}

function mapTokenToLocale(token?: string | null): PasswordPanelLocale | undefined {
	if (token == null || typeof token !== 'string') return undefined
	const raw = token.trim()
	if (!raw) return undefined
	const named = NAME_TO_LOCALE[raw.toLowerCase()]
	if (named) return named
	const lang = raw.toLowerCase().replace(/_/g, '-')
	if (lang.startsWith('es')) return 'es'
	if (lang.startsWith('en')) return 'en'
	if (lang.startsWith('ko')) return 'ko'
	if (lang.startsWith('ja')) return 'ja'
	if (lang.startsWith('zh-tw') || lang.startsWith('zh-hk') || lang.startsWith('zh-mo')) {
		return 'zh-TW'
	}
	if (lang.startsWith('zh')) return 'zh'
	return undefined
}

/**
 * Resolve password-panel locale.
 * Explicit player/page language wins; otherwise follow the browser; Mexico default is Spanish.
 */
export function resolvePasswordPanelLocale(input?: {
	hint?: string | null
	browserLang?: string | null
}): PasswordPanelLocale {
	return (
		mapTokenToLocale(input?.hint) ||
		mapTokenToLocale(input?.browserLang) ||
		'es'
	)
}

export function getPasswordPanelCopy(locale: string): PasswordPanelCopy {
	if (locale in COPY) {
		return COPY[locale as PasswordPanelLocale]
	}
	return COPY.es
}

export function resolveBrowserLanguage(): string | undefined {
	if (typeof navigator === 'undefined') return undefined
	return navigator.language || navigator.languages?.[0]
}
