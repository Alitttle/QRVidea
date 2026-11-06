<svelte:options accessors />

<script lang="ts">
	import { onMount, onDestroy, setContext, tick } from 'svelte'
	import type PlayerCore from '@player/core/player-core'
	import { playerStoreContextKey } from '@player/core/store'
	import { playerCoreContextKey } from './usePlayerCore'
	import { getVideoStore } from '@player/core/video-elem-store'
	import { EVENT_FORWARDLY_PAUSE } from '@player/core/event-types'
	import { get } from 'svelte/store'
	import { isMobile, objectToStyle } from '@packages/utils/js'

	// --- props ---
	export let core: PlayerCore
	const { layoutIsMobile } = core.store
	$: playerIsMobile = $layoutIsMobile

	setContext(playerStoreContextKey, {
		...core.store
	})
	setContext(playerCoreContextKey, core)

	const {
		width,
		height,
		poster,
		isFirstPlay,
		isPaused,
		isWaiting,
		isFullscreen,
		sizeProp,
		popoverPlay,
		popoverVisible,
		fixedRatio,
		showPlayIcon,
		embedBackground
	} = core.store

	$: posterStyle = `background-image: url("${$poster}");`

	// 嵌入背景样式
	$: embedBackgroundStyle = (() => {
		const embedBg = $embedBackground
		if (!embedBg || !embedBg.backgroundImage || embedBg.backgroundImage === 'none') {
			return ''
		}

		let style = ''
		if (embedBg.backgroundImage) style += `background-image: ${embedBg.backgroundImage};`
		if (embedBg.backgroundColor) style += `background-color: ${embedBg.backgroundColor};`
		if (embedBg.backgroundSize) style += `background-size: ${embedBg.backgroundSize};`
		if (embedBg.backgroundPosition) style += `background-position: ${embedBg.backgroundPosition};`
		if (embedBg.backgroundRepeat) style += `background-repeat: ${embedBg.backgroundRepeat};`
		if (embedBg.width) style += `width: ${embedBg.width};`

		return style
	})()

	export let playerRef: HTMLDivElement | undefined = undefined
	let videoWrapRef: HTMLDivElement
	let placeholderWrapRef: HTMLDivElement
	let posterRef: HTMLImageElement

	$: if (playerRef) {
		;(playerRef as any)['__kingswayTrusted'] = true
	}

	$: if (placeholderWrapRef) {
		;(placeholderWrapRef as any)['__kingswayTrusted'] = true
	}

	let playerRenderWidth: string | undefined = undefined
	let playerRenderHeight: string | undefined = undefined

	// placeholder 使用的 fixedRatio（保持原比例，用于显示横屏图片）
	$: placeholderFixedRatio = $fixedRatio

	// popover 内部播放器使用的 fixedRatio
	// 手机端 + 横屏视频 = popover 内强制竖屏播放
	$: fixedRatioVal = (() => {
		let _fixedRatio = $fixedRatio

		// 只在 popover 播放时，如果是移动端且是横屏视频，才转换为竖屏
		// placeholder 保持原比例（横屏），这样关闭 popover 后还是显示横屏图片
		if ($popoverPlay && _fixedRatio === '16 / 9' && isMobile) {
			_fixedRatio = '9 / 16'
		}

		return _fixedRatio
	})()

	$: wrapStyle = (() => {
		const styles: Record<string, unknown> = {
			width: playerRenderWidth || $width,
			height: playerRenderHeight || $height
		}

		// 弹层内
		if ($popoverPlay) {
			if (isMobile) {
				// 移动端 popover 占满整个屏幕
				styles.width = '100vw'
				styles.height = '100vh'
				return objectToStyle(styles as Record<string, string>)
			}

			if (fixedRatioVal) {
				const w = Number(playerRenderWidth || $width)
				const h = Number(playerRenderHeight || $height)
				styles['aspect-ratio'] = fixedRatioVal

				if (w > h) {
					styles.width = playerRenderWidth || $width
					styles.height = 'initial'
				} else {
					styles.width = 'initial'
					styles.height = playerRenderHeight || $height
				}
			}

			return objectToStyle(styles as Record<string, string>)
		}

		if (fixedRatioVal) {
			styles.width = '100%'
			styles.height = 'initial'
			styles['aspect-ratio'] = fixedRatioVal
		} else if ($sizeProp) {
			styles['aspect-ratio'] = String($sizeProp)
		}

		return (
			objectToStyle(styles as Record<string, string>) +
			(embedBackgroundStyle ? `; ${embedBackgroundStyle}` : '')
		)
	})()

	const videoStore = getVideoStore()
	const videoElem = videoStore.getVideoElem()

	function onVideoClick() {
		// 如果是移动端，并且处于播放时，不允许点击视频暂停（参考blibli）
		if (playerIsMobile && $isFullscreen && !$isPaused) {
			return
		}

		if (!$isPaused) {
			core.emitter.emit(EVENT_FORWARDLY_PAUSE)
		}

		core.processor.togglePlayCommand()
	}

	function bindWrapEvents() {
		videoElem.addEventListener('click', onVideoClick)
	}

	function unbindWrapEvents() {
		videoElem.removeEventListener('click', onVideoClick)
	}

	let popoverBgRef: HTMLDivElement | undefined
	let isPopoverInitialized = false

	function initPopoverPlayer() {
		if (!popoverBgRef || !playerRef || isPopoverInitialized) return

		document.body.appendChild(popoverBgRef)

		popoverBgRef.appendChild(playerRef)

		copmutedPopoverSize()

		document.addEventListener('keydown', handleKeydownEvent)

		isPopoverInitialized = true
	}

	function handleKeydownEvent(event: KeyboardEvent) {
		if (event.code === 'Escape' && !get(isFullscreen)) {
			onClickClosePopover()
		}
	}

	function copmutedPopoverSize() {
		if (!$sizeProp || !popoverBgRef) {
			return
		}

		// 移动端 popover 占满整个屏幕
		if (playerIsMobile) {
			playerRenderWidth = '100vw'
			playerRenderHeight = '100vh'
			return
		}

		const layerWidth = popoverBgRef.clientWidth
		const layerHeight = popoverBgRef.clientHeight
		const maxWidth = layerWidth * 0.8
		const maxHeight = layerHeight * 0.8

		let renderWidth = layerWidth
		if (renderWidth > maxWidth) {
			renderWidth = maxWidth
		}

		// PC 端使用视频的实际宽高比
		let renderHeight = renderWidth / $sizeProp

		if (renderHeight > maxHeight) {
			renderHeight = maxHeight
			renderWidth = renderHeight * $sizeProp
		}

		if (renderHeight === 0 || renderHeight === 0) {
			return
		}

		playerRenderWidth = `${renderWidth}px`
		playerRenderHeight = `${renderHeight}px`
	}

	function openPopover() {
		// 获取 id="PBarNextFrameWrapper" 的元素，并隐藏 popover
		const pbarNextFrameWrapper = document.getElementById('PBarNextFrameWrapper')
		if (pbarNextFrameWrapper) {
			pbarNextFrameWrapper.hidePopover()
		}

		popoverVisible.set(true)
		setTimeout(() => {
			copmutedPopoverSize()
			core.processor.playCommand()
		}, 50)
	}

	function handleResize() {
		copmutedPopoverSize()
	}

	function onClickClosePopover() {
		// 隐藏 popover
		const pbarNextFrameWrapper = document.getElementById('PBarNextFrameWrapper')
		if (pbarNextFrameWrapper) {
			pbarNextFrameWrapper.showPopover()
		}

		core.processor.pauseCommand()
		popoverVisible.set(false)
	}

	// 响应式监听 popoverPlay 的变化，动态初始化 popover player
	$: if ($popoverPlay && !isPopoverInitialized) {
		// 等待 DOM 更新后再初始化
		tick().then(() => {
			if (popoverBgRef && playerRef) {
				initPopoverPlayer()
			}
		})
	}

	// --- 生命周期 ---
	onMount(async () => {
		videoWrapRef.append(videoElem)
		bindWrapEvents()
		core.bindVideoElement(videoElem)

		if ($popoverPlay) {
			initPopoverPlayer()
		}
	})

	onDestroy(() => {
		unbindWrapEvents()
		core.unbindVideoElement()
		videoStore.releaseVideoElem(videoElem)

		document.removeEventListener('keydown', handleKeydownEvent)
		if (popoverBgRef?.parentNode) {
			popoverBgRef.parentNode.removeChild(popoverBgRef)
		}
	})
