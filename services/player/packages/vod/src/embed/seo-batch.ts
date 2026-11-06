import { injectEmbedGoogleSEO } from '@/core/embed-google-seo'
import request from '@packages/utils/js/request'

type EmbedSeoBatchResponse = {
	statusCode?: number
	data?: {
		list?: Array<{
			sourceVideoId?: string
			googleSEOVideoObject?: object
		}>
	}
}

/**
 * 是否为另一项目（非墨西哥）的 kingswayvideo.com API 域名。
 * test-mexico.kingswayvideo.com 是墨西哥测试 API，允许使用。
 */
function isForeignKingswayApiDomain(domain: string): boolean {
	try {
		const host = new URL(
			domain.includes('://') ? domain : `https://${domain}`
		).hostname
		if (!host.endsWith('kingswayvideo.com')) {
			return false
		}
		return host !== 'test-mexico.kingswayvideo.com'
	} catch {
		return (
			/kingswayvideo\.com/i.test(domain) &&
			!/test-mexico\.kingswayvideo\.com/i.test(domain)
		)
	}
}

/**
 * 多实例或存在懒加载时，先批量拉取与单视频 JSON 同源的 googleSEOVideoObject 并注入 head。
 * 可通过 globalThis.__KINGSWAY_DISABLE_EMBED_SEO_BATCH__ = true 关闭。
 */
export async function prefetchEmbedGoogleSeoBatch(
	videoIds: string[],
	lang?: string,
	apiDomain?: string
) {
	const domain =
		apiDomain || (import.meta.env.VITE_API_DOMAIN as string | undefined)
	if (!domain || !videoIds.length || isForeignKingswayApiDomain(domain)) {
		return
	}
	const res = (await request.post(
		`${domain}/vod/player/embed-google-seo-batch`,
		{ videoIds, lang },
		{}
	)) as EmbedSeoBatchResponse
	if (res?.statusCode !== 200 || !res.data?.list?.length) {
		return
	}
	const entries = res.data.list
		.filter((row) => row.googleSEOVideoObject && row.sourceVideoId)
		.map((row) => ({
			sourceVideoId: row.sourceVideoId as string,
			googleSEOVideoObject: row.googleSEOVideoObject as object
		}))
	if (entries.length) {
		injectEmbedGoogleSEO(entries)
	}
}
