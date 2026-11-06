import type VodPlayer from '@/vod-player'
import { resolveEmbedLanguage } from './embed-language'
import { initOneEmbed } from './init-one-embed'
import { hasLazyInitAttr, shouldPrefetchEmbedSeo } from './lazy-policy'
import { prefetchEmbedGoogleSeoBatch } from './seo-batch'

const g = globalThis as typeof globalThis & { __KINGSWAY_EMBED_INIT_DONE__?: boolean }

/**
 * 处理代码嵌入：扫描 [data-kingsway-player]，可选批量 SEO，再逐容器初始化播放器。
 * 懒加载仅在此路径默认开启（多实例或 data-kingsway-lazy-init）；手写 new VodPlayer 不受影响。
 *
 * 注意：同一页面应只加载 **一次** 嵌入脚本（一个 &lt;script src="...vod-player.min.js"&gt;）。
 * 若像旧示例那样每个播放器后都插一遍脚本，bundle 会执行多次；此处用全局标记避免重复请求与重复初始化。
 */
export function initEmbed(VodPlayerCtor: typeof VodPlayer) {
	const elems = Array.from(document.querySelectorAll('[data-kingsway-player]'))
	if (elems.length === 0) {
		return
	}

	if (g.__KINGSWAY_EMBED_INIT_DONE__) {
		return
	}
	g.__KINGSWAY_EMBED_INIT_DONE__ = true

	const { defaultLanguage, batchLang } = resolveEmbedLanguage()
	const embedCount = elems.length
	const vids = [
		...new Set(
			elems.map((e) => e.getAttribute('data-kingsway-player')).filter((v): v is string => !!v)
		)
	]
	const hasLazyAttr = hasLazyInitAttr(elems)
	const prefetchSeo = shouldPrefetchEmbedSeo({ vids, embedCount, hasLazyAttr })

	const ctx = {
		VodPlayerCtor,
		embedCount,
		defaultLanguage
	}

	const startInit = () => {
		elems.forEach((elem) => initOneEmbed(elem, ctx))
	}

	if (prefetchSeo) {
		const apiDomain =
			elems
				.map((e) => e.getAttribute('data-api-domain'))
				.find((v): v is string => !!v) || undefined
		void prefetchEmbedGoogleSeoBatch(vids, batchLang, apiDomain)
			.catch((e) => {
				console.error('[kingsway-embed] embed-google-seo-batch failed', e)
			})
			.finally(startInit)
		return
	}

	startInit()
}
