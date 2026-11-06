<script lang="ts">
	import { onMount, onDestroy, tick } from 'svelte'
	import type {
		VideoItem,
		VideoWidgetSwiperStyle,
		VideoWidgetFloatStyle,
		VideoListExtendOptions
	} from '@/types'
	import type { VodPlayerOptions } from '@/types'
	import { TriggerMethod } from '@/types'
	import { isMobile } from '@/common/utils/utils'
	// 按需导入 Swiper，只导入需要的模块
	import { register } from 'swiper/element'
	import 'swiper/css'
	import { createSwiperControls } from '../hooks/use-swiper-controls'
	import { previewService } from '@/core/preview-service'
	import { playerPool } from '@/core/player-pool'
	import { isValidIndex, getValidIndex } from '@/common/utils/validation'
	import { getSwiperInstance } from '@/common/utils/swiper-types'
	import type { PreviewCloseReason } from '@/common/types/preview'
	import { createMobileSwiperTipsState } from '@/widgets/utils/mobile-swiper-tips-state'
	import mobileSwiperTipsImg from '@/common/images/mobile-swiper-tips.png'

	type BaseConfig = NonNullable<VideoListExtendOptions['baseConfig']> | Record<string, never>

	export let isVisible: boolean = false
	export let videoList: VideoItem[] = []
	export let currentIndex: number = 0
	export let playerOptions: Partial<VodPlayerOptions> = {}
	export let onClose: ((currentIndex: number, reason?: PreviewCloseReason) => void) | undefined
	export let onLoadMore: (() => void) | undefined
	export let limitInContainer: boolean = false
	export let forceMobile: boolean = false
	export let baseConfig: BaseConfig = {}
	// 所属组件样式配置，用于控制是否开启自定义画中画
	export let styleConfig: VideoWidgetSwiperStyle | VideoWidgetFloatStyle | undefined
	// 标识所属的预览实例（用于多组件隔离）
	export let ownerId: string | undefined

	$: useEmptyPlayer = baseConfig.useVideoExample ?? false

	let swiperEl: HTMLElement | null = null
	let activeIndex = currentIndex
	const swiperControls = createSwiperControls({
		swiperEl,
		total: videoList.length,
		initialIndex: currentIndex,
		onLoadMore,
		preloadThreshold: 4
	})
	let prevDisabled = swiperControls.prevDisabled
	let nextDisabled = swiperControls.nextDisabled

	$: swiperControls.setSwiperEl(swiperEl)
	$: swiperControls.setTotal(videoList.length)
	$: if (isVisible) updateDisabledState()
	let playerContainers: (HTMLDivElement | null)[] = []
	let previousBodyOverflow: string | null = null
	let previousBodyPaddingRight: string | null = null
	let isMini = false
	let lastPreviewIndex = currentIndex
	let overlayRootElement: HTMLElement | null = null
	let previewServiceContainer: HTMLDivElement | null = null
	let eventListenerAttached = false
	// 移动端滑动提示：首次打开时显示
	let showMobileSwiperTips = false
	// 移动端滑动提示：统一状态管理（类似 createVideoLoadState）
	const mobileSwiperTipsState = createMobileSwiperTipsState((visible) => {
		showMobileSwiperTips = visible
	})
	// 用于存储原始父元素，以便在 limitInContainer 为 true 时恢复
	let originalParent: HTMLElement | null = null
	let originalNextSibling: Node | null = null
	// 标记是否已经通过 handleClose 调用了 onClose，避免重复调用
	let onCloseCalled = false
	// 标记：由组件内部触发的 currentIndex 变更（例如滑动），避免向父组件重复触发迁移
	let suppressExternalSync = false
	// 是否启用内部滑动抑制外部迁移（浮窗需要，轮播列表默认不需要）
	export let enableInternalSyncGuard = false
	// 订阅 previewService 状态变化，用于同步 isMini 状态
	let unsubscribePreviewService: (() => void) | null = null
	// 上一次 previewService 通知的 isMini 状态
	let lastServiceIsMini: boolean | undefined = undefined

	function markInternalSync(): void {
		if (enableInternalSyncGuard) {
			suppressExternalSync = true
		}
	}

	function shouldSuppressExternalSync(): boolean {
		return enableInternalSyncGuard && suppressExternalSync
	}

	function resetInternalSyncFlag(): void {
		suppressExternalSync = false
	}

	function setCurrentPlayerMuted(muted: boolean): void {
		const videoId = videoList[activeIndex]?.videoId
		if (!videoId) {
			return
		}
		const player = playerPool.getPlayer(videoId, ownerId)
		if (player && 'muted' in player) {
			;(player as any).muted = muted
		}
	}

	// 保存每个播放器的事件处理器，用于正确移除
	const playerEndedHandlers = new Map<number, () => void>()

	// 统一处理播放器迁移触发
	function triggerPlayerMigration(index: number, reason: PreviewCloseReason) {
		// 验证索引有效性
		if (!isValidIndex(index, videoList.length)) {
			return
		}

		// 根据原因决定是否设置标志
		if (reason === 'close') {
			onCloseCalled = true
		}

		onClose?.(index, reason)
	}

	// 是否开启自定义画中画（右下角缩小窗口）
	$: enablePictureInPicture =
		(styleConfig as VideoWidgetSwiperStyle | undefined)?.enablePictureInPicture === true

	// 合并 isMini 相关的响应式逻辑
	$: {
		// 注意：当 currentIndex 变化时，不再自动将 isMini 设为 false
		// 因为我们无法区分这个变化是来自 "open" 操作（用户点击视频卡片）还是 "内部滑动"
		// isMini 的状态由 previewService.isMini 控制，通过订阅 previewService 同步
		if (currentIndex !== lastPreviewIndex) {
			lastPreviewIndex = currentIndex
			// 移除：isMini = false（由 previewService 订阅处理）
		}

		if (!enablePictureInPicture && isMini) {
			isMini = false
		}

		// 只在 isVisible 或 isMini 变化时更新 triggerIntercept
		if (isVisible) {
			updatePlayersTriggerIntercept()
		}
	}

	// 注册 swiper web components
	register()

	// 计算是否为移动端
	$: isMobileDevice = forceMobile || isMobile()

	// 竖屏布局：移动端始终竖屏；PC 根据 swiper 样式 ratio 判断
	let isVerticalLayout = false
	$: {
		const verticalByConfig =
			(styleConfig as VideoWidgetSwiperStyle)?.ratio === '9:16' ||
			(styleConfig as VideoWidgetFloatStyle)?.playerWindowType === 'vertical'
		isVerticalLayout = isMobileDevice || verticalByConfig
	}

	// 计算禁用状态
	$: prevDisabled = activeIndex <= 0
	$: nextDisabled = activeIndex >= videoList.length - 1

	function getScrollbarWidth(): number {
		if (typeof window === 'undefined') {
			return 0
		}
		return window.innerWidth - document.documentElement.clientWidth
	}

	function lockBodyScroll() {
		if (typeof document === 'undefined') {
			return
		}
		if (previousBodyOverflow !== null) {
			return
		}
		const body = document.body
		previousBodyOverflow = body.style.overflow || ''
		previousBodyPaddingRight = body.style.paddingRight || ''
		const scrollbarWidth = getScrollbarWidth()
		if (scrollbarWidth > 0) {
			body.style.paddingRight = `${scrollbarWidth}px`
		}
		body.style.overflow = 'hidden'
	}

	function unlockBodyScroll() {
		if (typeof document === 'undefined') {
			return
		}
		if (previousBodyOverflow === null) {
			return
		}
		const body = document.body
		body.style.overflow = previousBodyOverflow
		body.style.paddingRight = previousBodyPaddingRight || ''
		previousBodyOverflow = null
		previousBodyPaddingRight = null
	}

	// 绑定每个 slide 的播放器容器
	function setContainer(node: HTMLDivElement, index: number) {
		playerContainers[index] = node
		return {
			destroy() {
				playerContainers[index] = null
			}
		}
	}

	// 初始化播放器（使用 PlayerPool）
	// 初始化指定索引的播放器（如有缓存则迁移）
	async function initPlayer(index: number) {
		const container = playerContainers[index]
		if (!container || !videoList[index]) {
			return
		}

		const video = videoList[index]

		// 画中画模式下，拦截所有非点击的触发方式（暂停、结束、时间、自动、循环）
		const triggerIntercept = isMini
			? (triggerMethod: TriggerMethod) => {
					// 只允许点击触发，其他触发方式都拦截
					return triggerMethod === TriggerMethod.Click
				}
			: undefined

		// 使用 PlayerPool 获取或创建播放器（如果播放器已存在，会自动迁移到当前容器）
		const aspectRatio = isVerticalLayout ? '9:16' : '16:9'
		const player = await playerPool.getOrCreatePlayer({
			videoId: video.videoId,
			ownerId,
			container,
			playerOptions: {
				...playerOptions,
				triggerIntercept,
				forceMobile: isVerticalLayout
			},
			autoplay: index === activeIndex,
			useEmptyPlayer,
			aspectRatio: aspectRatio as '16:9' | '9:16',
			width: '100%',
			height: '100%'
		})
		const playerElement = container.querySelector('.kplayer') || container.firstElementChild

		// 确保播放器元素填满容器
		// 如果播放器是从其他地方迁移过来的，可能需要更新尺寸
		if (playerElement && 'style' in playerElement) {
			;(playerElement as HTMLElement).style.width = '100%'
			;(playerElement as HTMLElement).style.height = '100%'
		}

		// 触发 resize 事件，让播放器重新计算尺寸
		if ('resize' in player && typeof player.resize === 'function') {
			try {
				// 等待 DOM 更新
				await tick()
				player.resize()
			} catch (e) {
				// 忽略错误
			}
		}

		// 监听播放结束，自动切换到下一个视频
		// 先移除旧的事件监听器（如果存在）
		const oldEndedHandler = playerEndedHandlers.get(index)
		if (oldEndedHandler) {
			player.off?.('ended', oldEndedHandler)
		}

		const endedHandler = () => {
			// 使用闭包保存当前的 activeIndex，避免异步问题
			const currentActiveIndex = activeIndex
			// 如果已经是最后一个，就不再向后切换
			if (currentActiveIndex >= videoList.length - 1) {
				return
			}
			swiperControls.toNextSlide()
		}

		// 保存事件处理器引用
		playerEndedHandlers.set(index, endedHandler)

		// 绑定新的事件监听器
		player.on?.('ended', endedHandler)
	}

	// 更新所有播放器的 triggerIntercept
	let lastIsMini: boolean | undefined = undefined
	function updatePlayersTriggerIntercept() {
		if (!videoList.length) return
		// 如果 isMini 没有变化，跳过更新
		if (lastIsMini === isMini) {
			return
		}
		lastIsMini = isMini

		const triggerIntercept = isMini
			? (triggerMethod: TriggerMethod) => {
					// 画中画模式下，只允许点击触发，其他触发方式都拦截
					return triggerMethod === TriggerMethod.Click
				}
			: undefined

		// 更新所有相关播放器的 triggerIntercept
		videoList.forEach((video) => {
			const player = playerPool.getPlayer(video.videoId, ownerId)
			if (player && 'playerOptions' in player && player.playerOptions) {
				player.playerOptions.triggerIntercept = triggerIntercept
			}
		})
	}

	// 播放当前视频
	async function playCurrentVideo() {
		if (activeIndex < 0 || activeIndex >= videoList.length) {
			return
		}

		const currentVideo = videoList[activeIndex]
		if (!currentVideo) {
			return
		}

		// 确保当前播放器已初始化并迁移到正确的容器
		const container = playerContainers[activeIndex]
		if (container) {
			// 确保播放器在正确的容器中
			const player = playerPool.getPlayer(currentVideo.videoId, ownerId)
			if (player) {
				// 检查播放器是否在正确的容器中
				const playerContainer = playerPool.getContainer(currentVideo.videoId, ownerId)
				if (playerContainer !== container) {
					try {
						await playerPool.migratePlayer(currentVideo.videoId, container, ownerId)
						// 等待迁移完成后再初始化
						await new Promise((resolve) => setTimeout(resolve, 50))
					} catch (error) {
						console.error('[PreviewOverlay] Migration failed, will recreate player:', error)
						// 迁移失败，说明播放器的 DOM 已经丢失
						// 让 initPlayer 重新创建播放器
						// 不需要额外处理，getOrCreatePlayer 会处理重新创建
					}
				}
			}

			await initPlayer(activeIndex)
		} else {
			console.warn(
				'[PreviewOverlay] playCurrentVideo: Container not available for activeIndex:',
				activeIndex
			)
		}

		// 暂停其他播放器
		videoList.forEach((video, index) => {
			if (index !== activeIndex) {
				const player = playerPool.getPlayer(video.videoId, ownerId)
				if (player) {
					player.pause?.()
				}
			}
		})

		// 播放当前视频
		const currentPlayer = playerPool.getPlayer(currentVideo.videoId, ownerId)
		if (currentPlayer) {
			setCurrentPlayerMuted(false)
			currentPlayer.play?.()
		}
	}

	// 处理滑动变化（参考 swiper-widget.svelte）
	async function handleSlideChange(event: CustomEvent) {
		swiperControls.handleSlideChange(event)
		const target = event.target as HTMLElement
		const swiper = getSwiperInstance(target)
		if (swiper) {
			const realIndex = typeof swiper.realIndex === 'number' ? swiper.realIndex : swiper.activeIndex
			if (typeof realIndex === 'number' && realIndex !== activeIndex) {
				activeIndex = realIndex
				swiperControls.updateActiveIndex(realIndex)

				// 重要：更新 previewService 的状态，让 video-card 能正确判断哪个视频在画中画
				// 注意：只更新状态，不操作播放器，因为播放器由 preview-overlay 自己管理
				const currentVideo = videoList[realIndex]
				if (currentVideo) {
					markInternalSync()
					previewService.updateCurrentVideo(currentVideo.videoId, realIndex)
				}

				await playCurrentVideo()
				updateDisabledState()
			}
		}
	}

	function updateDisabledState() {
		const state = videoList.length
		prevDisabled = activeIndex <= 0
		nextDisabled = activeIndex >= state - 1
	}

	// 移动端滑动提示：统一同步（绑定交互监听、在不满足条件时自动隐藏但不写 localStorage）
	$: mobileSwiperTipsState.sync({
		eligible: isVisible && isMobileDevice && !isMini,
		target: overlayRootElement
	})

	// 关闭页面上其他的画中画实例
	async function closeOtherMiniOverlays() {
		if (typeof document === 'undefined') {
			return
		}

		// 等待 DOM 渲染完成，确保 overlayRootElement 已经被绑定
		await tick()

		// 查找所有处于画中画模式的预览弹层
		const allMiniOverlays = document.querySelectorAll('.preview-overlay.mini')
		allMiniOverlays.forEach((overlay) => {
			// 跳过当前组件（如果 overlayRootElement 已经绑定）
			if (
				overlayRootElement &&
				(overlay === overlayRootElement || overlay.contains(overlayRootElement))
			) {
				return
			}
			// 触发关闭事件，让其他组件自己关闭
			const closeEvent = new CustomEvent('close-other-mini-overlay', {
				bubbles: true,
				cancelable: true
			})
			overlay.dispatchEvent(closeEvent)
		})
	}

	// 进入自定义画中画模式（预览缩小到右下角）
	function enterMiniMode() {
		if (!enablePictureInPicture) {
			// 未开启画中画时，直接关闭
			triggerPlayerMigration(activeIndex, 'close')
			return
		}

		// 关闭页面上其他的画中画实例
		closeOtherMiniOverlays()

		// 重要：进入画中画前，先同步 Swiper 的当前索引到 activeIndex
		// 确保画中画显示的是当前实际显示的视频，而不是旧的 activeIndex
		const swiper = getSwiperInstance(swiperEl)
		if (swiper) {
			const realIndex = typeof swiper.realIndex === 'number' ? swiper.realIndex : swiper.activeIndex
			if (typeof realIndex === 'number' && realIndex !== activeIndex) {
				activeIndex = realIndex
				swiperControls.updateActiveIndex(realIndex)
				// 同步更新 previewService 的状态
				// 注意：只更新状态，不操作播放器，因为播放器由 preview-overlay 自己管理
				const currentVideo = videoList[realIndex]
				if (currentVideo) {
					markInternalSync()
					previewService.updateCurrentVideo(currentVideo.videoId, realIndex)
				}
			}
		}

		// 通知 previewService 进入画中画模式
		previewService.enterPictureInPicture(ownerId)

		isMini = true
		// 更新所有播放器的 triggerIntercept
		updatePlayersTriggerIntercept()
		// 确保当前视频继续播放
		playCurrentVideo()
	}

	// 从画中画恢复到完整预览
	function handleMiniExpand() {
		isMini = false
		// 更新所有播放器的 triggerIntercept
		updatePlayersTriggerIntercept()
	}

	// 处理关闭：
	// - 全屏预览 + 开启画中画：先进入右下角画中画
	// - 画中画状态 / 未开启画中画：彻底关闭
	function handleClose() {
		if (!isMini && enablePictureInPicture) {
			enterMiniMode()
			return
		}
		isMini = false
		setCurrentPlayerMuted(true)
		triggerPlayerMigration(activeIndex, 'close')
		previewService.close(ownerId)
	}

	// 处理遮罩层点击
	function handleOverlayClick(event: MouseEvent) {
		if (event.target === event.currentTarget) {
			handleClose()
		}
	}

	// 键盘事件处理
	function handleKeydown(event: KeyboardEvent) {
		if (!isVisible) return

		switch (event.key) {
			case 'ArrowUp':
				event.preventDefault()
				if (!isMobileDevice) {
					swiperControls.toPrevSlide()
				}
				break
			case 'ArrowDown':
				event.preventDefault()
				if (!isMobileDevice) {
					swiperControls.toNextSlide()
				}
				break
			case 'Escape':
				event.preventDefault()
				handleClose()
				break
		}
	}

	// 当容器准备好时，设置 PreviewService 的容器
	$: if (previewServiceContainer && isVisible) {
		previewService.setContainer(previewServiceContainer)
	}

	// 监听可见性变化（负责初始化 / 销毁播放器）
	let wasVisible = false
	$: if (isVisible && !wasVisible) {
		// 只在弹层刚打开时执行一次
		wasVisible = true
		onCloseCalled = false // 重置标志，因为预览重新打开了

		// 检查是否需要显示移动端滑动提示
		mobileSwiperTipsState.maybeShow(isMobileDevice && !isMini)

		// 立即关闭页面上其他的画中画实例（不等待 DOM 渲染）
		// 因为此时当前组件还没有 mini class，所以不会被误关闭
		if (typeof document !== 'undefined') {
			const allMiniOverlays = document.querySelectorAll('.preview-overlay.mini')
			allMiniOverlays.forEach((overlay) => {
				// 触发关闭事件，让其他组件自己关闭
				const closeEvent = new CustomEvent('close-other-mini-overlay', {
					bubbles: true,
					cancelable: true
				})
				overlay.dispatchEvent(closeEvent)
			})
		}

		// 等待 DOM 更新后初始化播放器
		setTimeout(async () => {
			activeIndex = currentIndex
			swiperControls.updateActiveIndex(activeIndex)

			// 确保容器已准备好
			await tick()

			if (playerContainers[activeIndex]) {
				await initPlayer(activeIndex)
				await playCurrentVideo()
			} else {
				console.warn('[PreviewOverlay] Container not ready for activeIndex:', activeIndex)
			}

			// 同步 Swiper 位置
			const swiper = getSwiperInstance(swiperEl)
			if (swiper) {
				swiper.slideTo(currentIndex)
			}
			updateDisabledState()
		}, 0)
	} else if (!isVisible && wasVisible) {
		// 只在弹层刚关闭时执行一次
		wasVisible = false
		setCurrentPlayerMuted(true)

		// 重要：当预览被关闭时（无论是通过关闭按钮还是打开新预览），
		// 都需要调用 onClose 回调，让父组件迁移播放器回原容器
		// 但如果已经通过 handleClose 调用过，则不再重复调用
		if (!onCloseCalled) {
			const indexToMigrate = getValidIndex(activeIndex, videoList.length, currentIndex)
			triggerPlayerMigration(indexToMigrate, 'close')
		}
		onCloseCalled = false // 重置标志

		// 注意：不再销毁播放器，PlayerPool 会自动管理
		// 只需要清理容器引用和事件处理器
		playerContainers = []
		playerEndedHandlers.clear()
		activeIndex = 0
		isMini = false
	}

	// 外部切换 currentIndex 时（例如 mini 模式下点击其它视频）同步播放器状态
	let lastPropCurrentIndex = currentIndex
	$: if (isVisible && currentIndex !== lastPropCurrentIndex) {
		const previousIndex = lastPropCurrentIndex
		lastPropCurrentIndex = currentIndex

		// 重要：如果切换了视频，先迁移之前视频的播放器回原容器
		// 这样可以确保之前视频的播放器不会留在预览容器中
		if (
			!shouldSuppressExternalSync() &&
			isValidIndex(previousIndex, videoList.length) &&
			previousIndex !== currentIndex
		) {
			// 通过 onClose 回调通知父组件迁移之前视频的播放器
			// 注意：这里不调用 previewService.close，因为预览还在显示，只是切换了视频
			triggerPlayerMigration(previousIndex, 'switch')
		}

		// 当前索引变更已被消费，重置内部标记
		resetInternalSyncFlag()

		activeIndex = currentIndex
		lastPreviewIndex = currentIndex
		// 注意：不再将 isMini 设为 false，由 previewService 订阅处理
		swiperControls.updateActiveIndex(activeIndex)
		const swiper = getSwiperInstance(swiperEl)
		if (swiper) {
			swiper.slideTo(activeIndex)
		}
		initPlayer(activeIndex).then(() => {
			playCurrentVideo()
		})
		updateDisabledState()
	}

	// 统一管理 body 滚动锁定：
	// 全屏预览时锁定；画中画或关闭时解锁
	$: {
		if (isVisible && !isMini && !limitInContainer) {
			lockBodyScroll()
		} else if ((!isVisible || isMini) && !limitInContainer) {
			unlockBodyScroll()
		}
	}

	// 监听视频列表变化，初始化新视频的播放器
	$: if (isVisible && videoList.length > 0) {
		// 初始化当前和相邻的播放器
		const startIndex = Math.max(0, activeIndex - 1)
		const endIndex = Math.min(videoList.length - 1, activeIndex + 1)
		for (let i = startIndex; i <= endIndex; i++) {
			if (playerContainers[i]) {
				const video = videoList[i]
				// 如果播放器还不存在，初始化它
				if (video && !playerPool.getPlayer(video.videoId, ownerId)) {
					initPlayer(i)
				}
			}
		}
	}

	// 处理其他组件要求关闭画中画的事件
	function handleCloseOtherMiniOverlay(event: Event) {
		// 如果当前组件处于画中画模式，关闭它
		// 注意：这里只是退出画中画模式，预览还在显示，所以不调用 onClose
		// 只有当 isVisible 变为 false 时，才会在 else if 分支中调用 onClose
		if (isMini && isVisible) {
			isMini = false
			// 如果画中画被关闭后，预览也被关闭（比如打开了新预览），
			// 会在 else if (!isVisible && wasVisible) 分支中调用 onClose
		}
	}

	// Portal 逻辑：当 limitInContainer 为 false 时，将预览层插入到 body
	$: if (overlayRootElement && isVisible && !limitInContainer) {
		// 如果还没有移动到 body，则移动
		if (overlayRootElement.parentElement !== document.body) {
			// 保存原始位置信息
			originalParent = overlayRootElement.parentElement
			originalNextSibling = overlayRootElement.nextSibling
			// 移动到 body
			document.body.appendChild(overlayRootElement)
		}
	} else if (overlayRootElement && (!isVisible || limitInContainer)) {
		// 如果已经移动到 body，且需要恢复，则移回原位置
		if (overlayRootElement.parentElement === document.body && originalParent) {
			// 移回原位置
			if (originalNextSibling) {
				originalParent.insertBefore(overlayRootElement, originalNextSibling)
			} else {
				originalParent.appendChild(overlayRootElement)
			}
			originalParent = null
			originalNextSibling = null
		}
	}

	// 当根元素和可见性都准备好时，绑定事件监听器
	$: if (overlayRootElement && isVisible && !eventListenerAttached) {
		overlayRootElement.addEventListener('close-other-mini-overlay', handleCloseOtherMiniOverlay)
		eventListenerAttached = true
	} else if ((!overlayRootElement || !isVisible) && eventListenerAttached) {
		if (overlayRootElement) {
			overlayRootElement.removeEventListener(
				'close-other-mini-overlay',
				handleCloseOtherMiniOverlay
			)
		}
		eventListenerAttached = false
	}

	onMount(() => {
		document.addEventListener('keydown', handleKeydown)

		// 订阅 previewService 状态变化，用于同步 isMini 状态
		// 当 previewService.open() 被调用时（用户点击视频卡片），isMini 会被设为 false
		// 我们需要同步这个状态到本地
		unsubscribePreviewService = previewService.subscribe((state) => {
			// 如果收到关闭通知，且 ownerId 匹配，关闭预览
			if (!state.isVisible && ownerId && state.ownerId === ownerId) {
				// 强制关闭预览（包括画中画）
				isMini = false
				setCurrentPlayerMuted(true)
				triggerPlayerMigration(activeIndex, 'close')
				isVisible = false
				return
			}
			
			// 只处理属于当前组件的状态
			if (ownerId && state.ownerId && state.ownerId !== ownerId) {
				return
			}

			// 当 previewService.isMini 从 true 变为 false 时（即调用了 open()）
			// 同步本地的 isMini 状态
			if (lastServiceIsMini === true && state.isMini === false && isMini) {
				isMini = false
			}
			lastServiceIsMini = state.isMini
		})
	})

	onDestroy(() => {
		document.removeEventListener('keydown', handleKeydown)
		// 取消订阅 previewService
		unsubscribePreviewService?.()
		unsubscribePreviewService = null
		if (overlayRootElement) {
			overlayRootElement.removeEventListener(
				'close-other-mini-overlay',
				handleCloseOtherMiniOverlay
			)
			// 如果元素在 body 中，需要移回原位置或移除
			if (overlayRootElement.parentElement === document.body && originalParent) {
				if (originalNextSibling) {
					originalParent.insertBefore(overlayRootElement, originalNextSibling)
				} else {
					originalParent.appendChild(overlayRootElement)
				}
			}
		}
		unlockBodyScroll()
		mobileSwiperTipsState.cleanup()
		// 注意：不再手动销毁播放器，PlayerPool 会自动管理
		playerContainers = []
	})
