import type {
	VideoListExtendOptions,
	IVideoWidget,
	WidgetStyleType,
	VideoItem,
	VideoWidgetSwiperStyle,
	VideoListEventCallback,
	VideoListEventType
} from './types'
import { WidgetStyleType as StyleType } from './types'
import { SwiperWidget } from './widgets/swiper/swiper-widget'
import { FloatWidget } from './widgets/float/float-widget'
import { getExtendedDetail, getVideoList } from './core/utils/api'
import { getElement } from './common/utils/utils'
import { logger } from './common/utils/logger'
import { VideoListExtendError } from './common/utils/errors'
import { DEFAULT_CONFIG } from './common/utils/constants'
import { widgetRegistry } from './core/widget-registry'
import { WINDOW_SYMBOLS } from './common/utils/window-symbol'
import InfoCircleOutlined from './common/images/info-circle-outlined.svg'
import InfoCircleOutlinedDanger from './common/images/info-circle-outlined-danger.svg'

// 注册 Widget 类型
widgetRegistry.register(StyleType.SWIPER, SwiperWidget)
widgetRegistry.register(StyleType.FLOAT, FloatWidget)

/**
 * 占位视频列表（用于 useVideoExample 模式）
 */
export const PLACEHOLDER_VIDEOS: VideoItem[] = Array.from({ length: 6 }, (_, idx) => ({
	videoId: `example-${idx}`,
	title: `Example Video ${idx + 1}`,
	thumbnailUrl: '',
	duration: 0
}))

/**
 * 视频列表扩展工厂类
 * 根据不同的样式类型创建对应的视频组件
 */
export class VideoListExtend {
	private widget: IVideoWidget | null = null
	private container: HTMLElement
	private options: VideoListExtendOptions
	private isInitialized: boolean = false
	private removalObserver: MutationObserver | null = null
	private classifyId?: number
	private nextOffset: number = 0
	private totalVideos: number = 0
	private pageSize: number = 0
	private hasMoreVideos: boolean = false
	private isLoadingMore: boolean = false
	private originalVideoList: VideoItem[] = [] // 保存原始视频列表（用于 useVideoExample 切换）
	private readonly handleWidgetVideoChange: VideoListEventCallback = (event) => {
		if (typeof event.currentIndex === 'number') {
			const baseConfig = this.options.baseConfig || {}
			baseConfig.initialVideoIndex = event.currentIndex
			this.options.baseConfig = baseConfig
			void this.maybeLoadMoreVideos(event.currentIndex)
		}
	}

	/**
	 * 构造函数
	 * @param container 容器元素或选择器
	 * @param options 配置选项
	 */
	constructor(container: HTMLElement | string, options: VideoListExtendOptions) {
		if (!container) {
			throw new VideoListExtendError('Container is required', 'INVALID_CONTAINER')
		}
		if (!options) {
			throw new VideoListExtendError('Options are required', 'INVALID_OPTIONS')
		}
		this.container = getElement(container)
		this.options = {
			...options,
			baseConfig: options.baseConfig || {}
		}
		this.applyContainerAttributes(this.container)
		this.validateOptions(this.options)
		this.init()
	}

	/**
	 * 根据 data-width / data-height 设置容器尺寸
	 */
	private applyContainerAttributes(container: HTMLElement): void {
		const { width: dataWidth, height: dataHeight } = container.dataset
		const baseConfig = this.options.baseConfig || {}
		const width = baseConfig.width || dataWidth
		const height = baseConfig.height || dataHeight
		if (height && !container.style.height) {
			container.style.height = height
		}
		if (width && !container.style.width) {
			container.style.width = width
		}
	}

