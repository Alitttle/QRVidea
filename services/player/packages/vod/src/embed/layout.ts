import { getEmbedElementSize, shouldWaitEmbedWidth } from './element-size'
import { observeUntil } from './resize-observe'

function isFlexContainer(display: string) {
	return display === 'flex' || display === 'inline-flex'
}

function isColumnDirection(direction: string) {
	return direction === 'column' || direction === 'column-reverse'
}

/**
 * 百分比宽度在「纵向 flex + align-items:center」里会按内容收缩。
 * 把最近的 flex 子项拉满，让 100% 有真实参照，而不是落到播放器默认 640px。
 */
export function stretchPercentWidthAncestor(host: HTMLElement) {
	let child: HTMLElement = host
	let node = host.parentElement

	while (node && node !== document.documentElement) {
		const cs = getComputedStyle(node)
		if (isFlexContainer(cs.display) && isColumnDirection(cs.flexDirection)) {
			if (cs.alignItems !== 'stretch' && cs.alignItems !== 'normal' && !child.style.alignSelf) {
				child.style.alignSelf = 'stretch'
			}
			break
		}
		child = node
		node = node.parentElement
	}
}

/** 百分比嵌码：宿主写上 width，并解开父级居中收缩 */
export function preparePercentWidthHost(host: HTMLElement, width: string) {
	if (!shouldWaitEmbedWidth(width)) {
		return
	}

	host.style.boxSizing = 'border-box'
	if (!host.style.display) {
		host.style.display = 'block'
	}
	if (!host.style.width) {
		host.style.width = width
	}

	stretchPercentWidthAncestor(host)
}

/** 先插入占位容器尝试撑开布局，播放器初始化后再移除 */
export function createEmbedPlaceholder(elem: Element, height: string, fixedRatio?: string) {
	const host = elem as HTMLElement
	const existed = host.querySelector('.kplayer-embed-placeholder') as HTMLElement | null
	if (existed) {
		return () => {
			existed.remove()
		}
	}

	const placeholder = document.createElement('div')
	placeholder.className = 'kplayer-embed-placeholder'
	placeholder.style.display = 'block'
	placeholder.style.width = '1px'
	placeholder.style.pointerEvents = 'none'
	placeholder.style.visibility = 'hidden'

	if (fixedRatio) {
		placeholder.style.aspectRatio = fixedRatio
	}

	if (height && height !== '100%') {
		placeholder.style.height = height
	} else if (!fixedRatio) {
		placeholder.style.minHeight = '1px'
	}

	host.appendChild(placeholder)

	return () => {
		placeholder.remove()
	}
}

/** 宽度可用后再创建播放器，避免在布局未完成时初始化失败 */
export function watchEmbedWidthReady(elem: Element, onReady: () => void) {
	observeUntil(elem, () => getEmbedElementSize(elem).width > 0, onReady)
}
