<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import { useRootResizeObserver } from '@/hooks/use-player/use-resize-observer'
	import { useAppendBody } from '@/hooks/use-player/use-append-body'
	import PlayerButton from '@/components/Button.svelte'
	import { TriggerMethod } from '@/interface'
	import { onDestroy, onMount, tick } from 'svelte'
	import PlayerIcon from '../icon/player-icon.svelte'
	import { isAndroid, isMobile } from '@packages/utils/js'
	import throttle from 'lodash-es/throttle'
	import { writable } from 'svelte/store'
	import { smoothInputIntoView } from '../player-form/hooks/use-form-smooth'

	/** 是否显示 layer */
	export let visible: boolean
	/** 播放器实例 */
	export let vodPlayer: VodPlayerCore
	/** 当前触发方式 */
	export let triggerMethod: TriggerMethod
	/** 是否显示跳过按钮 */
	export let showSkip = false
	/** 是否使用白色背景 */
	export let useWhiteBg = false
	/** 显示右侧内容 */
	export let showRightContent = false

	const { layoutIsMobile } = vodPlayer.store
	$: renderIsMobile = $layoutIsMobile
	$: forceMobile = vodPlayer.playerOptions?.forceMobile ?? false

	let layerRef: HTMLDivElement
	let bodyRef: HTMLDivElement
	let contentRef: HTMLDivElement

	const sizeConfig = [
		{
			size: 'large',
			minWidth: 900,
			maxWidth: Infinity,

			minHeight: 800,
			maxHeight: Infinity
		},
		{
			size: 'middle',
			minWidth: 600,
			maxWidth: 900,

			minHeight: 338,
			maxHeight: 800
		},
		{
			size: 'small',
			minWidth: 0,
			maxWidth: 600,

			minHeight: 0,
			maxHeight: 338
		}
	]

	/** 计算弹层样式*/
	let currentSize = ''
	let layerPb = false
	async function getLayerStyle() {
		if (vodPlayer.renderIsMobile) {
			return
		}
		const rootElement = vodPlayer.getRootElement()!
		const layerWidth = rootElement.clientWidth
		const layerHeight = rootElement.clientHeight
		let targetSize = ''
		for (let i = 0; i < sizeConfig.length; i++) {
			const item = sizeConfig[i]
			const widthJudge = layerWidth >= item.minWidth && layerWidth < item.maxWidth
			const heightJudge = layerHeight >= item.minHeight && layerHeight < item.maxHeight
			if (widthJudge || heightJudge) {
				targetSize = item.size
				break
			}
		}

		currentSize = targetSize

		setTimeout(() => {
			if (!layerRef || !bodyRef || vodPlayer.renderIsMobile) {
				return
			}
			layerPb = bodyRef.clientWidth > layerRef.clientWidth - 200 && targetSize === 'large'
		}, 10)
	}

	useRootResizeObserver(vodPlayer, getLayerStyle)
	const { appendToBody } = useAppendBody(vodPlayer)

	// skip 按钮样式和文本
	let skipIcon = ''
	let skipBtnLabel = ''
	$: if (triggerMethod && showSkip) {
		switch (triggerMethod) {
			case TriggerMethod.Unknown:
			case TriggerMethod.Pause:
			case TriggerMethod.Time:
			case TriggerMethod.Click:
				skipIcon = 'close'
				skipBtnLabel = 'Close'
				break
			case TriggerMethod.Ended:
				skipIcon = 'close'
				skipBtnLabel = 'Close'
				break
		}
	}

	function onClickSkip() {
		vodPlayer.play()
		visible = false
	}

	// 点击弹层周围区域关闭弹层
	function onClickOverlay() {
		// 如果是移动端，不管
		if (renderIsMobile) {
			return
		}
		onClickSkip()
	}

	// 当显示弹层是，暂停播放器
	$: if (visible) {
		if (!vodPlayer.paused) {
			vodPlayer.pause()
		}

		if (layerRef && renderIsMobile && !forceMobile) {
			appendToBody(layerRef)
		}

		vodPlayer.store.controlBarShow.set(false)
		vodPlayer.store.controlBarLocked.set(true)
	} else {
		vodPlayer.store.controlBarShow.set(true)
		vodPlayer.store.controlBarLocked.set(false)
	}

	let showBottomShadow = false

	function checkShaodow() {
		if (!contentRef) {
			return
		}
		const { scrollTop, scrollHeight, clientHeight } = contentRef
		showBottomShadow = scrollTop + clientHeight < scrollHeight - 20
	}

	const targetHeight = writable()
	// 处理 Android 上的高度变化
	// 使用 ResizeObserver 监听根元素变化，而不仅仅是 window.resize
	// 这样可以处理播放器从悬浮小窗移动到弹层时的情况
	function handleResize() {
		if (!isAndroid) {
			return
		}
		// 使用 vodPlayer 实例获取当前播放器的根元素，而不是全局查询
		// 这样可以确保获取到的是当前播放器的高度，而不是页面上其他播放器的高度
		const rootElement = vodPlayer.getRootElement()
		if (!rootElement) {
			return
		}
		
		let originHeight = rootElement.clientHeight
		if (!originHeight) {
			return
		}
		$targetHeight = originHeight
		
		const updateHeight = throttle(() => {
			const currentRootElement = vodPlayer.getRootElement()
			if (!currentRootElement) {
				return
			}
			const resizeHeight = currentRootElement.clientHeight
			if (!resizeHeight) {
				return
			}
			// 没变化
			if (originHeight === resizeHeight) {
				$targetHeight = originHeight
				return
			}
			if (originHeight < resizeHeight) {
				$targetHeight = resizeHeight
			} else {
				$targetHeight = originHeight
			}
		}, 10)

		// 使用 ResizeObserver 监听根元素的大小变化
		// 这样可以检测到播放器容器变化（比如从悬浮小窗移动到弹层）
		const resizeObserver = new ResizeObserver(() => {
			updateHeight()
		})
		resizeObserver.observe(rootElement)

		// 同时监听 window.resize（作为备用）
		window.addEventListener('resize', updateHeight, false)

		return () => {
			resizeObserver.disconnect()
			window.removeEventListener('resize', updateHeight, false)
		}
	}
	const removeResizeEvent = handleResize()
	onMount(async () => {
		await tick()
		checkShaodow()
	})

	onDestroy(() => {
		vodPlayer.store.controlBarLocked.set(false)
		removeResizeEvent && removeResizeEvent()
	})