	/**
	 * 验证配置选项
	 * @private
	 */
	private validateOptions(options: VideoListExtendOptions): void {
		// 如果没有 extendedId，必须提供 videoList、styleType 和 styleConfig
		if (!options.extendedId) {
			// 判断是否存在且是否是数组
			if (!options.videoList || !Array.isArray(options.videoList)) {
				throw new VideoListExtendError(
					'videoList is required and must be an array when extendedId is not provided',
					'INVALID_OPTIONS',
					{ options }
				)
			}
			if (!options.styleType) {
				throw new VideoListExtendError(
					'styleType is required when extendedId is not provided',
					'INVALID_OPTIONS',
					{ options }
				)
			}
			if (!options.styleConfig) {
				throw new VideoListExtendError(
					'styleConfig is required when extendedId is not provided',
					'INVALID_OPTIONS',
					{ options }
				)
			}
		}
	}

	/**
	 * 初始化
	 * @private
	 */
	private async init(): Promise<void> {
		try {
			logger.log('开始初始化:', this.options)

			// 如果外部设置了预加载数量但未指定分页大小，则复用该值
			const baseConfig = this.options.baseConfig || {}
			if (baseConfig.preloadCount && !baseConfig.videoListSize) {
				baseConfig.videoListSize = baseConfig.preloadCount
				this.options.baseConfig = baseConfig
			}

			// 如果提供了 extendedId，从 API 获取配置和视频列表
			if (this.options.extendedId) {
				logger.log('使用 extendedId 加载配置:', this.options.extendedId)
				await this.loadFromExtendedId()
				logger.log('配置加载完成')
			} else {
				// 否则使用直接传入的配置
				logger.log('使用直接传入的配置')
				this.validateDirectOptions()
			}

			// 创建并渲染组件
			logger.log('创建组件:', this.options.styleType)
			this.widget = this.createWidget()
			this.widget.render()
			this.bindWidgetEvents()
			// 在 styleType 已确定后再挂容器移除监听（浮窗场景）
			this.setupContainerRemovalObserver()
			this.isInitialized = true
			logger.log('初始化完成')
		} catch (error) {
			logger.error('初始化失败:', error)
			this.handleError(error, 'init')
			this.renderInitError(error)
		}
	}

	/**
	 * 渲染初始化失败提示
	 */
	private renderInitError(error: unknown): void {
		const statusCode = this.getStatusCodeFromError(error)
		const alertType = statusCode === 4006 ? 'info' : 'danger'
		const iconSrc = alertType === 'info' ? InfoCircleOutlined : InfoCircleOutlinedDanger
		const errorMessage = error instanceof Error ? error.message : String(error)

		const alert = document.createElement('div')
		alert.className = `vle-alert vle-alert--${alertType}`

		const icon = document.createElement('img')
		icon.className = 'vle-alert__icon'
		icon.src = iconSrc
		icon.alt = alertType === 'info' ? 'info' : 'danger'

		const title = document.createElement('span')
		title.className = 'vle-alert__title'
		title.textContent = `${errorMessage}`

		alert.append(icon, title)
		this.container.replaceChildren(alert)
	}

	/**
	 * 从错误对象中提取 statusCode（支持嵌套错误）
	 */
	private getStatusCodeFromError(error: unknown): number | undefined {
		const stack: unknown[] = [error]
		const visited = new Set<unknown>()

		while (stack.length > 0) {
			const current = stack.pop()
			if (!current || typeof current !== 'object' || visited.has(current)) {
				continue
			}
			visited.add(current)

			const currentObj = current as Record<string, any>
			if (typeof currentObj.statusCode === 'number') {
				return currentObj.statusCode
			}

			const context = currentObj.context as Record<string, any> | undefined
			if (context) {
				if (typeof context.statusCode === 'number') {
					return context.statusCode
				}
				if (typeof context.response?.statusCode === 'number') {
					return context.response.statusCode
				}
				if (context.error) {
					stack.push(context.error)
				}
			}

			if (currentObj.cause) {
				stack.push(currentObj.cause)
			}
		}

		return undefined
	}

