<script lang="ts">
	import { onMount, onDestroy, tick } from 'svelte'
	import type {
		VideoItem,
		VideoWidgetFloatStyle,
		VideoListExtendOptions,
		FloatWidgetConfig
	} from '@/types'
	import { resolveLimitInContainer } from '@/types'
	import type { VodPlayerOptions } from '@/types'
	import PreviewOverlay from '@/widgets/components/preview-overlay.svelte'
	import { playerPool } from '@/core/player-pool'
	import { playerState } from '@/core/player-state'
	import { previewService } from '@/core/preview-service'
	import { isMobile } from '@/common/utils/utils'
	import { generateOwnerId } from '@/common/utils/owner-id'
	import { shouldClosePreview, migratePlayerOnPreviewClose } from '@/common/utils/preview-migration'
	import { isValidIndex } from '@/common/utils/validation'
	import type { PreviewCloseReason } from '@/common/types/preview'

	type BaseConfig = NonNullable<VideoListExtendOptions['baseConfig']> | Record<string, never>
	type PlayerSize = { width: string; aspectRatio: number }

	export let videoList: VideoItem[] = []
	export let currentIndex: number = 0
	export let styleConfig: VideoWidgetFloatStyle
	export let baseConfig: BaseConfig = {}
	export let playerOptions: Partial<VodPlayerOptions> = {}
	export let onVideoChange: ((index: number) => void) | undefined
	export let onPlay: (() => void) | undefined
	export let onPause: (() => void) | undefined
	export let onPlaylistEnd: (() => void) | undefined
	export let onLoadMore: (() => void) | undefined
	export let widgetConfig: FloatWidgetConfig | undefined

	let autoplayNext = false
	let resolvedForceMobile = false
	let limitInContainerConfig = resolveLimitInContainer(baseConfig.limitInContainer)

	$: autoplayNext = baseConfig.autoplayNext ?? false
	$: resolvedForceMobile = baseConfig.forceMobile ?? false
	$: limitInContainerConfig = resolveLimitInContainer(baseConfig.limitInContainer)

	const SLIDE_ANIMATION_DURATION = 1500
	let containerRef: HTMLDivElement
	let playerContainerRef: HTMLDivElement

	// 保存事件处理器引用，用于正确移除事件监听器
	let currentPlayHandler: (() => void) | null = null
	let currentPauseHandler: (() => void) | null = null
	let currentEndedHandler: (() => void) | null = null
	let currentPlayerInstance: any = null
	let isMinimized = false
	let internalIsClosed = false
	let hasEntered = false
	let hasTriggeredEnterAnimation = false
	let isExiting = false
	let initPlayerPromise: Promise<void> | null = null
	let enterAnimationFrame: number | null = null
	let exitAnimationTimer: number | null = null
	let previousExternalClosed: boolean | undefined = undefined
	let hasMounted = false
	let isRemoved = false
	let unsubscribePlayerState: (() => void) | null = null
	let unsubscribePreviewService: (() => void) | null = null
	// 为当前组件生成唯一 ownerId，用于隔离预览层
	const widgetOwnerId = generateOwnerId('float')
	// 用于存储原始父元素，以便在 limitInContainer 为 true 时恢复
	let originalParent: HTMLElement | null = null
	let originalNextSibling: Node | null = null

	const DEFAULT_PLAYER_SIZES: Record<VideoWidgetFloatStyle['playerWindowType'], PlayerSize> = {
		horizontal: { width: '240px', aspectRatio: 16 / 9 },
		vertical: { width: '135px', aspectRatio: 9 / 16 },
		circle: { width: '135px', aspectRatio: 1 }
	}

	// 根据类型计算尺寸
	let playerSize: PlayerSize = getPlayerSize()
	$: {
		// 显式引用，确保关联字段改变时重新执行
		styleConfig
		resolvedForceMobile
		playerSize = getPlayerSize()
	}

	$: if (hasMounted) {
		const externalClosed = widgetConfig?.isClosed
		if (externalClosed !== previousExternalClosed) {
			previousExternalClosed = externalClosed
			if (externalClosed === true) {
				startExitAnimation({ notifyExternal: false })
			} else if (externalClosed === false) {
				reopenFromExternal()
			}
		}
	}

	// Portal 逻辑：当 limitInContainer 为 false 时，将浮窗插入到 body
	$: if (containerRef && hasMounted && !isRemoved && !limitInContainerConfig.limitFloat) {
		// 如果还没有移动到 body，则移动
		if (containerRef.parentElement !== document.body) {
			// 保存原始位置信息
			originalParent = containerRef.parentElement
			originalNextSibling = containerRef.nextSibling
			// 移动到 body
			document.body.appendChild(containerRef)
		}
	} else if (containerRef && (limitInContainerConfig.limitFloat || isRemoved)) {
		// 如果已经移动到 body，且需要恢复，则移回原位置
		if (containerRef.parentElement === document.body && originalParent) {
			// 移回原位置
			if (originalNextSibling) {
				originalParent.insertBefore(containerRef, originalNextSibling)
			} else {
				originalParent.appendChild(containerRef)
			}
			originalParent = null
			originalNextSibling = null
		}
	}

	function getPlayerSize(): PlayerSize {
		const type = styleConfig.playerWindowType ?? 'vertical'
		const defaults = DEFAULT_PLAYER_SIZES[type] ?? DEFAULT_PLAYER_SIZES.horizontal
		// 如果是移动端，使用 mobileFloatWidth，否则使用 floatWidth
		const isMobileDevice = resolvedForceMobile || isMobile()
		const width = isMobileDevice
			? styleConfig.mobileFloatWidth ?? styleConfig.floatWidth ?? defaults.width
			: styleConfig.floatWidth ?? defaults.width

		return {
			width,
			aspectRatio: defaults.aspectRatio
		}
	}

	function triggerEnterAnimation() {
		if (hasTriggeredEnterAnimation) return
		hasTriggeredEnterAnimation = true

		if (typeof window === 'undefined') {
			hasEntered = true
			return
		}

		enterAnimationFrame = window.requestAnimationFrame(() => {
			hasEntered = true
			enterAnimationFrame = null
		})
	}

	function updateInternalClosedState(next: boolean, notify = true) {
		if (internalIsClosed === next) {
			return
		}
		internalIsClosed = next
		if (notify && widgetConfig?.onClosedChange) {
			widgetConfig.onClosedChange(next)
		}
	}

	function startExitAnimation(options: { notifyExternal?: boolean } = {}) {
		const { notifyExternal = true } = options
		if (isExiting || isRemoved) {
			return
		}
		isExiting = true
		updateInternalClosedState(true, notifyExternal)

		if (typeof window === 'undefined') {
			isRemoved = true
			return
		}

		exitAnimationTimer = window.setTimeout(() => {
			isRemoved = true
			exitAnimationTimer = null
		}, SLIDE_ANIMATION_DURATION)
	}

	function cleanupAnimationHandles() {
		if (typeof window !== 'undefined' && enterAnimationFrame !== null) {
			window.cancelAnimationFrame(enterAnimationFrame)
			enterAnimationFrame = null
		}

		if (exitAnimationTimer !== null) {
			clearTimeout(exitAnimationTimer)
			exitAnimationTimer = null
		}
	}

	function reopenFromExternal() {
		cleanupAnimationHandles()
		updateInternalClosedState(false, false)
		isRemoved = false
		isExiting = false
		hasEntered = false
		hasTriggeredEnterAnimation = false
		triggerEnterAnimation()
		// 重新初始化播放器，处理 windowType 变化或容器重新挂载后的空容器
		tick().then(() => {
			void initPlayer()
		})
	}

	// 初始化播放器
	async function initPlayer() {
		// 避免并发创建同一播放器导致重复 VodPlayer constructor
		if (initPlayerPromise) {
			return initPlayerPromise
		}

		initPlayerPromise = (async () => {
			if (!containerRef || !playerContainerRef || videoList.length === 0) {
				return
			}

			const currentVideo = videoList[currentIndex]
			if (!currentVideo) {
				return
			}

			// **重要**：在创建新播放器之前，先移除旧播放器的事件监听器
			// 这样可以防止旧播放器的 ended 事件在新播放器创建后触发
			if (currentPlayerInstance) {
				if (currentPlayHandler) {
					currentPlayerInstance.off?.('play', currentPlayHandler)
				}
				if (currentPauseHandler) {
					currentPlayerInstance.off?.('pause', currentPauseHandler)
				}
				if (currentEndedHandler) {
					currentPlayerInstance.off?.('ended', currentEndedHandler)
				}
				// 清空事件处理器引用，防止被误用
				currentPlayHandler = null
				currentPauseHandler = null
				currentEndedHandler = null
			}

			// 检查当前视频的播放器是否已经在 FloatWidget 容器中
			const existingPlayer = playerPool.getPlayer(currentVideo.videoId, widgetOwnerId)
			const existingContainer = existingPlayer
				? playerPool.getContainer(currentVideo.videoId, widgetOwnerId)
				: null
			const isPlayerInFloatContainer = existingContainer === playerContainerRef

			// 简化容器处理逻辑：
			// - 如果播放器在其他容器（例如 PreviewOverlay），交给 PlayerPool.migrate 处理，不触碰 DOM
			// - 如果当前容器里有残留节点且没有已知播放器引用，则清空容器
			if (!isPlayerInFloatContainer) {
				if (
					!(existingContainer && existingContainer !== playerContainerRef) &&
					playerContainerRef.children.length > 0
				) {
					while (playerContainerRef.firstChild) {
						playerContainerRef.removeChild(playerContainerRef.firstChild)
					}
				}
			}

			// 使用 PlayerPool 获取或创建播放器
			const aspectRatio = styleConfig.playerWindowType === 'horizontal' ? '16:9' : '9:16'
			const shouldAutoplay = baseConfig.autoplay ?? true
			// 使用响应式变量 useVideoExample，而不是直接从 baseConfig 读取
			const useEmptyPlayer = useVideoExample

			try {
				const player = await playerPool.getOrCreatePlayer({
					videoId: currentVideo.videoId,
					ownerId: widgetOwnerId,
					container: playerContainerRef,
					playerOptions,
					autoplay: shouldAutoplay,
					useEmptyPlayer,
					aspectRatio: aspectRatio as '16:9' | '9:16'
				})

				const playerElement =
					playerContainerRef.querySelector('.kplayer') || playerContainerRef.firstElementChild

				// 注意：事件监听器已经在 initPlayer 开始时移除了，这里不需要再次移除
				// 创建新的事件处理器
				currentPlayHandler = () => {
					onPlay?.()
				}
				currentPauseHandler = () => {
					onPause?.()
				}
				// 记录当前播放器的创建时间，用于检测是否立即触发 ended 事件
				// 注意：这个时间应该在播放器创建后立即记录，而不是在事件处理器创建时
				const playerCreatedTime = Date.now()
				const currentVideoIdForHandler = currentVideo.videoId // 保存当前视频ID，用于验证

				currentEndedHandler = () => {
					// 重要：不使用闭包保存 videoId，而是实时获取当前索引对应的视频
					// 这样可以避免闭包中的旧值导致的问题
					const index = currentIndex
					const currentVideoAtIndex = videoList[index]

					// 如果当前索引无效或视频不存在，忽略事件
					if (!currentVideoAtIndex || index < 0 || index >= videoList.length) {
						return
					}

					const videoId = currentVideoAtIndex.videoId
					const playerContainer = playerPool.getContainer(videoId, widgetOwnerId)
					const playerElement = playerContainerRef.querySelector('.kplayer')
					const timeSinceCreation = Date.now() - playerCreatedTime

					// **关键检查**：确保触发 ended 事件的播放器确实是当前播放器
					// 通过检查 videoId 是否匹配
					if (videoId !== currentVideoIdForHandler) {
						return
					}

					// 防止重复触发：检查当前播放器实例是否已经改变
					// 这是最重要的检查，确保只有当前播放器才能触发切换
					if (currentPlayerInstance !== player) {
						return
					}

					// 额外检查：确保触发 ended 事件的播放器确实是当前播放器
					// 通过检查播放器的容器是否匹配
					if (playerContainer !== playerContainerRef) {
						return
					}

					// 再次检查：确保当前索引没有改变（防止异步问题）
					if (currentIndex !== index) {
						return
					}

					// 检查：如果播放器刚创建就触发 ended 事件（可能是视频源无法加载），记录警告
					if (timeSinceCreation < 1000) {
						console.warn(
							'[FloatWidget] Player ended event triggered too soon after creation:',
							timeSinceCreation,
							'ms'
						)
						console.warn('[FloatWidget] This might indicate the video source cannot be loaded')
						// 不直接返回，让用户知道视频无法播放
					}

					if (index < videoList.length - 1) {
						if (autoplayNext) {
							// 如果启用自动播放，切换到下一个视频
							const nextIndex = index + 1
							playVideo(nextIndex)
						}
					} else if (index === videoList.length - 1) {
						onPlaylistEnd?.()
					}
				}

				// 移除当前播放器的旧事件监听器（如果存在）
				if (currentPlayHandler) {
					player.off?.('play', currentPlayHandler)
				}
				if (currentPauseHandler) {
					player.off?.('pause', currentPauseHandler)
				}
				if (currentEndedHandler) {
					player.off?.('ended', currentEndedHandler)
				}

				// 绑定新的事件监听器
				player.on?.('play', currentPlayHandler)
				player.on?.('pause', currentPauseHandler)
				player.on?.('ended', currentEndedHandler)

				// 保存当前播放器实例
				currentPlayerInstance = player

				// 更新 PlayerState
				playerState.setCurrentVideo(currentVideo.videoId, currentIndex, widgetOwnerId)
				if (shouldAutoplay) {
					await playerState.play()
				}

				triggerEnterAnimation()
			} catch (error) {
				console.error('Failed to initialize player:', error)
			}
		})()

		try {
			await initPlayerPromise
		} finally {
			initPlayerPromise = null
		}
	}

	// 播放指定索引的视频
	async function playVideo(index: number) {
		if (index < 0 || index >= videoList.length) {
			return
		}

		currentIndex = index
		await initPlayer()
		onVideoChange?.(index)
	}

	// 暂停视频
	function pauseVideo() {
		playerState.pause()
	}

	// 导出函数供外部调用
	export { playVideo, pauseVideo }

	// 切换最小化状态
	export function toggleMinimize() {
		// 点击 X 后，向左滑动并在动效结束后移除
		startExitAnimation()
	}

	// 处理浮窗点击 - 打开预览弹层
	async function handleFloatClick() {
		// 使用 currentIndex，确保和悬浮小窗显示的视频一致
		// 不要使用 PlayerState，因为可能和实际显示的视频不一致
		const currentVideo = videoList[currentIndex]
		if (!currentVideo) {
			return
		}

		await previewService.open(
			currentVideo.videoId,
			currentIndex,
			{
				videoList,
				playerOptions,
				baseConfig,
				styleConfig
			},
			widgetOwnerId
		)
	}

	function handleFloatKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault()
			handleFloatClick()
		}
	}

	// 处理预览弹层关闭/切换
	async function handlePreviewClose(
		previewCurrentIndex: number,
		reason: PreviewCloseReason = 'close'
	) {
		// 预览内部切换视频时，只同步索引，避免把播放器反复迁移到悬浮小窗
		if (reason === 'switch') {
			if (isValidIndex(previewCurrentIndex, videoList.length)) {
				currentIndex = previewCurrentIndex
			}
			return
		}

		// 只有在预览真正关闭时才调用 previewService.close
		// 如果是同组件切换视频，预览还在显示，不需要关闭
		if (shouldClosePreview(widgetOwnerId)) {
			previewService.close(widgetOwnerId)
		}

		// 更新当前视频索引为预览弹层中显示的视频
		if (
			isValidIndex(previewCurrentIndex, videoList.length) &&
			previewCurrentIndex !== currentIndex
		) {
			currentIndex = previewCurrentIndex
		}

		// 将播放器迁移回悬浮小窗的容器
		await migratePlayerOnPreviewClose(currentIndex, videoList, playerContainerRef, widgetOwnerId)

		// 如果播放器不存在，重新初始化
		if (!playerPool.getPlayer(videoList[currentIndex]?.videoId, widgetOwnerId)) {
			await initPlayer()
		}

		await tick()

		// 恢复播放
		await playerState.play()
	}

	// 处理预览弹层加载更多
	function handlePreviewLoadMore() {
		onLoadMore?.()
	}

	// 响应式更新 useVideoExample
	$: useVideoExample = baseConfig.useVideoExample ?? false

	// 当视频列表、当前索引或 useVideoExample 变化时，重新初始化播放器
	// 注意：不再销毁所有播放器，PlayerPool 会自动管理
	let lastInitIndex = -1
	let lastUseVideoExample: boolean | undefined = undefined
	let lastVideoId: string | undefined = undefined
	let lastPlayerWindowType: VideoWidgetFloatStyle['playerWindowType'] | undefined = undefined
	$: {
		if (videoList.length > 0 && containerRef && playerContainerRef) {
			const indexChanged =
				currentIndex >= 0 && currentIndex < videoList.length && currentIndex !== lastInitIndex
			const useVideoExampleChanged = useVideoExample !== lastUseVideoExample
			const playerWindowTypeChanged = styleConfig.playerWindowType !== lastPlayerWindowType

			if (indexChanged || useVideoExampleChanged) {
				// 如果 useVideoExample 改变，需要销毁当前播放器并重新创建
				if (useVideoExampleChanged && lastUseVideoExample !== undefined) {
					const currentVideo = videoList[currentIndex]
					if (currentVideo) {
						// 销毁旧播放器
						playerPool.destroyPlayer(currentVideo.videoId, widgetOwnerId)
						// 清空容器
						while (playerContainerRef.firstChild) {
							playerContainerRef.removeChild(playerContainerRef.firstChild)
						}
					}
				}

				lastInitIndex = currentIndex
				lastUseVideoExample = useVideoExample
				initPlayer()
			} else if (playerWindowTypeChanged) {
				// 窗口类型变化时，重新初始化以更新宽高/比例
				lastPlayerWindowType = styleConfig.playerWindowType
				initPlayer()
			} else {
				// 记录当前窗口类型
				lastPlayerWindowType = styleConfig.playerWindowType
			}
		}
	}

	let previewVisible = false
	let previewIndex = 0

	onMount(() => {
		previousExternalClosed = widgetConfig?.isClosed
		hasMounted = true
		if (widgetConfig?.isClosed) {
			updateInternalClosedState(true, false)
			isRemoved = true
		}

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

		if (videoList.length > 0) {
			initPlayer()
		}
	})

	onDestroy(() => {
		// 清理订阅
		unsubscribePreviewService?.()

		// 注意：不再手动销毁播放器，PlayerPool 会自动管理
		// 如果需要立即清理，可以调用 playerPool.destroyPlayer(videoId)

		cleanupAnimationHandles()

		// 如果元素在 body 中，需要移回原位置
		if (containerRef && containerRef.parentElement === document.body && originalParent) {
			if (originalNextSibling) {
				originalParent.insertBefore(containerRef, originalNextSibling)
			} else {
				originalParent.appendChild(containerRef)
			}
		}
	})
