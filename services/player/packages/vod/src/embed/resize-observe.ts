/**
 * 在 elem 仍存在于文档中时反复检查 shouldStop，为 true 则断开观察并执行 onStop。
 * 用于「等布局宽度」「等有效尺寸」等嵌入场景。
 */
export function observeUntil(elem: Element, shouldStop: () => boolean, onStop?: () => void) {
	if (shouldStop()) {
		onStop?.()
		return
	}

	let frameId = 0
	let done = false

	const disconnect = (observer?: ResizeObserver) => {
		window.cancelAnimationFrame(frameId)
		observer?.disconnect()
	}

	const recheck = (observer?: ResizeObserver) => {
		if (done) {
			disconnect(observer)
			return
		}

		if (!document.contains(elem)) {
			done = true
			disconnect(observer)
			return
		}

		if (shouldStop()) {
			done = true
			disconnect(observer)
			onStop?.()
		}
	}

	if (typeof ResizeObserver === 'undefined') {
		frameId = window.requestAnimationFrame(() => recheck())
		return
	}

	const observer = new ResizeObserver(() => {
		recheck(observer)
	})

	frameId = window.requestAnimationFrame(() => recheck(observer))
	observer.observe(elem)
}