	/**
	 * 根据 useVideoExample 获取有效的视频列表
	 * @private
	 */
	private getEffectiveVideoList(originalList: VideoItem[]): VideoItem[] {
		const useVideoExample = this.options.baseConfig?.useVideoExample ?? false
		return useVideoExample ? PLACEHOLDER_VIDEOS : originalList
	}

	/**
	 * 从 extendedId 加载配置和视频列表
	 * @private
	 */
	private async loadFromExtendedId(): Promise<void> {
		if (!this.options.extendedId) {
			throw new Error('extendedId 不能为空')
		}

		const extendedId = this.options.extendedId
		const apiDomain = this.options.baseConfig?.apiDomain
		const videoListSize = this.options.baseConfig?.videoListSize || 10
		const videoListOffset = this.options.baseConfig?.videoListOffset || 0

		// 并行请求：由于 classifyId 和 extendedId 一致，可以同时发起两个请求
		// 这样可以减少等待时间，提升首次渲染性能
		const [detail, videoListResponse] = await Promise.all([
			getExtendedDetail(extendedId, apiDomain),
			getVideoList(extendedId, videoListSize, videoListOffset, apiDomain)
		])

		// 写入 schema（如果后端返回）
		this.setSchemaJSONLD(detail.schema)

		// 转换视频列表格式
		const originalVideoList: VideoItem[] = videoListResponse.classifyList.map((item) => ({
			videoId: item.videoId,
			order: item.order ?? item.classifyVideo_order,
			thumbnailUrl: item.thumbnailUrl,
			duration: item.duration
		}))

		// 保存原始列表
		this.originalVideoList = originalVideoList

		// 根据 useVideoExample 决定使用哪个列表
		const videoList = this.getEffectiveVideoList(originalVideoList)

		const styleConfig = detail.style as any
		const playerOptions = this.buildPlayerOptions(styleConfig)

		// 更新 options
		this.options = {
			...this.options,
			videoList,
			styleType: detail.type as WidgetStyleType,
			styleConfig: styleConfig,
			playerOptions
		}

		// 缓存分页信息，便于后续加载更多
		this.classifyId = detail.classify.classifyId
		const initialOffset = this.options.baseConfig?.videoListOffset || 0
		this.nextOffset = initialOffset + originalVideoList.length
		this.totalVideos = videoListResponse.classifyTotal || originalVideoList.length
		this.pageSize =
			this.options.baseConfig?.videoListSize || originalVideoList.length || DEFAULT_CONFIG.pageSize
		if (this.pageSize <= 0) {
			this.pageSize = DEFAULT_CONFIG.pageSize
		}
		this.hasMoreVideos = this.nextOffset < this.totalVideos
	}

	/**
	 * 将后端返回的 schema（JSON-LD）注入到页面 <head>
	 */
	private setSchemaJSONLD(schema?: Record<string, any>): void {
		if (typeof window === 'undefined' || !schema) {
			return
		}
		const script = document.createElement('script')
		script.type = 'application/ld+json'
		script.innerText = JSON.stringify(schema)
		document.head.appendChild(script)
	}

	/**
	 * 验证直接传入的配置
	 * @private
	 */
	private validateDirectOptions(): void {
		// 保存原始列表
		const originalVideoList = this.options.videoList || []
		this.originalVideoList = originalVideoList

		// 根据 useVideoExample 决定使用哪个列表
		const videoList = this.getEffectiveVideoList(originalVideoList)

		// 这些验证已经在 validateOptions 中完成，这里只需要构建 playerOptions
		this.options = {
			...this.options,
			videoList,
			playerOptions: this.buildPlayerOptions(this.options.styleConfig)
		}

		// 直接传入配置时不需要分页
		this.classifyId = undefined
		this.hasMoreVideos = false
		this.nextOffset = 0
		this.totalVideos = originalVideoList.length
		this.pageSize = 0
	}

	/**
	 * 根据样式类型创建对应的组件实例
	 * @private
	 */
	private createWidget(): IVideoWidget {
		const styleType = this.options.styleType!
		return widgetRegistry.create(styleType, this.container, this.options)
	}

