<script lang="ts">
	import { onMount, onDestroy, tick } from 'svelte'
	import type { VideoItem, VideoWidgetSwiperStyle, VideoListExtendOptions } from '@/types'
	import { resolveLimitInContainer } from '@/types'
	import { isMobile } from '@/common/utils/utils'
	import type { VodPlayerOptions } from '@/types'
	// 按需导入 Swiper，只导入需要的模块
	import { register } from 'swiper/element'
	import 'swiper/css'
	import VideoCard from './video-card.svelte'
	import PreviewOverlay from '@/widgets/components/preview-overlay.svelte'
	import { createSwiperControls } from '@/widgets/hooks/use-swiper-controls'
	import { playerPool } from '@/core/player-pool'
	import { playerState } from '@/core/player-state'
	import { previewService } from '@/core/preview-service'
	import { getSwiperInstance } from '@/common/utils/swiper-types'
	import { debounce } from '@/common/utils/debounce'
	import { generateOwnerId } from '@/common/utils/owner-id'
	import { shouldClosePreview, migratePlayerOnPreviewClose } from '@/common/utils/preview-migration'
	import { isValidIndex } from '@/common/utils/validation'
	import type { PreviewCloseReason } from '@/common/types/preview'

	type BaseConfig = NonNullable<VideoListExtendOptions['baseConfig']> | Record<string, never>

	export let videoList: VideoItem[] = []
	export let currentIndex: number = 0
	export let styleConfig: VideoWidgetSwiperStyle
	export let baseConfig: BaseConfig = {}
	export let playerOptions: Partial<VodPlayerOptions> = {}
	export let onVideoChange: ((index: number) => void) | undefined
	export let onPlay: (() => void) | undefined
	export let onPause: (() => void) | undefined
	export let onPlaylistEnd: (() => void) | undefined
	export let onLoadMore: (() => void) | undefined

	let autoplayNext = false
	let resolvedForceMobile = false
	let limitInContainerConfig = resolveLimitInContainer(baseConfig.limitInContainer)

	$: autoplayNext = baseConfig.autoplayNext ?? false
	$: resolvedForceMobile = baseConfig.forceMobile ?? false
	$: limitInContainerConfig = resolveLimitInContainer(baseConfig.limitInContainer)

	// 响应式更新 useVideoExample
	$: useVideoExample = baseConfig.useVideoExample ?? false

	let containerRef: HTMLDivElement
	let swiperEl: HTMLElement | null = null
	let isPlaying = false
	let previewVisible = false
	let previewIndex = 0
	let containerAspectRatio = '16 / 9'
	let widgetSizeStyle = 'width:100%;height:auto;'
	let availableWidth = 0
	let availableHeight = 0
	let parentObserver: ResizeObserver | null = null
	let unsubscribePlayerState: (() => void) | null = null
	let unsubscribePreviewService: (() => void) | null = null
	const swiperControls = createSwiperControls({
		swiperEl,
		total: videoList.length,
		initialIndex: currentIndex,
		onLoadMore
	})

	$: swiperControls.setSwiperEl(swiperEl)
	$: swiperControls.setTotal(videoList.length)

	// 懒加载 Swiper：延迟注册，不阻塞首次渲染
	let swiperRegistered = false
	if (typeof window !== 'undefined') {
		if ('requestIdleCallback' in window) {
			requestIdleCallback(() => {
				register()
				swiperRegistered = true
			})
		} else {
			setTimeout(() => {
				register()
				swiperRegistered = true
			}, 0)
		}
	} else {
		// SSR 环境直接注册
		register()
		swiperRegistered = true
	}

	// 当视频列表的顺序或内容变化时，更新当前索引
	// 注意：不再销毁所有播放器，PlayerPool 会自动管理
	$: {
		// 如果当前索引对应的视频还在列表中，找到它的新位置
		const currentVideoId = videoList[currentIndex]?.videoId
		if (currentVideoId) {
			const foundIndex = videoList.findIndex((v) => v.videoId === currentVideoId)
			if (foundIndex !== -1 && foundIndex !== currentIndex) {
				currentIndex = foundIndex
				swiperControls.updateActiveIndex(foundIndex)
				if (swiperEl) {
					const swiper = getSwiperInstance(swiperEl)
					if (swiper) {
						swiper.slideTo(foundIndex)
					}
				}
			}
		}
	}

	// 计算列数
	$: columnCount =
		resolvedForceMobile || isMobile() ? styleConfig.mobileColumn : styleConfig.pcColumn

	// 计算比例
	$: aspectRatio = styleConfig.ratio

	function parseAspectRatio(value: string | undefined) {
		if (!value) {
			return { width: 16, height: 9 }
		}
		const [w, h] = value.split(':').map((num) => Number(num.trim()))
		if (!w || !h || Number.isNaN(w) || Number.isNaN(h)) {
			return { width: 16, height: 9 }
		}
		return { width: w, height: h }
	}

	$: {
		const { width, height } = parseAspectRatio(aspectRatio)
		const colCount = Math.max(1, columnCount || 1)
		const aspectWidth = width * colCount
		const aspectHeight = height
		containerAspectRatio = `${aspectWidth} / ${aspectHeight}`
		targetAspectRatio = aspectWidth / aspectHeight
	}

	let targetAspectRatio = 16 / 9

	function updateWidgetSize() {
		if (!targetAspectRatio || !availableWidth || !availableHeight) {
			return
		}
		let width = availableWidth
		let height = width / targetAspectRatio
		if (height > availableHeight) {
			height = availableHeight
			width = height * targetAspectRatio
		}
		// 高度留余量展示阴影
		widgetSizeStyle = `width:${width}px;height:${height}px;`
	}

	$: {
		styleConfig
		updateWidgetSize()
	}

	onMount(() => {
		if (typeof ResizeObserver === 'undefined') {
			return
		}
		if (!containerRef) return
		const parent = containerRef.parentElement as HTMLElement | null
		if (!parent) return
		const observer = new ResizeObserver((entries) => {
			const entry = entries[0]
			if (!entry) return
			availableWidth = entry.contentRect.width
			availableHeight = entry.contentRect.height
			updateWidgetSize()
		})
		observer.observe(parent)
		const rect = parent.getBoundingClientRect()
		availableWidth = rect.width
		availableHeight = rect.height
		updateWidgetSize()
		parentObserver = observer
	})

	onDestroy(() => {
		parentObserver?.disconnect()
		parentObserver = null
	})

	// 获取切换按钮颜色
	$: switchButtonColor = styleConfig.switchButtonColor || '#fff'

	// swiper slide 变化时，同步当前索引并播放对应 VodPlayer
	async function handleSlideChange(event: CustomEvent) {
		swiperControls.handleSlideChange(event)
		const target = event.target as HTMLElement
		const swiper = getSwiperInstance(target)
		if (!swiper) {
			return
		}
		const realIndex = typeof swiper.realIndex === 'number' ? swiper.realIndex : swiper.activeIndex
		if (typeof realIndex !== 'number' || realIndex < 0 || realIndex >= videoList.length) return
		currentIndex = realIndex
		swiperControls.updateActiveIndex(realIndex)
		await playCurrentVideo()
	}

	// 播放当前视频
	async function playCurrentVideo() {
		if (useVideoExample) return
		if (currentIndex < 0 || currentIndex >= videoList.length) return

		const currentVideo = videoList[currentIndex]
		if (!currentVideo) return

		// 更新 PlayerState
		playerState.setCurrentVideo(currentVideo.videoId, currentIndex, widgetOwnerId)
		if (baseConfig.autoplay) {
			await playerState.play()
		}
		onVideoChange?.(currentIndex)
	}

	// 播放指定索引的视频（通过 swiper 控制当前 slide）
	function playVideo(index: number) {
		if (!swiperEl || index < 0 || index >= videoList.length) return
		const swiper = getSwiperInstance(swiperEl)
		if (swiper) {
			swiper.slideTo(index)
		}
	}

	// 暂停视频
	function pauseVideo() {
		playerState.pause()
	}

	// 收集卡片容器，便于从预览/画中画迁移回卡片
	const cardContainers: Array<HTMLElement | null> = []
	function handleContainerReady({
		index,
		container
	}: {
		index: number
		container: HTMLElement | null
	}) {
		cardContainers[index] = container
	}

	// 处理视频卡片点击 - 打开预览弹层
	async function handleVideoClick(video: VideoItem, index: number) {
		await previewService.open(
			video.videoId,
			index,
			{
				videoList,
				playerOptions,
				baseConfig,
				styleConfig
			},
			widgetOwnerId
		)
	}

	// 处理预览弹层关闭/切换
	async function handlePreviewClose(
		previewCurrentIndex: number,
		reason: PreviewCloseReason = 'close'
	) {
		// 只有在预览真正关闭时才调用 previewService.close
		// 如果是同组件切换视频，预览还在显示，不需要关闭
		if (shouldClosePreview(widgetOwnerId)) {
			previewService.close(widgetOwnerId)
		}

		// 无论关闭还是切换，都尝试迁移播放器回对应卡片容器
		await migratePlayerOnPreviewClose(
			previewCurrentIndex,
			videoList,
			cardContainers[previewCurrentIndex],
			widgetOwnerId
		)

		// 预览内部的切换仅做迁移，不回退当前索引
		if (reason === 'switch') {
			return
		}

		// 如果预览层中切换了视频，更新当前索引
		if (
			isValidIndex(previewCurrentIndex, videoList.length) &&
			previewCurrentIndex !== currentIndex
		) {
			currentIndex = previewCurrentIndex
			swiperControls.updateActiveIndex(previewCurrentIndex)
			if (swiperEl) {
				const swiper = getSwiperInstance(swiperEl)
				if (swiper) {
					swiper.slideTo(previewCurrentIndex)
				}
			}
		}
	}

	// 处理预览弹层加载更多
	function handlePreviewLoadMore() {
		onLoadMore?.()
	}

	// 导出函数供外部调用
	export { playVideo, pauseVideo }

	// 防抖的播放函数
	const debouncedPlayCurrentVideo = debounce(() => {
		if (!useVideoExample && baseConfig.autoplay) {
			playCurrentVideo()
		}
	}, 100)

	// 为当前组件生成唯一 ownerId，用于隔离预览层
	const widgetOwnerId = generateOwnerId('swiper')

	// 响应式更新：当视频列表变化时，确保当前视频可以播放
	$: if (
		!useVideoExample &&
		swiperEl &&
		videoList.length > 0 &&
		currentIndex >= 0 &&
		currentIndex < videoList.length
	) {
		// 等待 DOM 更新后尝试播放（如果 autoplay 开启）
		if (baseConfig.autoplay) {
			tick().then(() => {
				debouncedPlayCurrentVideo()
			})
		}
	}

	// 监听播放结束事件
	async function setupPlayerEndedListener() {
		if (currentIndex < 0 || currentIndex >= videoList.length) return
		const currentVideo = videoList[currentIndex]
		if (!currentVideo) return

		const player = playerPool.getPlayer(currentVideo.videoId, widgetOwnerId)
		if (player && 'on' in player) {
			player.on?.('ended', () => {
				if (autoplayNext && currentIndex < videoList.length - 1) {
					playVideo(currentIndex + 1)
				} else if (currentIndex === videoList.length - 1) {
					onPlaylistEnd?.()
				}
			})
		}
	}

	onMount(() => {
		// 订阅 PlayerState 变化
		unsubscribePlayerState = playerState.subscribe((snapshot) => {
			isPlaying = snapshot.isPlaying
			if (snapshot.isPlaying) {
				onPlay?.()
			} else {
				onPause?.()
			}
		})

		// 订阅 PreviewService 变化，仅处理属于当前组件的状态
		unsubscribePreviewService = previewService.subscribe((state) => {
			if (state.ownerId && state.ownerId !== widgetOwnerId) {
				previewVisible = false
				return
			}
			previewVisible = state.isVisible
			if (state.currentIndex !== undefined) {
				previewIndex = state.currentIndex
			}
		})
	})

	// 当当前视频变化时，设置播放结束监听
	$: {
		if (currentIndex >= 0 && currentIndex < videoList.length) {
			setupPlayerEndedListener()
		}
	}

	onDestroy(() => {
		unsubscribePlayerState?.()
		unsubscribePreviewService?.()
		// 注意：不再手动销毁播放器，PlayerPool 会自动管理
	})