</script>

{#if isVisible}
	<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
	<div
		bind:this={overlayRootElement}
		class="preview-overlay"
		class:limit-in-container={limitInContainer}
		class:mini={isMini}
		class:mobile={isMobileDevice}
		class:vertical={isVerticalLayout}
		on:click={handleOverlayClick}
		on:keydown={(e) => e.key === 'Escape' && handleClose()}
		role="dialog"
		aria-modal="true"
		tabindex="-1"
	>
		<div
			class="preview-overlay__content"
			class:p-mobile-video-layout={isMobileDevice}
			role="presentation"
			tabindex="-1"
		>
			<!-- 视频播放器区域 -->
			<div class="preview-overlay__player">
				<div class="preview-overlay__player-container" bind:this={previewServiceContainer}>
					<swiper-container
						bind:this={swiperEl}
						direction="vertical"
						slides-per-view="1"
						space-between="0"
						mousewheel-control="true"
						mousewheel-sensitivity="0.5"
						allow-touch-move="true"
						simulate-touch="true"
						touch-start-prevent-default="false"
						initial-slide={currentIndex}
						on:swiperslidechange={handleSlideChange}
					>
						<div class="c-mobile-video-swiper__start">
							<span class="c-mobile-video-swiper__start-content">This is the first video</span>
						</div>
						{#each videoList as video, index}
							<swiper-slide>
								<div class="preview-overlay__player-item">
									<div use:setContainer={index}></div>
								</div>
							</swiper-slide>
						{/each}
						<div class="c-mobile-video-swiper__end">
							<span class="c-mobile-video-swiper__end-content">This is the end video</span>
						</div>
					</swiper-container>
				</div>

				<div class="preview-overlay__side">
					<!-- 关闭按钮（PC 端：在上下切换按钮上方；移动端/画中画由对应样式覆盖） -->
					<button class="preview-overlay__close" on:click={handleClose} aria-label="关闭">
						<svg fill="none" width="18" height="18" viewBox="0 0 18 18">
							<path
								d="M7.7929306,9.2071495L0,1.4142098L1.4142101,0L9.2071304,7.79285L17.000029,0L18.414228,1.4142098L10.62133,9.2071495L18.414228,16.99995L17.000029,18.414249L9.2071304,10.621349L1.4142101,18.414249L0,16.99995L7.7929306,9.2071495Z"
								fill="#FFFFFF"
							/>
						</svg>
					</button>
					<!-- PC 端右侧切换按钮 -->
					{#if !isMobileDevice && !isMini}
						<div class="preview-overlay__controller">
							<button
								class="preview-overlay__controller-btn preview-overlay__controller-btn--prev"
								class:disabled={prevDisabled}
								on:click={swiperControls.toPrevSlide}
								aria-label="上一个视频"
							>
								<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
									<path
										d="M12 19L5 12L12 5"
										stroke="currentColor"
										stroke-width="2"
										stroke-linecap="round"
										stroke-linejoin="round"
									/>
								</svg>
							</button>
							<button
								class="preview-overlay__controller-btn preview-overlay__controller-btn--next"
								class:disabled={nextDisabled}
								on:click={swiperControls.toNextSlide}
								aria-label="下一个视频"
							>
								<svg width="24" height="24" viewBox="0 0 24 24" fill="none">
									<path
										d="M12 5L19 12L12 19"
										stroke="currentColor"
										stroke-width="2"
										stroke-linecap="round"
										stroke-linejoin="round"
									/>
								</svg>
							</button>
						</div>
					{/if}
				</div>
			</div>

			{#if isMini}
				<!-- 画中画放大按钮 -->
				<button
					class="preview-overlay__mini-expand"
					on:click={handleMiniExpand}
					aria-label="放大预览"
				>
					<svg fill="none" version="1.1" width="18" height="18" viewBox="0 0 18 18"
						><g
							><path
								d="M18,0L10.5,0L13.5429,3.0428901L10.2929,6.2928896L11.7071,7.7070999L14.9571,4.4571099L18,7.5L18,0ZM0,18L7.5,18L4.4571099,14.9571L7.7070999,11.7071L6.2928896,10.2929L3.0428901,13.5429L0,10.5L0,18Z"
								fill="#FFFFFF"
								fill-opacity="1"
								style="mix-blend-mode:passthrough"
							/></g
						></svg
					>
				</button>
			{/if}

			<!-- 移动端滑动提示 -->
			{#if showMobileSwiperTips && isMobileDevice && !isMini}
				<div class="preview-overlay__swiper-tips">
					<div class="preview-overlay__swiper-tips-content">
						<img src={mobileSwiperTipsImg} alt="Swipe up to see more videos" />
						<div class="preview-overlay__swiper-tips-text">Swipe up to see more videos</div>
					</div>
				</div>
			{/if}
		</div>
	</div>
{/if}

<style lang="scss">
	.preview-overlay {
		position: fixed;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		max-width: 100vw;
		max-height: 100vh;
		background-color: rgb(0 0 0 / 80%);
		z-index: 2147483647;
		display: flex;
		align-items: center;
		justify-content: center;

		// 当不在容器内时，确保占满整个视口
		&:not(.limit-in-container) {
			width: 100vw;
			height: 100vh;
		}

		&.limit-in-container {
			position: absolute;
			top: 0;
			left: 0;
			width: 100%;
			height: 100%;
			z-index: 1000;
		}
	}

	.preview-overlay__content {
		position: relative;
		width: 90%;
		height: 90%;
		display: flex;
		align-items: center;
		justify-content: center;

		&.p-mobile-video-layout {
			width: 100%;
			height: 100%;
		}
	}

	.preview-overlay__player {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 90%;

		.preview-overlay.mobile & {
			width: 100%;
			height: 100%;
		}
	}

	.preview-overlay__side {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 16px;
		margin-left: 20px;
		align-self: stretch;
		position: relative;
	}

	.preview-overlay.mini .preview-overlay__side {
		margin-left: 0;
	}

	.preview-overlay.mobile .preview-overlay__side {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		margin-left: 0 !important;
		height: auto;
	}

	.preview-overlay__player-container {
		position: relative;
		width: 100%;
		height: 100%;
		max-width: 1200px;
		max-height: 800px;
		aspect-ratio: 16 / 9;
		overflow: hidden;
		border-radius: 8px;

		.preview-overlay.mobile & {
			max-width: 100vw !important;
			max-height: 100vh !important;
		}
	}

	/* 竖屏布局：以高度为准，宽度按 9:16 自动缩放 */
	.preview-overlay.vertical .preview-overlay__player {
		height: 100%;
	}

	.preview-overlay.vertical .preview-overlay__player-container {
		width: auto;
		height: 100%;
		max-width: 100%;
		max-height: 100%;
		aspect-ratio: 9 / 16;
	}

	.preview-overlay.mobile .preview-overlay__player-container {
		width: 100% !important;
		height: 100% !important;
		max-width: 100vw !important;
		max-height: 100vh !important;
		border-radius: 0;
	}

	/* 画中画（右下角缩小）布局 */
	.preview-overlay.mini {
		position: fixed;
		right: 16px;
		bottom: 16px;
		left: auto;
		top: auto;
		width: 360px;
		height: 203px; // 16:9
		background-color: transparent;
		align-items: flex-end;
		justify-content: flex-end;
		z-index: 10000;
		border-radius: 12px !important;
		overflow: hidden;

		&.limit-in-container {
			position: absolute;
			right: 16px;
			bottom: 16px;
			left: auto;
			top: auto;
			width: 320px;
			height: 180px;
			z-index: 1000;
		}
	}

	/* 竖屏画中画：宽高按 9:16 */
	.preview-overlay.mini.vertical {
		width: 203px;
		height: 360px;
	}

	.preview-overlay.mini.vertical.limit-in-container {
		width: 180px;
		height: 320px;
	}

	.preview-overlay.mini .preview-overlay__content {
		width: 100%;
		height: 100%;
	}

	.preview-overlay.mini .preview-overlay__player {
		width: 100%;
	}

	.preview-overlay.mini .preview-overlay__player-container {
		width: 100%;
		height: 100%;
		max-width: 100%;
		max-height: 100%;
	}

	.preview-overlay.mini.vertical .preview-overlay__player-container {
		width: auto;
		height: 100%;
		max-width: 100%;
		max-height: 100%;
		aspect-ratio: 9 / 16;
	}

	.preview-overlay__player-item {
		width: 100%;
		height: 100%;
		position: relative;
		background-color: rgba(0, 0, 0, 0.4);
		border-radius: 8px;
		overflow: hidden;

		// 确保占位播放器容器有高度
		> div {
			width: 100%;
			height: 100%;
			position: relative;
		}
	}

	:global(swiper-container) {
		width: 100%;
		height: 100%;
	}

	:global(swiper-slide) {
		width: 100%;
		height: 100%;
	}

	.preview-overlay__controller {
		display: flex;
		flex-direction: column;
		gap: 16px;
		z-index: 10;
	}

	.preview-overlay__controller-btn {
		width: 48px;
		height: 48px;
		border: none;
		background-color: rgb(0 0 0 / 50%);
		color: white;
		border-radius: 50%;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		transition:
			background-color 0.3s,
			opacity 0.3s;

		&:hover:not(.disabled) {
			background-color: rgb(0 0 0 / 70%);
		}

		&.disabled {
			opacity: 0.3;
			cursor: not-allowed;
		}

		svg {
			width: 24px;
			height: 24px;
			transform: rotate(90deg);
		}
	}

	.preview-overlay__close {
		width: 48px;
		height: 48px;
		border: none;
		background-color: rgb(0 0 0 / 50%);
		color: white;
		border-radius: 50%;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: background-color 0.3s;
		z-index: 1000;

		position: absolute;
		top: 0;
		right: 0;

		&:hover {
			background-color: rgb(0 0 0 / 70%);
		}

		svg {
			width: 14px;
			height: 14px;
		}
	}

	.preview-overlay__mini-expand {
		position: absolute;
		top: 12px;
		right: 68px;
		width: 40px;
		height: 40px;
		border: none;
		background-color: rgb(0 0 0 / 50%);
		color: white;
		border-radius: 50%;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: background-color 0.3s;
		z-index: 1000;

		&:hover {
			background-color: rgb(0 0 0 / 70%);
		}

		svg {
			width: 14px;
			height: 14px;
		}
	}

	.preview-overlay.mobile .preview-overlay__close {
		position: absolute;
		top: 8px !important;
		left: 12px;
		right: auto;
	}

	.preview-overlay.mini .preview-overlay__close,
	.preview-overlay.mini .preview-overlay__mini-expand {
		width: 24px !important;
		height: 24px !important;
		top: 8px !important;
		background-color: rgb(0 0 0 / 60%) !important;
	}

	.preview-overlay.mini .preview-overlay__close {
		position: absolute;
		top: 8px !important;
		right: 8px !important;
		left: auto !important;
	}

	.preview-overlay.mini .preview-overlay__mini-expand {
		right: 36px !important;
		left: auto !important;
	}

	.preview-overlay.mobile.mini .preview-overlay__close {
		top: 8px !important;
		right: 8px !important;
		left: auto !important;
	}

	.preview-overlay.mobile.mini .preview-overlay__mini-expand {
		right: 40px !important;
		left: auto !important;
	}

	.preview-overlay.mini.vertical .preview-overlay__mini-expand {
		top: 8px !important;
	}

	/* 小窗模式下，仅保留时间控件 */
	.preview-overlay.mini {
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

	/* 移动端样式 */
	.p-mobile-video-layout {
		width: 100%;
		height: 100%;
		overflow: hidden;
		position: absolute;
		top: 0;
		left: 0;

		.preview-overlay__player {
			width: 100% !important;
			height: 100% !important;
			max-width: 100vw !important;
			max-height: 100vh !important;
			display: flex;
			align-items: center;
			justify-content: center;
		}

		.preview-overlay__close {
			left: 12px;
			right: auto;
		}

		.preview-overlay__player-container {
			max-width: 100vw !important;
			max-height: 100vh !important;
			width: 100% !important;
			height: 100% !important;
			aspect-ratio: unset !important;
		}

		:global(.kplayer--mobile[data-layout='horizontal']) {
			$margin-top: -20%;
			background-color: black;

			:global(.kplayer-video-wrap),
			:global(.kplayer-state-wrap),
			:global(.kwplayer-video-fullscreen) {
				margin-top: $margin-top;
			}

			:global(.kplayer-poster) {
				margin-top: $margin-top;
				bottom: initial;
				height: 100%;
			}
		}

		:global(.kplayer--mobile[data-layout='vertical']) {
			:global(.kplayer-video-wrap video) {
				object-fit: cover;
			}

			:global(.kplayer-poster) {
				background-size: cover;
			}
		}
	}

	/* 隐藏播放器控制栏（预览模式下） */
	:global(.kplayer--pc[data-ctrl-hidden='true']) {
		:global(.kwplayer-control__top) {
			display: none !important;
		}
	}

	.c-mobile-video-swiper__start,
	.c-mobile-video-swiper__end {
		width: 100%;
		position: relative;
		height: 0;
		color: #fff;
	}

	.c-mobile-video-swiper__start-content {
		position: absolute;
		bottom: 0;
		width: 100%;
		height: 30px;
		line-height: 30px;
		text-align: center;
	}

	.c-mobile-video-swiper__end-content {
		position: absolute;
		top: 0;
		width: 100%;
		height: 30px;
		line-height: 30px;
		text-align: center;
	}

	// 移动端滑动提示覆盖层
	.preview-overlay__swiper-tips {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 1000;
		// 浅提示：不拦截任何交互，让用户继续操作视频列表
		pointer-events: none;

		.preview-overlay__swiper-tips-content {
			display: flex;
			flex-direction: column;
			align-items: center;
			justify-content: center;
			gap: 10px;
		}

		img {
			width: 120px;
			max-width: 40vw;
			height: auto;
			object-fit: contain;
			opacity: 0.9;
		}

		.preview-overlay__swiper-tips-text {
			color: rgba(255, 255, 255, 0.85);
			font-size: 14px;
			line-height: 18px;
			text-align: center;
			text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6);
		}
	}
</style>