	/**
	 * 统一错误处理
	 * @private
	 */
	private handleError(error: unknown, context: string): void {
		const errorObj = error instanceof Error ? error : new Error(String(error))

		logger.error(`[${context}]`, errorObj)

		// 触发错误事件
		if (this.widget) {
			this.widget.emit('error' as const, {
				error: errorObj,
				context
			})
		}
	}

	/**
	 * 绑定 widget 事件，便于在外层做数据管理
	 */
	private bindWidgetEvents(): void {
		if (!this.widget) {
			return
		}
		this.widget.on('videoChange', this.handleWidgetVideoChange)
		// 监听预览弹层的加载更多事件
		this.widget.on('loadMore', () => {
			void this.loadMoreVideos()
		})
	}

	/**
	 * 根据样式配置补充播放器参数
	 */
	private buildPlayerOptions(styleConfig?: any) {
		const playerOptions = {
			...this.options.playerOptions
		}

		if (this.options.baseConfig?.apiDomain) {
			playerOptions.apiDomain = this.options.baseConfig.apiDomain
		}

		if (styleConfig && typeof styleConfig.showPlayButton === 'boolean') {
			playerOptions.showPlayIcon = styleConfig.showPlayButton
		} else if (playerOptions.showPlayIcon === undefined) {
			playerOptions.showPlayIcon = true
		}

		return playerOptions
	}

	/**
	 * 当组件内部触发视频切换时，检测是否需要加载更多数据
	 */
	private async maybeLoadMoreVideos(currentIndex: number): Promise<void> {
		if (!this.options.extendedId || !this.hasMoreVideos || this.isLoadingMore) {
			return
		}

		const listLength = this.options.videoList?.length || 0
		if (listLength === 0) {
			return
		}

		const remaining = listLength - currentIndex - 1
		if (remaining <= this.getLoadMoreThreshold()) {
			await this.loadMoreVideos()
		}
	}

	/**
	 * 加载更多视频数据
	 */
	private async loadMoreVideos(): Promise<void> {
		if (!this.classifyId || this.isLoadingMore || !this.hasMoreVideos) {
			return
		}

		this.isLoadingMore = true
		try {
			const response = await getVideoList(
				this.classifyId,
				this.pageSize,
				this.nextOffset,
				this.options.baseConfig?.apiDomain
			)

			const classifyList = response.classifyList || []
			const newVideos: VideoItem[] = classifyList.map((item) => ({
				videoId: item.videoId,
				order: item.order ?? item.classifyVideo_order,
				thumbnailUrl: item.thumbnailUrl,
				duration: item.duration
			}))

			if (newVideos.length > 0) {
				// 更新原始列表
				this.originalVideoList = [...this.originalVideoList, ...newVideos]
				// 根据 useVideoExample 决定使用哪个列表
				const updatedList = this.getEffectiveVideoList(this.originalVideoList)
				this.options = {
					...this.options,
					videoList: updatedList
				}
				this.widget?.update({ videoList: updatedList })

				this.nextOffset += newVideos.length
				this.totalVideos = response.classifyTotal || this.totalVideos
				this.hasMoreVideos = this.nextOffset < this.totalVideos
			} else {
				this.hasMoreVideos = false
			}
		} catch (error) {
			logger.error('加载更多视频失败:', error)
			this.handleError(error, 'loadMoreVideos')
		} finally {
			this.isLoadingMore = false
		}
	}

	/**
	 * 根据样式配置推算触发加载更多的阈值
	 */
	private getLoadMoreThreshold(): number {
		if (
			typeof this.options.baseConfig?.preloadCount === 'number' &&
			this.options.baseConfig.preloadCount > 0
		) {
			return this.options.baseConfig.preloadCount
		}

		if (this.options.styleType === StyleType.SWIPER) {
			const style = this.options.styleConfig as VideoWidgetSwiperStyle | undefined
			const columns = style?.pcColumn || 4
			return columns * 2
		}

		return 3
	}