</script>

{#if visible}
	<div
		style="height: {$targetHeight ? $targetHeight + 'px' : '100%'}"
		bind:this={layerRef}
		class="kwplayer-player-layer"
		class:kwplayer-player-layer--size-large={currentSize === 'large'}
		class:kwplayer-player-layer--size-middle={currentSize === 'middle'}
		class:kwplayer-player-layer--size-small={currentSize === 'small'}
		class:kwplayer-player-layer--mobile={renderIsMobile}
		class:kwplayer-player-layer--force-mobile={forceMobile}
		class:kwplayer-player-layer--pb={layerPb && showSkip}
		class:kwplayer-player-layer--skip-button={showSkip}
		class:kwplayer-player-layer--white-bg={useWhiteBg}
		on:wheel|stopPropagation
		on:mousemove|stopPropagation
		on:touchmove|stopPropagation
		on:click={onClickOverlay}
	>
		{#if !renderIsMobile}
			<div class="kwplayer-player-layer__close" on:click={onClickSkip}>
				<PlayerIcon icon="close" iconClass="kwplayer-player-layer__close__icon" />
			</div>
		{/if}

		<div
			bind:this={bodyRef}
			class="kwplayer-player-layer__body"
			class:kwplayer-player-layer__body--show-right={showRightContent}
			on:click|stopPropagation
		>
			<div class="kwplayer-player-layer__body__inner">
				<div
					bind:this={contentRef}
					class="kwplayer-player-layer__content"
					class:kwplayer-player-layer__content--shadow={showBottomShadow}
					on:scroll={checkShaodow}
				>
					<slot />

					{#if showRightContent && renderIsMobile}
						<slot name="right-content" />
					{/if}
				</div>

				<slot name="body-bottom" />
			</div>

			{#if showRightContent && currentSize !== 'small' && !renderIsMobile}
				<div class="kwplayer-player-layer__body__right">
					<slot name="right-content" />
				</div>
			{/if}
		</div>

		<!-- 跳过按钮 -->
		{#if showSkip}
			<PlayerButton class="kwplayer-player-layer__skip" type="text" on:click={onClickSkip}>
				<PlayerIcon icon={skipIcon} iconClass="kwplayer-player-layer__skip__icon" />
				<span>{skipBtnLabel}</span>
			</PlayerButton>
		{/if}
	</div>
{/if}

<style global lang="scss">
	.kwplayer-player-layer {
		position: absolute;
		width: 100%;
		height: 100%;
		z-index: 100;
		top: 0;
		left: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		background: rgba(0, 0, 0, 0.7);
		z-index: 1000000001;
		box-sizing: border-box;
		overflow: hidden;
	}

	.kwplayer-player-layer--mobile {
		flex-direction: column;

		&:not(.kwplayer-player-layer--force-mobile) {
			position: fixed;
		}

		&.kwplayer-player-layer--skip-button {
			padding-bottom: 100px;
		}
	}

	.kwplayer-player-layer--pb {
		padding-bottom: 100px;
	}
	.kwplayer-player-layer__body__right {
		overflow-y: auto;
		overflow-x: visible;
		flex-shrink: 0;
		margin-bottom: 48px;
		&::-webkit-scrollbar {
			display: none;
		}
	}

	.kwplayer-player-layer__close {
		position: absolute;
		top: 14px;
		right: 14px;
		width: 40px;
		height: 40px;
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		color: #fff;
		background: rgba(#000, 0.7);
		border-radius: 50%;
	}
	.kwplayer-player-layer__close__icon {
		font-size: 24px !important;
	}

	.kwplayer-player-layer__body {
		width: 100%;
		max-height: 100%;
		box-sizing: border-box;
		display: flex;
	}
	// .kwplayer-player-layer__body--show-right {
	//   display: flex;
	// }

	.kwplayer-player-layer__body__inner {
		display: flex;
		flex-direction: column;
		overflow: hidden;
		flex: 1;
	}

	.kwplayer-player-layer__content {
		flex: 1;
		overflow-y: auto;
		scrollbar-color: initial;

		&::-webkit-scrollbar {
			display: none;
		}

		&.kwplayer-player-layer__content--shadow {
			mask-image: linear-gradient(to top, transparent 0%, #fff 10%);
			-webkit-mask-image: -webkit-gradient(
				linear,
				center bottom,
				center top,
				color-stop(0, transparent),
				color-stop(0.1, #fff)
			);
		}
	}

	.kwplayer-player-layer__skip {
		position: absolute;
		bottom: 50px;
		right: 32px;
		display: flex;
		align-items: center;
		font-size: 20px;
		background: rgba(0, 0, 0, 0.6);

		.kplayer__icon {
			margin-right: 8px;
			font-size: 20px;
		}
	}

	.kwplayer-player-layer--size-small {
		.kwplayer-player-layer__body {
			padding: 12px 20px;
		}
		.kwplayer-player-layer__skip {
			height: 22px;
			border-radius: 11px;
			padding: 0 8px;
			font-size: 12px;
			bottom: 4px;
			right: 4px;
			.kplayer__icon {
				font-size: 12px;
				margin-right: 4px;
			}
		}
		.kwplayer-player-layer__close {
			width: 24px;
			height: 24px;
			top: 8px;
			right: 8px;
			.kwplayer-player-layer__close__icon {
				font-size: 14px !important;
			}
		}
	}

	.kwplayer-player-layer--size-middle {
		.kwplayer-player-layer__body {
			padding: 18px 12px;
			max-width: 368px;
			&.kwplayer-player-layer__body--show-right {
				max-width: 550px;
			}
		}
		.kwplayer-player-layer__skip {
			height: 24px;
			border-radius: 12px;
			padding: 0 9px;
			font-size: 12px;
			bottom: 17px;
			right: 22px;
			.kplayer__icon {
				font-size: 12px;
			}
		}
		.kwplayer-player-layer__body__right {
			margin-left: 16px;
		}
		.kwplayer-player-layer__close {
			width: 24px;
			height: 24px;
			.kwplayer-player-layer__close__icon {
				font-size: 14px !important;
			}
		}
	}

	.kwplayer-player-layer--size-large {
		.kwplayer-player-layer__body {
			padding: 30px 12px;
			max-width: 644px;

			&.kwplayer-player-layer__body--show-right {
				max-width: 900px;
			}
		}
		.kwplayer-player-layer__skip {
			height: 40px;
			border-radius: 20px;
			padding: 0 16px;
			font-size: 20px;
			bottom: 42px;
			right: 30px;
			.kplayer__icon {
				font-size: 20px;
				margin-right: 4px;
			}
		}

		.kwplayer-player-layer__body__right {
			margin-left: 26px;
		}
	}

	.kwplayer-player-layer--mobile {
		.kwplayer-player-layer__body {
			padding: 16px 22px;
			flex-direction: column;
			max-height: 90%;
		}
		.kwplayer-player-layer__skip {
			position: static;
			height: 40px;
			border-radius: 20px;
			padding: 0 16px;
			font-size: 20px;
			.kplayer__icon {
				font-size: 20px;
				margin-right: 4px;
			}
		}
	}

	.kwplayer-player-layer--white-bg {
		.kwplayer-player-layer__body {
			background: #f0f0f0;
			border-radius: 8px;
			max-height: 85%;
		}
		// .kwplayer-form-input__native,
		// .kwplayer-form-textarea__native {
		//   background-color: rgba(#100146, 0.02);
		// }

		.kwplayer-form-textarea__limit,
		.kwplayer-form-item-new__label,
		.kwplayer-radio-label__text,
		.kwplayer-checkbox-label__text {
			color: #100146;
		}

		.kwplayer-radio-label__input,
		.kwplayer-checkbox-label__input {
			border-color: #100146;
		}

		&.kwplayer-player-layer--size-large {
			.kwplayer-player-layer__body {
				padding: 32px;
			}
		}

		&.kwplayer-player-layer--size-middle {
			.kwplayer-player-layer__body {
				padding: 18px;
			}
		}

		&.kwplayer-player-layer--mobile {
			background: #f0f0f0;

			.kwplayer-player-layer__body {
				max-height: 90%;
			}
		}
	}
</style>