</script>

<div
	class="swiper-widget"
	bind:this={containerRef}
	style={`--swiper-aspect-ratio: ${containerAspectRatio}; ${widgetSizeStyle}`}
>
	<swiper-container
		bind:this={swiperEl}
		slides-per-view={columnCount}
		space-between={0}
		on:swiperslidechange={handleSlideChange}
	>
		{#each videoList as video, index (video.videoId || index)}
			<swiper-slide>
				<div class="swiper-item">
					<!-- 视频卡片：显示封面和悬浮预览，内部包含播放器容器 -->
					<VideoCard
						{video}
						{index}
						ownerId={widgetOwnerId}
						blurBackground={true}
						{aspectRatio}
						{playerOptions}
						useEmptyPlayer={useVideoExample}
						{currentIndex}
						autoplay={baseConfig.autoplay}
						showPlayButton={styleConfig.showPlayButton}
						onContainerReady={handleContainerReady}
						onVideoClick={handleVideoClick}
					/>
				</div>
			</swiper-slide>
		{/each}
	</swiper-container>
	<div class="swiper-nav" style="--switch-button-color: {switchButtonColor};">
		<button
			class="swiper-nav-btn swiper-nav-btn--prev"
			class:hidden={videoList.length <= columnCount || currentIndex <= 0}
			on:click={swiperControls.toPrevSlide}
			aria-label="上一个视频"
		>
			<svg width="1em" height="1em" viewBox="0 0 15.29 26.76" fill="none">
				<path
					fill="currentColor"
					fill-rule="evenodd"
					d="M14.7291 12.0264L3.26247 0.559751L0.559751 3.26247L10.6751 13.3778L0.559751 23.4931L3.26247 26.1958L14.7291 14.7291C14.7955 14.6627 14.8551 14.5902 14.9668 14.4395C15.019 14.3615 15.0632 14.2787 15.1434 14.1091C15.1793 14.0224 15.2066 13.9325 15.2522 13.7506C15.2705 13.6585 15.2889 13.4717 15.2889 13.3778C15.2889 13.2839 15.2705 13.097 15.2066 12.823C15.1793 12.7332 15.1434 12.6464 15.0632 12.4769C15.019 12.3941 14.9668 12.316 14.8551 12.1654C14.7955 12.0928 14.7291 12.0264 14.7291 12.0264Z"
				/>
			</svg>
		</button>
		<button
			class="swiper-nav-btn swiper-nav-btn--next"
			class:hidden={videoList.length < columnCount ||
				currentIndex >= videoList.length - columnCount}
			on:click={swiperControls.toNextSlide}
			aria-label="下一个视频"
		>
			<svg width="1em" height="1em" viewBox="0 0 15.29 26.76" fill="none">
				<path
					fill="currentColor"
					fill-rule="evenodd"
					d="M14.7291 12.0264L3.26247 0.559751L0.559751 3.26247L10.6751 13.3778L0.559751 23.4931L3.26247 26.1958L14.7291 14.7291C14.7955 14.6627 14.8551 14.5902 14.9668 14.4395C15.019 14.3615 15.0632 14.2787 15.1434 14.1091C15.1793 14.0224 15.2066 13.9325 15.2522 13.7506C15.2705 13.6585 15.2889 13.4717 15.2889 13.3778C15.2889 13.2839 15.2705 13.097 15.2066 12.823C15.1793 12.7332 15.1434 12.6464 15.0632 12.4769C15.019 12.3941 14.9668 12.316 14.8551 12.1654C14.7955 12.0928 14.7291 12.0264 14.7291 12.0264Z"
				/>
			</svg>
		</button>
	</div>
</div>

<!-- 预览弹层 -->
<PreviewOverlay
	{videoList}
	{playerOptions}
	{styleConfig}
	{baseConfig}
	limitInContainer={limitInContainerConfig.limitPopover}
	ownerId={widgetOwnerId}
	forceMobile={resolvedForceMobile}
	enableInternalSyncGuard={false}
	isVisible={previewVisible}
	currentIndex={previewIndex}
	onClose={handlePreviewClose}
	onLoadMore={handlePreviewLoadMore}
/>

<style lang="scss">
	:global(.swiper-widget-container) {
		width: 100%;
		height: 100%;
		max-width: 100%;
		max-height: 100%;
		display: flex;
		justify-content: center;
		align-items: center;
		overflow: hidden;
	}

	.swiper-widget {
		position: relative;
		overflow: hidden;
		display: flex;
		justify-content: center;
		align-items: center;
		padding: 0;
		box-sizing: border-box;
		.swiper-nav {
			position: absolute;
			top: 50%;
			width: 100%;
			display: flex;
			justify-content: space-between;
			align-items: center;
			padding: 0 2px;
			transform: translateY(-50%);
			z-index: 5;
			pointer-events: none;

			.swiper-nav-btn {
				width: 38px;
				height: 38px;
				border: none;
				border-radius: 50%;
				background: var(--switch-button-color);
				color: #fff;
				display: flex !important;
				align-items: center;
				justify-content: center;
				cursor: pointer;
				pointer-events: auto;
				transition: background 0.2s ease;
				box-shadow:
					0 4px 4px #0000004d,
					0 0 4px #0003;

				svg {
					width: 20px;
					height: 20px;
				}

				&.hidden {
					opacity: 0;
					pointer-events: none;
				}
			}

			.swiper-nav-btn--prev {
				transform: rotate(180deg);
			}
		}
	}

	swiper-container {
		width: 100%;
		height: 100% !important;
		overflow: visible !important;
		padding: 0 10px;
	}

	swiper-slide {
		display: flex;
		align-items: center;
	}

	:global(swiper-slide) {
		overflow: visible !important;
	}

	:global(.swiper-item) {
		position: relative;
		width: 100%;
		padding: 0 10px;
		box-sizing: border-box;
	}

	swiper-container::part(button-prev),
	swiper-container::part(button-next) {
		top: 50%;
		width: 40px;
		height: 40px;
		border-radius: 50%;
		border: none;
		background-color: var(--switch-button-color, rgba(0, 0, 0, 0.5));
		color: #fff;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 10;
		transition:
			opacity 0.3s,
			transform 0.3s;
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
	}
</style>