	/**
	 * 更新配置
	 * @param options 新的配置选项
	 */
	async update(options: Partial<VideoListExtendOptions>): Promise<void> {
		// 检查 useVideoExample 是否改变
		const previousUseVideoExample = this.options.baseConfig?.useVideoExample ?? false
		const newUseVideoExample = options.baseConfig?.useVideoExample ?? previousUseVideoExample
		const useVideoExampleChanged = previousUseVideoExample !== newUseVideoExample

		// 如果传入了新的 videoList，先更新 originalVideoList（如果不是占位列表且不是空数组）
		if (options.videoList && options.videoList.length > 0) {
			const isPlaceholder = options.videoList[0]?.videoId?.startsWith('example-')
			if (!isPlaceholder) {
				// 保存真实列表
				this.originalVideoList = [...options.videoList]
			}
		}

		// 如果 useVideoExample 从 false 变为 true，需要保存当前的 videoList 作为 originalVideoList
		if (useVideoExampleChanged && !previousUseVideoExample && newUseVideoExample) {
			// 从真实列表切换到占位列表，保存当前的真实列表
			if (this.options.videoList && this.options.videoList.length > 0) {
				// 检查当前列表是否是占位列表（通过检查第一个元素的 videoId）
				const isPlaceholder = this.options.videoList[0]?.videoId?.startsWith('example-')
				if (!isPlaceholder) {
					this.originalVideoList = [...this.options.videoList]
				}
			}
		}

		// 更新 baseConfig
		if (options.baseConfig) {
			this.options.baseConfig = {
				...(this.options.baseConfig || {}),
				...options.baseConfig
			}
		}

		// 更新 options（先不更新 videoList，后面根据情况决定）
		const { videoList: incomingVideoList, ...restOptions } = options
		this.options = {
			...this.options,
			...restOptions,
			baseConfig: this.options.baseConfig
		}

		// 处理 videoList 的更新
		if (useVideoExampleChanged) {
			// 如果 useVideoExample 改变，需要重新计算 videoList
			const newVideoList = this.getEffectiveVideoList(this.originalVideoList)
			this.options = {
				...this.options,
				videoList: newVideoList
			}
		} else if (incomingVideoList !== undefined) {
			// 如果传入了 videoList，需要根据 useVideoExample 决定使用哪个列表
			if (newUseVideoExample) {
				// 如果 useVideoExample 为 true，忽略传入的 videoList，使用占位列表
				this.options = {
					...this.options,
					videoList: PLACEHOLDER_VIDEOS
				}
			} else {
				// 如果 useVideoExample 为 false，使用传入的真实列表
				if (incomingVideoList.length > 0) {
					const isPlaceholder = incomingVideoList[0]?.videoId?.startsWith('example-')
					if (!isPlaceholder) {
						// 保存真实列表并更新
						this.originalVideoList = [...incomingVideoList]
						this.options = {
							...this.options,
							videoList: incomingVideoList
						}
					} else {
						// 如果传入的是占位列表，但 useVideoExample 为 false，使用 originalVideoList
						this.options = {
							...this.options,
							videoList: this.originalVideoList
						}
					}
				} else {
					// 如果传入的是空数组，且 useVideoExample 为 false，使用 originalVideoList
					this.options = {
						...this.options,
						videoList: this.originalVideoList
					}
				}
			}
		} else {
			// 如果没有传入 videoList，根据当前的 useVideoExample 重新计算
			const newVideoList = this.getEffectiveVideoList(this.originalVideoList)
			this.options = {
				...this.options,
				videoList: newVideoList
			}
		}

		// 如果 extendedId 改变，重新加载
		if (options.extendedId !== undefined && options.extendedId !== this.options.extendedId) {
			await this.loadFromExtendedId()
		}

		// 如果样式类型改变，需要重新创建组件
		if (options.styleType && options.styleType !== this.options.styleType) {
			if (this.widget) {
				this.widget.destroy()
			}
			this.widget = this.createWidget()
			this.widget.render()
			this.bindWidgetEvents()
		} else {
			// 否则更新现有组件
			this.widget?.update(this.options)
		}
	}

