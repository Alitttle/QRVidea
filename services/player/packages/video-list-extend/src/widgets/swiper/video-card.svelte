<script lang="ts">
	import { onDestroy, onMount } from 'svelte'
	import type { VideoItem } from '@/types'
	import { playerPool } from '@/core/player-pool'
	import { playerState } from '@/core/player-state'
	import { createLogger } from '@/common/utils/logger'
	import type { VodPlayerOptions } from '@/types'
	import { previewService } from '@/core/preview-service'
	import { TIMING } from '@/common/constants/timing'
	import { createVideoLoadState } from '@/widgets/utils/video-load-state'
	import playIcon from '../../common/images/play.png'

	const logger = createLogger('VideoCard')

	export let video: VideoItem
	export let index: number = 0
	export let aspectRatio: '16:9' | '9:16' = '16:9'
	export let currentIndex: number = -1
	export let autoplay: boolean = false
	export let ownerId: string | undefined
	export let onVideoClick: ((video: VideoItem, index: number) => void) | undefined
	export let showPlayButton: boolean = false
	export let playerOptions: Partial<VodPlayerOptions> = {}
	export let useEmptyPlayer: boolean = false
	export let blurBackground: boolean = false
	export let onContainerReady:
		| ((payload: { index: number; container: HTMLElement | null }) => void)
		| undefined

	let containerRef: HTMLDivElement
	let coverRef: HTMLDivElement
	let playerContainerRef: HTMLDivElement | null = null
	let isHovering = false
	let hoverTimeout: ReturnType<typeof setTimeout> | null = null
	let isPlayerReady = false
	let previewVisible = false
	let previewMini = false
	let previewVideoId: string | null = null
	let unsubscribePreview: (() => void) | null = null
	let isInViewport = false
	let intersectionObserver: IntersectionObserver | null = null
	// 视频是否已准备好播放（通过状态管理器统一管理）
	let isVideoReady = false

	// 创建视频加载状态管理器实例（封装 canplay 监听与自动播放）
	const videoLoadState = createVideoLoadState(
		(ready) => {
			isVideoReady = ready
		},
		{
			shouldAutoplay: () => isHovering,
			getVideoElement: () => playerContainerRef?.querySelector('video') || null,
			onReadyPlay: (player) => {
				try {
					const videoElement = playerContainerRef?.querySelector('video') as HTMLVideoElement | null
					if (videoElement) {
						videoElement.muted = true
					}
					playerState.startPreview(video.videoId, ownerId)
					player.play?.()
				} catch (error) {
					logger.warn('自动播放失败', index, error)
				}
			}
		}
	)

	// 时长展示：没有则按 0 处理
	function formatDuration(duration?: number): string {
		const total = Math.max(0, Math.floor(duration ?? 0))
		const hours = Math.floor(total / 3600)
		const minutes = Math.floor((total % 3600) / 60)
		const seconds = total % 60
		const pad = (num: number) => num.toString().padStart(2, '0')
		return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`
	}

	// 允许外部未提供 duration，默认为 0
	$: durationText = formatDuration(video.duration)

	function isWebpUrl(url: string): boolean {
		return /\.webp(?:$|[?#])/i.test(url) || /imageMogr2\/[^#]*format\/webp/i.test(url)
	}

	function toWebpCoverUrl(url?: string): string {
		const rawUrl = url?.trim() ?? ''
		if (!rawUrl || isWebpUrl(rawUrl)) {
			return rawUrl
		}

		const hashIndex = rawUrl.indexOf('#')
		const baseUrl = hashIndex >= 0 ? rawUrl.slice(0, hashIndex) : rawUrl
		const hash = hashIndex >= 0 ? rawUrl.slice(hashIndex) : ''
		const symbol = baseUrl.includes('?') ? '&' : '?'

		return `${baseUrl}${symbol}imageMogr2/format/webp/thumbnail/650x${hash}`
	}

	$: coverImageUrl = toWebpCoverUrl(video.thumbnailUrl)

	async function handleMouseEnter() {
		// 如果当前视频正在画中画中播放，则不需要预览（避免迁移播放器）
		// 但如果画中画播放的是其他视频，则允许当前视频的悬浮预览
		if (isInPreview) return

		if (!video.videoId || !playerContainerRef) {
			logger.debug('无法预览：缺少 videoId 或容器', {
				videoId: video.videoId,
				hasContainer: !!playerContainerRef
			})
			return
		}
		isHovering = true

		// 如果不在视口中，先不创建播放器（性能优化）
		// 只有当用户真正需要时才创建
		if (!isInViewport && !isPlayerReady) {
			logger.debug('卡片不在视口中，延迟创建播放器', index)
			return
		}

		try {
			// 使用 PlayerPool 获取或创建播放器
			const player = await playerPool.getOrCreatePlayer({
				videoId: video.videoId,
				ownerId,
				container: playerContainerRef,
				playerOptions,
				useEmptyPlayer,
				aspectRatio,
				autoplay: false,
				width: '100%',
				height: '100%'
			})

			if (!player || !isHovering || !playerContainerRef) {
				return
			}

			// 使用状态管理器设置播放器监听
			videoLoadState.setupPlayerListeners(player)
		} catch (error) {
			logger.warn('播放器创建失败', index, error)
		}
	}

	function handleMouseLeave() {
		// 如果当前视频正在画中画中播放，则忽略离开事件
		// 但如果画中画播放的是其他视频，则正常处理离开事件
		if (isInPreview) return

		isHovering = false
		// 使用状态管理器重置状态
		videoLoadState.reset()
		if (hoverTimeout) {
			clearTimeout(hoverTimeout)
			hoverTimeout = null
		}
		// 停止预览
		playerState.stopPreview(video.videoId, ownerId)
	}

	function handleCardClick() {
		isHovering = false
		onVideoClick?.(video, index)
	}

	function handleKeyDown(event: KeyboardEvent) {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault()
			handleCardClick()
		}
	}

	// 监听播放器是否已创建（使用 PlayerPool）
	$: {
		const player = playerPool.getPlayer(video.videoId, ownerId)
		isPlayerReady = !!player
	}

	// 是否正在预览层 / 画中画展示当前视频
	$: isInPreview = previewVisible && previewVideoId === video.videoId
	$: isInPictureInPicture = isInPreview && previewMini

	// 计算是否应该显示播放器：
	// - 预览/画中画时禁用，防止迁移
	// - 悬停时，只有在视频准备好后才显示播放器（避免黑屏）
	// - 自动播放场景保留原有逻辑
	$: shouldShowPlayer =
		!isInPreview && ((isHovering && isVideoReady) || (autoplay && currentIndex === index))

	// 判断是否是占位视频
	$: isPlaceholder = video.videoId?.startsWith('example-') ?? false

	onDestroy(() => {
		// 清理定时器
		if (hoverTimeout) {
			clearTimeout(hoverTimeout)
			hoverTimeout = null
		}
		// 清理 Intersection Observer
		if (intersectionObserver) {
			intersectionObserver.disconnect()
			intersectionObserver = null
		}
		// 使用状态管理器清理播放器事件监听器
		videoLoadState.cleanup()
		// 停止预览
		playerState.stopPreview(video.videoId, ownerId)
		// 重置状态
		isHovering = false
		isPlayerReady = false
		isVideoReady = false
		// 取消订阅预览状态
		unsubscribePreview?.()
		// 注意：不再手动销毁播放器，PlayerPool 会自动管理
	})

	// 通知父组件当前卡片的播放器容器，便于关闭预览/画中画时迁移回卡片
	onMount(() => {
		if (onContainerReady && playerContainerRef) {
			onContainerReady({ index, container: playerContainerRef })
		}
		return () => {
			if (onContainerReady) {
				onContainerReady({ index, container: null })
			}
		}
	})

	// 订阅 PreviewService，获取预览层 / 画中画状态
	onMount(() => {
		unsubscribePreview = previewService.subscribe((state) => {
			// 仅处理属于当前组件(ownerId)的状态，避免多个 widget 互相影响
			// - 当页面存在多个 video-list-extend 实例时，PreviewService 状态是全局共享的
			// - 不过滤 ownerId 会导致其他实例也误判自己在 PiP/预览中
			if (state.ownerId && ownerId && state.ownerId !== ownerId) {
				previewVisible = false
				previewMini = false
				previewVideoId = null
				return
			}

			// 如果本卡片没有 ownerId（理论上不应发生），则不主动过滤
			previewVisible = state.isVisible
			previewMini = state.isMini
			previewVideoId = state.currentVideoId
		})
	})

	// 使用 Intersection Observer 检测卡片是否在视口中
	// 只有当卡片进入视口时才创建播放器，提升首次渲染性能
	onMount(() => {
		if (!containerRef || typeof IntersectionObserver === 'undefined') {
			return
		}

		intersectionObserver = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					const wasInViewport = isInViewport
					isInViewport = entry.isIntersecting

					// 当卡片进入视口时，如果正在悬浮，则创建播放器
					if (isInViewport && !wasInViewport && isHovering && !isPlayerReady) {
						logger.debug('卡片进入视口，创建播放器', index)
						handleMouseEnter()
					}
				})
			},
			{
				// 提前开始加载，提升用户体验
				rootMargin: `${TIMING.INTERSECTION_ROOT_MARGIN}px`
			}
		)

		intersectionObserver.observe(containerRef)
	})
</script>

<div
	class="video-card"
	bind:this={containerRef}
	on:mouseenter={handleMouseEnter}
	on:mouseleave={handleMouseLeave}
	on:click={handleCardClick}
	on:keydown={handleKeyDown}
	role="button"
	tabindex="0"
>
	<div
		class="video-card__cover"
		bind:this={coverRef}
		style={`padding-bottom: ${aspectRatio === '16:9' ? '56.25%' : '177.78%'};`}
	>
		<!-- 封面图片 -->
		<div
			class="video-card__cover__content"
			class:video-card__cover__content--placeholder={isPlaceholder}
			class:video-card__cover__content--blur={isInPreview}
			class:video-card__cover__content--zooming={isHovering && !isVideoReady}
			class:video-card__cover__content--fadeout={shouldShowPlayer}
		>
			<!-- 背景层：黑色背景 + 模糊封面（仅在 blurBackground 为 true 时显示） -->
			{#if blurBackground && coverImageUrl}
				<div class="video-card__cover__background">
					<div class="video-card__cover__background__black"></div>
					<img
						class="video-card__cover__background__blur"
						src={coverImageUrl}
						alt=""
						loading="lazy"
					/>
				</div>
			{/if}

			<!-- 正常封面图片 -->
			{#if coverImageUrl}
				<img src={coverImageUrl} alt={video.title} class:is-blur={isInPreview} />
			{/if}

			{#if isInPreview || isInPictureInPicture}
				<div class="video-card__pip-label">Playing in picture in picture.</div>
			{/if}

			<!-- 底部右侧时长 -->
			<div class="video-card__duration">{durationText}</div>

			<!-- 播放按钮（使用本地图片，避免依赖播放器字体加载） -->
			{#if showPlayButton && !shouldShowPlayer && !isInPreview && !isHovering}
				<div class="video-widget-card__play-button">
					<img
						class="video-widget-card__play-button__icon"
						src={playIcon}
						alt="Play"
						loading="lazy"
					/>
				</div>
			{/if}
		</div>

		<!-- 播放器容器（始终存在，通过CSS控制显示） -->
		<div
			class="video-card__player"
			class:video-card__player--visible={shouldShowPlayer}
			bind:this={playerContainerRef}
		></div>
	</div>
</div>

<style lang="scss" scoped>
	.video-card {
		position: relative;
		width: 100%;
		height: 100%;
		cursor: pointer;
		border-radius: 8px;
		overflow: hidden;
		background: #000;
		transition:
			transform 0.3s ease,
			box-shadow 0.3s ease;
		z-index: 1;

		&:hover {
			transform: translateY(-2px);
			box-shadow:
				0 -5px 10px rgba(0, 0, 0, 0.15),
				0 5px 10px rgba(0, 0, 0, 0.15),
				-5px 0 10px rgba(0, 0, 0, 0.15),
				5px 0 10px rgba(0, 0, 0, 0.15);
			z-index: 10;
			position: relative;
		}

		// 轮播中：只保留时间控件
		:global(.kplayer-state-wrap),
		:global(.kwplayer-card-layer--normal),
		:global(.kwplayer-card-layer--center),
		:global(.kwplayer-card-layer),
		:global(.kwplayer-control__mask),
		:global(.kwplayer-control__top),
		:global(.kwplayer-control__pendant),
		:global(.kwplayer-top-right-pendant),
		:global(.kwplayer-widget),
		:global(.kwplayer-inquiry-form),
		:global(.kwplayer-shoppable),
		:global(.kwplayer-control__progress),
		:global(.kwplayer-control__play-icon),
		:global(.kwplayer-control__bottom__right),
		:global(.kwplayer-video-fullscreen),
		:global(.kwplayer-mobile-popup),
		:global(.kwplayer-subtitle-text),
		:global(.kwplayer-player-layer),
		// 隐藏 loading 图标
		:global(.kplayer-loading),
		:global(.kwplayer-loading),
		:global(.vod-player-loading),
		:global(.kwplayer-shopify-product-carousel) {
			display: none !important;
		}
	}

	.video-card__cover {
		position: relative;
		width: 100%;
		height: 0;
		overflow: hidden;
		container-type: inline-size;

		.video-card__cover__content {
			position: absolute;
			top: 0;
			left: 0;
			width: 100%;
			height: 100%;
			display: flex;
			flex-direction: column;
			justify-content: center;
			overflow: hidden;
			border-radius: 8px;

			// 背景层：黑色背景 + 模糊封面
			.video-card__cover__background {
				position: absolute;
				top: 0;
				left: 0;
				width: 100%;
				height: 100%;
				z-index: 0;
				overflow: hidden;
				border-radius: 8px;

				// 黑色背景（最底层）
				.video-card__cover__background__black {
					position: absolute;
					top: 0;
					left: 0;
					width: 100%;
					height: 100%;
					background: #000;
					z-index: 0;
				}

				// 模糊封面（在黑色背景上方）
				.video-card__cover__background__blur {
					position: absolute;
					top: 0;
					left: 0;
					width: 100%;
					height: 100%;
					object-fit: cover;
					filter: blur(20px);
					transform: scale(1.1); // 稍微放大以填充模糊边缘
					z-index: 1;
					opacity: 0.6;
				}
			}

			img {
				position: relative;
				z-index: 1;
				width: 100%;
				transition:
					transform 0.5s cubic-bezier(0.4, 0, 1, 1),
					opacity 0.3s ease;
				transform-origin: center center;
			}

			&.video-card__cover__content--placeholder {
				background-color: rgba(159, 155, 181);
			}

			&.video-card__cover__content--blur {
				backdrop-filter: blur(8px);
				background: rgba(0, 0, 0, 0.35);
			}

			&.video-card__cover__content--zooming {
				img {
					transform: scale(1.1);
				}
			}

			&.video-card__cover__content--fadeout {
				img {
					opacity: 0;
				}
			}

			img.is-blur {
				filter: blur(8px);
			}

			.video-card__pip-label {
				position: absolute;
				width: 100%;
				top: 50%;
				left: 50%;
				transform: translate(-50%, -50%);
				color: #fff;
				font-size: 14px;
				padding: 8px 12px;
				border-radius: 12px;
				text-align: center;
				pointer-events: none;
				z-index: 2;
			}

			.video-card__duration {
				position: absolute;
				right: 8px;
				bottom: 8px;
				padding: 4px 6px;
				border-radius: 6px;
				background: rgba(0, 0, 0, 0.55);
				color: #fff;
				font-size: 12px;
				line-height: 1;
				pointer-events: none;
				z-index: 2;
			}
		}

		// 当封面宽度小于 120px 时，调整播放按钮和播放器内的时间控件
		@container (max-width: 120px) {
			.video-card__cover__content {
				.video-widget-card__play-button {
					width: 40%;
					height: auto; // 必须设置为 auto，让 aspect-ratio 生效
					aspect-ratio: 1/1;
					min-width: 30px;
					min-height: 30px;

					.video-widget-card__play-button__icon {
						width: 80%;
						height: auto; // 必须设置为 auto，让 aspect-ratio 生效
						aspect-ratio: 1/1;
						margin-left: 5%;
					}
				}
			}

			// 调整播放器内的时间控件字体大小
			:global(.kwplayer-control__time) {
				font-size: 12px;
			}
		}

		@container (max-width: 100px) {
			:global(.kwplayer-control__time) {
				font-size: 10px;
			}
		}
	}

	.video-card__player {
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		z-index: 10;
		background: transparent;
		opacity: 0;
		visibility: hidden;
		transition:
			opacity 0.3s ease,
			visibility 0.3s ease;

		:global(.vod-player-control-bar) {
			display: none !important;
		}

		:global(.vod-player-video-info) {
			display: none !important;
		}

		&.video-card__player--visible {
			opacity: 1;
			visibility: visible;
		}
	}

	// 播放按钮样式（复制自 kplayer-state-wrap）
	.video-widget-card__play-button {
		position: absolute;
		top: 50%;
		left: 50%;
		z-index: 50;
		width: 60px;
		height: 60px;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		background: rgba(0, 0, 0, 0.1);
		border: 3px solid rgba(255, 255, 255, 0.16);
		backdrop-filter: blur(40px);
		cursor: pointer;
		transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
		filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.3));
		transform: translate(-50%, -50%);
		pointer-events: auto;
		opacity: 1;

		.video-widget-card__play-button__icon {
			width: 38px;
			height: 38px;
			object-fit: contain;
			display: block;
			margin-left: 5px;
		}

		&:hover {
			transform: translate(-50%, -50%) scale(1.3);
			background: rgba(0, 0, 0, 0.2);
			border: 3px solid rgba(255, 255, 255, 0.3);
		}

		&:hover .video-widget-card__play-button__icon {
			color: white;
		}
	}

	/* 响应式设计 */
	@media (max-width: 768px) {
		.video-widget-card__play-button {
			width: 50px;
			height: 50px;

			.video-widget-card__play-button__icon {
				font-size: 1.4rem;
			}
		}
	}

	@media (max-width: 480px) {
		.video-widget-card__play-button {
			width: 45px;
			height: 45px;

			.video-widget-card__play-button__icon {
				font-size: 1.2rem;
			}
		}
	}
</style>
