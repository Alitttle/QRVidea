/**
 * 嵌入场景懒加载策略（仅 initEmbed 使用；手写 new VodPlayer 不传参则不走）。
 * - 显式 false：不懒加载
 * - 显式 true，或同页 ≥2 个嵌入：懒加载
 * - 单嵌入且未写属性：立即初始化（与改造前一致）
 */
export function resolveEmbedLazyInit(
	lazyAttr: string | null,
	embedCount: number
): boolean | undefined {
	const lazyExplicitOn = lazyAttr === 'true' || lazyAttr === '1'
	const lazyExplicitOff = lazyAttr === 'false' || lazyAttr === '0'

	if (lazyExplicitOff) {
		return undefined
	}
	if (lazyExplicitOn || embedCount >= 2) {
		return true
	}
	return undefined
}

export function hasLazyInitAttr(elems: Element[]) {
	return elems.some((el) => {
		const v = el.getAttribute('data-kingsway-lazy-init')
		return v === 'true' || v === '1'
	})
}

export function shouldPrefetchEmbedSeo(options: {
	vids: string[]
	embedCount: number
	hasLazyAttr: boolean
}) {
	const g = globalThis as typeof globalThis & {
		__KINGSWAY_DISABLE_EMBED_SEO_BATCH__?: boolean
	}
	const { vids, embedCount, hasLazyAttr } = options
	return (
		!g.__KINGSWAY_DISABLE_EMBED_SEO_BATCH__ &&
		vids.length > 0 &&
		(vids.length >= 2 || hasLazyAttr || embedCount >= 2)
	)
}