</script>

{#if !isRemoved}
	<div
		class="float-widget"
		class:circle-type={styleConfig.playerWindowType === 'circle'}
		class:entered={hasEntered}
		class:exiting={isExiting}
		class:limit-in-container={limitInContainerConfig.limitFloat}
		class:hidden={previewVisible}
		bind:this={containerRef}
		class:minimized={isMinimized}
		on:click={handleFloatClick}
		on:keydown={handleFloatKeydown}
		role="button"
		tabindex="0"
	>
		<div
			class={`float-player-container ${styleConfig.playerWindowType}`}
			bind:this={playerContainerRef}
			style="width: {playerSize.width}; aspect-ratio: {playerSize.aspectRatio};"
		></div>
		<button
			class="float-minimize-btn"
			on:click|stopPropagation={toggleMinimize}
			aria-label="关闭浮窗"
		>
			×
		</button>
	</div>
{/if}

<!-- 预览弹层 -->
<PreviewOverlay
	{videoList}
	{playerOptions}
	{baseConfig}
	{styleConfig}
	limitInContainer={limitInContainerConfig.limitPopover}
	ownerId={widgetOwnerId}
	forceMobile={resolvedForceMobile}
	enableInternalSyncGuard={true}
	isVisible={previewVisible}
	currentIndex={previewIndex}
	onClose={handlePreviewClose}
	onLoadMore={handlePreviewLoadMore}
/>

<style lang="scss">
	.float-widget {
		position: fixed;
		bottom: 20px;
		left: 20px;
		z-index: 9999;
		cursor: pointer;
		--float-slide-offset: calc(-100% - 20px);
		transform: translateX(var(--float-slide-offset));
		opacity: 0;
		transition:
			transform 1.5s ease,
			opacity 0.6s ease;

		&.limit-in-container {
			position: absolute;
			bottom: 20px;
			left: 20px;
			--float-slide-offset: -100%;
		}

		&.hidden {
			opacity: 0;
			visibility: hidden;
			pointer-events: none;
		}

		&.entered {
			transform: translateX(0);
			opacity: 1;
		}

		&.exiting {
			transform: translateX(var(--float-slide-offset));
			opacity: 0;
			pointer-events: none;
		}

		&.minimized {
			.float-player-container {
				opacity: 0;
				pointer-events: none;
				transform: scale(0.6);
				transform-origin: bottom left;
			}

			.float-minimize-btn {
				opacity: 1;
			}
		}

		// 悬浮小窗中：隐藏所有挂件和时间，只保留纯视频
		:global(.kplayer-state-wrap),
		:global(.kwplayer-card-layer),
		:global(.kwplayer-card-layer--normal),
		:global(.kwplayer-card-layer--center),
		:global(.kwplayer-control__mask),
		:global(.kwplayer-control__top),
		:global(.kwplayer-control__pendant),
		:global(.kwplayer-top-right-pendant),
		:global(.kwplayer-widget),
		:global(.kwplayer-inquiry-form),
		:global(.kwplayer-shoppable),
		:global(.kwplayer-control__progress),
		:global(.kwplayer-control__bottom),
		:global(.kwplayer-control__bottom__left),
		:global(.kwplayer-control__bottom__right),
		:global(.kwplayer-control__time),
		:global(.kwplayer-video-fullscreen),
		:global(.kwplayer-mobile-popup),
		:global(.kwplayer-subtitle-text),
		:global(.kwplayer-player-layer),
		:global(.kwplayer-shopify-product-carousel) {
			display: none !important;
		}
	}

	.float-player-container {
		position: relative;
		border-radius: 12px;
		overflow: hidden;
		background: #000;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);

		&.circle {
			border-radius: 50%;
		}

		&.vertical,
		&.horizontal {
			border-radius: 12px;
		}

		:global(.kplayer) {
			width: 100%;
			height: 100%;
		}

		// 确保视频内容居中显示，无黑边
		:global(.kplayer-video-wrap) {
			display: flex;
			align-items: center;
			justify-content: center;
			width: 100%;
			height: 100%;
		}

		:global(.kplayer-video-wrap video) {
			object-fit: cover;
			width: 100%;
			height: 100%;
		}

		// 确保封面图也居中显示
		:global(.kplayer-poster) {
			background-size: cover;
			background-position: center;
		}
	}

	.float-minimize-btn {
		width: 24px;
		height: 24px;
		position: absolute;
		top: -15px;
		right: -15px;
		background: rgba(0, 0, 0, 0.6);
		color: #fff;
		border: none;
		border-radius: 50%;
		cursor: pointer;
		font-size: 12px;
		transition: background 0.3s;
		opacity: 0.85;
		font-size: 18px;
		z-index: 100;

		&:hover {
			background: rgba(0, 0, 0, 0.8);
		}
	}

	.float-widget.circle-type {
		.float-minimize-btn {
			top: 0px;
			right: 0px;
		}
	}
</style>
