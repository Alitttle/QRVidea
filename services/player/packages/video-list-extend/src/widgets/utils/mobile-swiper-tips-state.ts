/**
 * 移动端滑动提示（浅提示）状态管理
 * - 只在满足条件且 localStorage 未记录时展示
 * - 不拦截任何交互（由 UI 负责 pointer-events: none）
 * - 监听用户首次交互（capture 阶段）后立即隐藏，并写入 localStorage
 */
export function createMobileSwiperTipsState(
	setVisible: (visible: boolean) => void,
	options?: {
		storageKey?: string
	}
) {
	const storageKey = options?.storageKey ?? 'kingsway_swiper_tips_shown'

	let visible = false
	let listenerAttached = false
	let listenerTarget: HTMLElement | null = null

	function getShownFlag(): boolean {
		if (typeof window === 'undefined') return true
		try {
			return !!window.localStorage?.getItem(storageKey)
		} catch {
			return true
		}
	}

	function markShown(): void {
		if (typeof window === 'undefined') return
		try {
			window.localStorage?.setItem(storageKey, '1')
		} catch {
			// ignore
		}
	}

	function setInternalVisible(next: boolean): void {
		visible = next
		setVisible(next)
	}

	// 仅隐藏，不写 localStorage（用于条件不满足时）
	function hideSilently(): void {
		if (!visible) return
		setInternalVisible(false)
	}

	// 用户交互触发的隐藏：写 localStorage，避免下次再提示
	function dismiss(): void {
		if (!visible) return
		setInternalVisible(false)
		markShown()
	}

	function handleInteraction(): void {
		// 浅提示：不阻止事件继续传递
		dismiss()
	}

	function detachListeners(): void {
		if (!listenerAttached || !listenerTarget) return
		const target = listenerTarget
		target.removeEventListener('pointerdown', handleInteraction, { capture: true })
		target.removeEventListener('touchstart', handleInteraction, { capture: true })
		target.removeEventListener('wheel', handleInteraction, { capture: true })
		listenerTarget = null
		listenerAttached = false
	}

	function attachListeners(target: HTMLElement): void {
		if (listenerAttached && listenerTarget === target) return
		detachListeners()
		listenerTarget = target
		// capture 阶段监听，确保不影响用户对视频/Swiper 的正常操作
		target.addEventListener('pointerdown', handleInteraction, { capture: true })
		target.addEventListener('touchstart', handleInteraction, {
			capture: true,
			passive: true
		} as any)
		target.addEventListener('wheel', handleInteraction, { capture: true, passive: true } as any)
		listenerAttached = true
	}

	/**
	 * 在“预览刚打开”时调用：根据 localStorage 决定是否展示。
	 * 注意：只负责展示，不负责绑定监听；监听由 sync 统一管理。
	 */
	function maybeShow(eligible: boolean): void {
		if (!eligible) return
		if (getShownFlag()) return
		setInternalVisible(true)
	}

	/**
	 * 统一同步：由外层传入当前是否满足条件、以及监听目标节点
	 */
	function sync(ctx: { eligible: boolean; target: HTMLElement | null }): void {
		if (!ctx.eligible) {
			detachListeners()
			// 条件不满足时，直接隐藏，但不写 localStorage
			hideSilently()
			return
		}

		if (visible && ctx.target) {
			attachListeners(ctx.target)
		} else {
			detachListeners()
		}
	}

	function cleanup(): void {
		detachListeners()
	}

	return {
		maybeShow,
		sync,
		dismiss,
		cleanup
	}
}
