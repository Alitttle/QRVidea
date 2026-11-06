import { findLanguageConfig } from '@/common/utils/language-config'

export type EmbedLanguageContext = {
	defaultLanguage?: string
	batchLang?: string
}

/** 从 html lang / 浏览器语言解析嵌入默认语言与 SEO batch 用语种缩写 */
export function resolveEmbedLanguage(): EmbedLanguageContext {
	const browserLang = navigator.language || navigator.languages[0]
	const htmlLang = document.documentElement.lang

	let targetLanguage: string | undefined
	if (htmlLang) {
		targetLanguage = htmlLang.split('-')[0]
	} else if (browserLang) {
		targetLanguage = browserLang
	}

	if (!targetLanguage) {
		return {}
	}

	const languageConfig = findLanguageConfig(targetLanguage)
	if (!languageConfig) {
		return {}
	}

	return {
		defaultLanguage: languageConfig.name,
		batchLang: languageConfig.internalAbbreviation,
	}
}
