import { isAndroid } from '@packages/utils/js'

function restorePageScroll(top: number) {
	document.documentElement.scrollTop = top
	document.body.scrollTop = top
	window.scrollTo(0, top)
}

function scrollParentOf(el: Element): HTMLElement | null {
	const content = el.closest('.kwplayer-player-layer__content')
	if (content instanceof HTMLElement) return content
	const inner = el.closest('.kwplayer-player-layer__body__inner')
	if (inner instanceof HTMLElement) return inner
	return null
}

/**
 * 把焦点输入框滚进询盘浮层内部，不要用 scrollIntoView：
 * 它会带动页面/外层容器，刷屏页里整段视频会被顶上去且关表单后不回来。
 */
export async function smoothInputIntoView() {
	const activeElement = document.activeElement
	if (!activeElement) {
		return
	}
	if (!['INPUT', 'TEXTAREA'].includes(activeElement.tagName)) {
		return
	}

	const pageScrollY = window.scrollY || window.pageYOffset || 0
	const container = scrollParentOf(activeElement)
	if (container) {
		const containerRect = container.getBoundingClientRect()
		const inputRect = activeElement.getBoundingClientRect()
		const inputCenterY = inputRect.top + inputRect.height / 2 - containerRect.top
		const containerMidpoint = containerRect.height / 2
		const isInLowerHalf = inputCenterY > containerMidpoint - 30

		if (isInLowerHalf) {
			container.scrollTo({
				top: container.scrollTop + (inputCenterY - containerMidpoint),
				behavior: isAndroid ? 'auto' : 'smooth'
			})
		}
	}

	restorePageScroll(pageScrollY)
	requestAnimationFrame(() => restorePageScroll(pageScrollY))
	window.setTimeout(() => restorePageScroll(pageScrollY), 120)
	if (!isAndroid) {
		window.setTimeout(() => restorePageScroll(pageScrollY), 420)
	}
}
