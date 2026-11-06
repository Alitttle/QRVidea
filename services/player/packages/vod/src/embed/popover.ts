import type VodPlayer from '@/vod-player'
import { isMobile } from '@packages/utils/js'
import { getEmbedElementSize, hasValidEmbedSize } from './element-size'
import { observeUntil } from './resize-observe'

/** 根据当前容器尺寸和传参，判断是否应该切换为 popover 播放 */
export function shouldEnablePopoverPlay(elem: Element, width: string, fixedRatio?: string) {
	const { width: elemWidth, height: elemHeight } = getEmbedElementSize(elem)
	const dataWidth = width.includes('px') ? parseInt(width.replace('px', ''), 10) : null

	if (!isMobile && ((elemWidth > 0 && elemWidth < 200) || (dataWidth && dataWidth < 200))) {
		return true
	}

	if (isMobile && elemWidth > 0 && elemHeight > 0 && elemWidth > elemHeight) {
		return true
	}

	if (isMobile && fixedRatio === '16 / 9') {
		return true
	}

	return false
}

/** 在实例创建后补做一次 popover 判定，支持后续动态切换 */
export function enablePopoverPlay(
	player: VodPlayer,
	elem: Element,
	width: string,
	fixedRatio?: string
) {
	if (player.playerOptions?.popoverPlay) {
		return true
	}

	if (!shouldEnablePopoverPlay(elem, width, fixedRatio)) {
		return false
	}

	if (player.playerOptions) {
		player.playerOptions.popoverPlay = true
	}
	player.player?.store?.popoverPlay.set(true)

	return true
}

/** 仅在初始化时拿不到有效尺寸的情况下才继续观察，避免无意义监听 */
export function watchEmbedSize(
	player: VodPlayer,
	elem: Element,
	width: string,
	fixedRatio?: string
) {
	if (enablePopoverPlay(player, elem, width, fixedRatio) || hasValidEmbedSize(elem)) {
		return
	}

	observeUntil(elem, () => {
		return enablePopoverPlay(player, elem, width, fixedRatio) || hasValidEmbedSize(elem)
	})
}
