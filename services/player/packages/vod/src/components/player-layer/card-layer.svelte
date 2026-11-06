<script lang="ts">
	import { createEventDispatcher, onMount, onDestroy, tick } from 'svelte'
	import { writable, get } from 'svelte/store'
	import { useRootResizeObserver } from '@/hooks/use-player/use-resize-observer'
	import { useAppendBody } from '@/hooks/use-player/use-append-body'
	import { objectToStyle } from '@/common/utils/utils'
	import type VodPlayerCore from '@/core/vod-player-core'
	import { ControlTransition } from '@/control/types'

	export let vodPlayer: VodPlayerCore
	export let calcClass: string
	const emit = createEventDispatcher<{
		mounted: HTMLDivElement
	}>()

	let isVertical = false
	let isSmallWidth = false
	useRootResizeObserver(vodPlayer, (data) => {
		isVertical = data.width < data.height
		isSmallWidth = data.width < 300
	})

	let cardLayerRef: HTMLDivElement
	const { appendToBody } = useAppendBody(vodPlayer)

	const { controlBarShow, controlBarHeight, controlBarTransition } = vodPlayer.store
	const { layoutIsMobile } = vodPlayer.store
	$: renderIsMobile = $layoutIsMobile
	const cardLayerStyle = writable<Record<string, string>>({})

	// 卡片与字幕的高度差值
	let isSubtitleOpened = writable(false)
	let rootObserver: MutationObserver | null = null

	async function subtitleOpen() {
		const subtitle = document.querySelector(calcClass)
		if (!subtitle) {
			return
		}
		const result = await isOverlap(cardLayerRef, subtitle)
		const { isOverlaping, computedStyle1, computedStyle2 } = result
		if (!computedStyle1 || !computedStyle2) {
			return
		}
		// 元素没有重叠, 且卡片在字幕下方
		if (!isOverlaping) {
			if (computedStyle1.bottom < computedStyle2.bottom) {
				return
			}
		}
		const newBottom = Math.max(
			computedStyle2.height > 50
				? computedStyle2.bottom + computedStyle2.height + 8
				: computedStyle2.bottom + 58,
			0
		)
		cardLayerStyle.set({ bottom: `${newBottom}px` })
		return
	}

	function computedCardLayerPosition() {
		// 字幕打开
		if (get(isSubtitleOpened)) {
			return subtitleOpen()
		}
		// 字幕关闭
		const _controlHeight = get(controlBarHeight)
		if (get(controlBarShow)) {
			cardLayerStyle.set({ bottom: `${_controlHeight}px` })
			return
		}
		if (!get(controlBarShow) && get(controlBarTransition) === ControlTransition.Fade) {
			cardLayerStyle.set({ bottom: `12px` })
			return
		}
		if (!get(controlBarShow) && get(controlBarTransition) === ControlTransition.Move) {
			const diff = renderIsMobile ? 30 : 62
			cardLayerStyle.set({ bottom: `${_controlHeight - diff}px` })
			return
		}
	}

	async function isOverlap(ele1: Element, ele2: Element) {
		await tick()
		if (!ele1 || !ele2) {
			return {
				isOverlaping: false,
				rect1: null,
				rect2: null
			}
		}
		const rect1 = ele1.getBoundingClientRect()
		const rect2 = ele2.getBoundingClientRect()
		// 判断两个矩形是否重叠
		const isOverlaping = !(
			rect1.right < rect2.left ||
			rect1.left > rect2.right ||
			rect1.bottom < rect2.top ||
			rect1.top > rect2.bottom
		)
		const [computedStyle1, computedStyle2] = getComputedStyle([ele1, ele2])
		return {
			isOverlaping,
			computedStyle1,
			computedStyle2
		}
	}

	function getComputedStyle(elements: Element[]) {
		return elements.map((ele) => {
			const computedStyle = window.getComputedStyle(ele)
			return {
				left: Number(computedStyle.left.replace('px', '')),
				right: Number(computedStyle.right.replace('px', '')),
				top: Number(computedStyle.top.replace('px', '')),
				bottom: Number(computedStyle.bottom.replace('px', '')),
				height: Number(computedStyle.height.replace('px', ''))
			}
		})
	}

	// 监听窗口resize，若有字幕节点则防抖重新计算baseBottom
	let resizeTimeout: number | null = null

	function handleWindowResize() {
		// 防抖处理，避免频繁触发
		if (resizeTimeout) {
			clearTimeout(resizeTimeout)
		}
		resizeTimeout = window.setTimeout(() => {
			const subtitle = document.querySelector(calcClass)
			if (subtitle) {
				// 有字幕节点时，重新计算baseBottom
				computedCardLayerPosition()
			}
		}, 500)
	}

	// 监听根节点，等待字幕节点出现，出现后计算baseBottom并断开监听
	function observeRootForSubtitle() {
		const root = vodPlayer.getRootElement()
		if (rootObserver) {
			rootObserver.disconnect()
		}
		rootObserver = new MutationObserver(() => {
			const subtitle = document.querySelector(calcClass)
			if (cardLayerRef && subtitle) {
				$isSubtitleOpened = true
				computedCardLayerPosition()
				// 断开监听
				if (rootObserver) {
					rootObserver.disconnect()
				}
			}
		})
		rootObserver.observe(root, {
			childList: true,
			subtree: true
		})
	}

	// 初始化字幕逻辑：有字幕节点则直接计算，无则监听根节点
	function setupSubtitleLogic() {
		const subtitle = document.querySelector(calcClass)
		if (cardLayerRef && subtitle) {
			$isSubtitleOpened = true
			computedCardLayerPosition()
		} else {
			observeRootForSubtitle()
		}
	}

	// 监听vodPlayer的subtitle-switch事件，开关字幕时动态切换监听和计算
	function listenSubtitleSwitch() {
		vodPlayer.on('subtitle-switch', async (isOpen: boolean) => {
			if (!isOpen) {
				// 关闭字幕时，恢复默认bottom
				await tick()
				$isSubtitleOpened = false
				computedCardLayerPosition()
			} else {
				// 打开字幕时，重新运行初始化逻辑
				await tick()
				$isSubtitleOpened = true
				setupSubtitleLogic()
			}
		})
	}

	onMount(() => {
		computedCardLayerPosition()
		controlBarShow.subscribe(computedCardLayerPosition)
		controlBarHeight.subscribe(computedCardLayerPosition)
		controlBarTransition.subscribe(computedCardLayerPosition)
		if (cardLayerRef) {
			emit('mounted', cardLayerRef)
		}
		if (cardLayerRef && !isVertical && isSmallWidth) {
			appendToBody(cardLayerRef)
		}
		// 启动字幕相关逻辑
		setupSubtitleLogic()
		listenSubtitleSwitch()
		window.addEventListener('resize', handleWindowResize)
	})

	onDestroy(() => {
		if (rootObserver) {
			rootObserver.disconnect()
		}
		window.removeEventListener('resize', handleWindowResize)
	})
</script>

<!-- 小于 300 的横屏，且不是竖屏，则居中显示，否则展示在控制栏上方 -->
{#if !isVertical && isSmallWidth}
	<div bind:this={cardLayerRef} class="kwplayer-card-layer--center">
		<slot />
	</div>
{:else}
	<div
		bind:this={cardLayerRef}
		class="kwplayer-card-layer--normal"
		style={objectToStyle($cardLayerStyle)}
	>
		<slot />
	</div>
{/if}

<style lang="scss">
	.kwplayer-card-layer--normal {
		position: absolute;
		left: 24px;
		transition: bottom 0.3s;
		z-index: 200;
	}
	.kwplayer-card-layer--center {
		position: fixed;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		z-index: 200;
	}
</style>
