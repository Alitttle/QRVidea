import type { CtaInfo } from '@/types/video'
import { writable } from 'svelte/store'

export function createVideoInfoStore() {
	const showTitle = writable(false)
	const title = writable('')

	const showDescription = writable(false)
	const description = writable('')

	// 独立的 More 按钮与展开控制
	const showMore = writable(false)
	const moreBtnPosition = writable<'after-title' | 'after-description'>('after-description')
	const isDescriptionExpanded = writable(false)

	const showBrandLogo = writable(false)
	const brandLogo = writable('')

	const showCta = writable(false)
	const ctaInfo = writable<CtaInfo | undefined>()

	return {
		showTitle,
		title,
		showDescription,
		description,
		showMore,
		moreBtnPosition,
		isDescriptionExpanded,
		showBrandLogo,
		brandLogo,
		showCta,
		ctaInfo
	}
}