	/**
	 * 播放指定索引的视频
	 * @param index 视频索引
	 */
	playVideo(index: number): void {
		if (!this.isInitialized) {
			logger.warn('VideoListExtend 尚未初始化完成')
			return
		}
		this.widget?.playVideo(index)
	}

	/**
	 * 暂停视频
	 */
	pauseVideo(): void {
		if (!this.isInitialized) {
			return
		}
		this.widget?.pauseVideo()
	}

	/**
	 * 监听事件
	 * @param event 事件类型
	 * @param callback 回调函数
	 */
	on(event: VideoListEventType, callback: VideoListEventCallback): void {
		this.widget?.on(event, callback)
	}

	/**
	 * 移除事件监听
	 * @param event 事件类型
	 * @param callback 回调函数（可选）
	 */
	off(event: VideoListEventType, callback?: VideoListEventCallback): void {
		this.widget?.off(event, callback)
	}

	/**
	 * 监听容器被移出 DOM，自动销毁组件，避免浮窗残留在 body
	 * 原因：在 wordpress 插件中，当用户删除块时，块的容器会从 DOM 中移除，但浮窗不会自动销毁，导致浮窗残留在 body 中
	 */
	private setupContainerRemovalObserver(): void {
		if (
			typeof MutationObserver === 'undefined' ||
			this.removalObserver ||
			this.options.styleType !== StyleType.FLOAT
		) {
			return
		}

		const container = this.container

		const observer = new MutationObserver((mutations) => {
			for (const mutation of mutations) {
				// 1. 监听容器被从 DOM 中移除（通过父节点的 childList 变化）
				if (mutation.type === 'childList') {
					for (const node of Array.from(mutation.removedNodes)) {
						if (node === container || (node instanceof HTMLElement && node.contains(container))) {
							this.destroy()
							observer.disconnect()
							this.removalObserver = null
							return
						}
					}
				}

				// 2. 监听容器本身的 data-kingsway-video-list-extend 变化
				if (
					mutation.type === 'attributes' &&
					mutation.target === container &&
					mutation.attributeName === 'data-kingsway-video-list-extend'
				) {
					this.destroy()
					observer.disconnect()
					this.removalObserver = null
					return
				}
			}
		})

		// 使用 body 作为观察根节点：
		// - childList + subtree: 能捕获 container 被任何父节点移除的情况
		// - attributes + subtree: 能捕获 container 上 data-kingsway-video-list-extend 变更
		const root = container.ownerDocument?.body || document.body
		observer.observe(root, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ['data-kingsway-video-list-extend']
		})
		this.removalObserver = observer
	}

	/**
	 * 销毁组件
	 */
	destroy(): void {
		console.log('destroy')

		if (this.removalObserver) {
			this.removalObserver.disconnect()
			this.removalObserver = null
		}

		this.widget?.destroy()
		this.widget = null
		this.isInitialized = false

		// 如果是 float 类型，被移除后允许再次创建实例
		if (typeof window !== 'undefined' && this.options.styleType === StyleType.FLOAT) {
			window[WINDOW_SYMBOLS.hasFloatInstance] = false
		}
	}

	/**
	 * 创建视频列表组件的静态工厂方法
	 * @param container 容器元素或选择器
	 * @param options 配置选项
	 */
	static create(container: HTMLElement | string, options: VideoListExtendOptions): VideoListExtend {
		return new VideoListExtend(container, options)
	}
}

// 导出WidgetStyleType枚举供外部使用
export { WidgetStyleType } from './types'
export type {
	VideoListExtendOptions,
	VideoItem,
	VideoWidgetSwiperStyle,
	VideoWidgetFloatStyle
} from './types'
