import type VodPlayer from '@/vod-player'
import { getPixelWidth, shouldWaitEmbedWidth } from './element-size'
import { isInitPlayer } from './is-init-player'
import { createEmbedPlaceholder, preparePercentWidthHost, watchEmbedWidthReady } from './layout'
import { resolveEmbedLazyInit } from './lazy-policy'
import { shouldEnablePopoverPlay, watchEmbedSize } from './popover'

export type InitOneEmbedContext = {
	VodPlayerCtor: typeof VodPlayer
	embedCount: number
	defaultLanguage?: string
}

function readEmbedBackground(elem: HTMLElement, width: string) {
	const computedStyle = window.getComputedStyle(elem)
	return {
		backgroundImage: computedStyle.backgroundImage,
		backgroundColor: computedStyle.backgroundColor,
		backgroundSize: computedStyle.backgroundSize,
		backgroundPosition: computedStyle.backgroundPosition,
		backgroundRepeat: computedStyle.backgroundRepeat,
		width
	}
}

/** 初始化单个 [data-kingsway-player] 容器 */
export function initOneEmbed(elem: Element, ctx: InitOneEmbedContext) {
	if (isInitPlayer(elem)) {
		return
	}

	const vid = elem.getAttribute('data-kingsway-player')
	const width = elem.getAttribute('data-width') || '100%'
	const height = elem.getAttribute('data-height') || '100%'
	const fixedRatio = elem.getAttribute('data-fixed-ratio') || undefined
	if (!vid) {
		return
	}

	const htmlElem = elem as HTMLElement
	preparePercentWidthHost(htmlElem, width)
	const embedBackground = readEmbedBackground(htmlElem, width)
	const needWaitWidth = shouldWaitEmbedWidth(width) && !getPixelWidth(width)
	const cleanupPlaceholder = needWaitWidth
		? createEmbedPlaceholder(elem, height, fixedRatio)
		: () => {}

	const createPlayer = () => {
		if (isInitPlayer(elem)) {
			cleanupPlaceholder()
			return
		}

		cleanupPlaceholder()

		const popoverPlay =
			elem.getAttribute('data-popover-play') === 'true' ||
			shouldEnablePopoverPlay(elem, width, fixedRatio)

		const lazyInitUntilVisible = resolveEmbedLazyInit(
			elem.getAttribute('data-kingsway-lazy-init'),
			ctx.embedCount
		)

		const apiDomain = elem.getAttribute('data-api-domain') || undefined

		const player = new ctx.VodPlayerCtor(elem, {
			vid,
			width,
			height,
			popoverPlay,
			fixedRatio,
			isEmbed: true,
			lazyInitUntilVisible,
			autoPopoverPlayCheck: true,
			defaultLanguage: ctx.defaultLanguage,
			embedBackground,
			apiDomain,
			disableDataReport: true,
			videoInfo: {
				showTitle: false,
				showDescription: false
			}
		})

		watchEmbedSize(player, elem, width, fixedRatio)
	}

	if (needWaitWidth) {
		watchEmbedWidthReady(elem, createPlayer)
		return
	}

	createPlayer()
}