</script>

<div
	class="kplayer"
	style={wrapStyle}
	bind:this={playerRef}
	data-popover-player={$popoverPlay}
	class:kplayer--pc={!playerIsMobile}
	class:kplayer--mobile={playerIsMobile}
	class:kplayer--fullscreen={$isFullscreen}
>
	<div bind:this={videoWrapRef} class="kplayer-video-wrap">
		<!-- 高斯模糊封面背景 -->
		{#if $poster && fixedRatioVal}
			<div class="kplayer-video-wrap__bg" style={posterStyle}></div>
		{/if}
	</div>

	<!-- 封面 -->
	{#if $poster}
		<img
			bind:this={posterRef}
			class="kplayer-poster"
			class:kplayer--hidden={!$isFirstPlay}
			src={$poster}
			alt=""
			on:click={onVideoClick}
		/>
	{/if}

	<!-- 状态图标 -->
	{#if $isWaiting || ($showPlayIcon && $isPaused)}
		<div
			class="kplayer-state-wrap"
			class:kplayer--hidden={!$isPaused && !$isWaiting}
			class:kplayer-state-wrap--small={playerIsMobile}
			class:kplayer-state-wrap--loading={$isWaiting}
			on:click={onVideoClick}
		>
			{#if $isPaused && $showPlayIcon}
				<span class="kplayer-state__icon kplayer__play-icon"></span>
			{:else if $isWaiting}
				<div class="kplayer-state-loading"></div>
			{/if}
		</div>
	{/if}
</div>

{#if $popoverPlay}
	<div
		class="kplayer-popover-placeholder"
		style="width: {$width}; {placeholderFixedRatio
			? `aspect-ratio: ${placeholderFixedRatio};`
			: `height: ${$height};`} "
		on:click={openPopover}
		bind:this={placeholderWrapRef}
	>
		{#if $poster}
			<!-- 高斯模糊封面背景 -->
			{#if placeholderFixedRatio}
				<div class="kplayer-popover-placeholder__poster-bg" style={posterStyle}></div>
			{/if}
			<img src={$poster} class="kplayer-popover-placeholder__poster" alt="" />
		{/if}
		{#if $showPlayIcon}
			<span class="kplayer-popover-placeholder__icon kplayer__play-icon"></span>
		{/if}
	</div>

	<div
		class="kplayer-popover-bg"
		class:kplayer-popover-bg--mobile={playerIsMobile}
		data-visible={$popoverVisible}
		bind:this={popoverBgRef}
		on:click={(event) => {
			// 只有点击背景层本身时才关闭弹层，而不是通过冒泡
			if (event.target === event.currentTarget) {
				onClickClosePopover()
			}
		}}
	>
		<span
			class="kplayer-popover-bg__close kplayer__icon kplayer__close-icon"
			on:click={onClickClosePopover}
		></span>
	</div>
{/if}
<svelte:window on:resize={handleResize} />

<style global lang="scss">
	@import './common';
	.kplayer {
		overflow: hidden;
	}

	.kplayer--fullscreen {
		border-radius: 0;
		clip-path: none;
	}

	.kplayer--fullscreen,
	.kplayer--fullscreen .kplayer-video-wrap {
		margin-top: 0 !important;
	}
</style>
