import { playerPool } from '../player-pool'
import { playerState } from '../player-state'
import type { PreviewOptions, PreviewState, PreviewService } from './types'
import { createLogger } from '@/common/utils/logger'
import { WINDOW_SYMBOLS } from '@/common/utils/window-symbol'

const logger = createLogger('PreviewService')

/**
 * 获取全局共享的预览服务状态
 * 放在 window.top 上，确保跨 JS 实例共享
 */
function getGlobalPreviewState(): {
	listeners: Set<(state: PreviewState) => void>
	currentOwnerId: string | null
} {
	const symbol = WINDOW_SYMBOLS.previewServiceState

	// NOTE: 在 Shopify admin / iframe 场景里，window.top 可能跨域，访问属性会直接抛异常
	// 处理策略：如果无法访问 top，就退化为使用当前 window（不跨实例共享，但不影响初始化）
	let targetWindow: Window = window
	try {
		targetWindow = typeof window !== 'undefined' && window.top ? window.top : window
		// 触发一次属性访问，确保不报跨域异常
		void targetWindow[symbol]
	} catch (e) {
		targetWindow = window
	}

	if (!targetWindow[symbol]) {
		targetWindow[symbol] = {
			listeners: new Set<(state: PreviewState) => void>(),
			currentOwnerId: null
		}
	}

	return targetWindow[symbol] as any
}

/**
 * 预览服务
 * 独立的预览层服务，可以复用 PlayerPool 中的播放器
 * 支持画中画模式
 */
class PreviewServiceImpl implements PreviewService {
	private _isVisible = false
	private _currentVideoId: string | null = null
	private _currentIndex: number = -1
	private _isMini = false
	private _ownerId: string | null = null
	private previewContainer: HTMLElement | null = null
	private currentOptions: PreviewOptions | null = null
	
	// 使用全局共享的 listeners，确保跨 JS 实例共享
	private get listeners(): Set<(state: PreviewState) => void> {
		return getGlobalPreviewState().listeners
	}

	get isVisible(): boolean {
		return this._isVisible
	}

	get currentVideoId(): string | null {
		return this._currentVideoId
	}

	get currentIndex(): number {
		return this._currentIndex
	}

	get isMini(): boolean {
		return this._isMini
	}

	get ownerId(): string | null {
		return this._ownerId
	}

	async open(
		videoId: string,
		index: number,
		options: PreviewOptions,
		ownerId?: string
	): Promise<void> {
		const newOwnerId = ownerId ?? null
		
		// 只有同一个 owner 且同一个视频才视为"已经打开"
		if (
			this._isVisible &&
			this._currentVideoId === videoId &&
			this._ownerId === newOwnerId
		) {
			return
		}

		// 检查全局共享状态，如果有其他 owner 的预览在显示，先关闭它
		const globalState = getGlobalPreviewState()
		if (globalState.currentOwnerId && globalState.currentOwnerId !== newOwnerId) {
			logger.debug(
				`Closing previous preview from owner ${globalState.currentOwnerId} before opening new preview`
			)
			// 通知所有 listeners 关闭之前的预览
			// 这会触发所有实例（包括旧实例）的关闭逻辑
			this.notifyClose(globalState.currentOwnerId)
		}

		logger.debug(`Opening preview: ${videoId} at index ${index}`)

		// 先设置状态，让 PreviewOverlay 显示
		// 容器会在 PreviewOverlay 渲染后通过 setContainer 设置
		this.currentOptions = options
		this._currentVideoId = videoId
		this._currentIndex = index
		this._isVisible = true
		this._isMini = false
		this._ownerId = newOwnerId
		
		// 更新全局共享状态
		globalState.currentOwnerId = newOwnerId
		
		this.notify()

		// 播放器初始化由 PreviewOverlay 负责
		// PreviewOverlay 会为每个视频创建容器并初始化播放器
	}

	close(ownerId?: string): void {
		if (!this._isVisible) {
			return
		}
		// 如果指定了 ownerId，但当前 owner 不匹配，则忽略
		if (ownerId && this._ownerId && ownerId !== this._ownerId) {
			return
		}

		logger.debug('Closing preview')

		// 直接通过 playerPool 获取预览层的播放器并暂停
		if (this._currentVideoId && this._ownerId) {
			const player = playerPool.getPlayer(this._currentVideoId, this._ownerId)
			if (player) {
				try {
					player.pause()
				} catch (e) {
					logger.warn(`Error pausing preview player for ${this._currentVideoId}:`, e)
				}
			}
		}

		this._isVisible = false
		this._isMini = false
		this._currentVideoId = null
		this._currentIndex = -1
		this.currentOptions = null
		
		// 更新全局共享状态
		const globalState = getGlobalPreviewState()
		if (globalState.currentOwnerId === this._ownerId) {
			globalState.currentOwnerId = null
		}
		
		this._ownerId = null
		this.notify()
	}

	enterPictureInPicture(ownerId?: string): void {
		if (!this._isVisible) {
			return
		}
		if (ownerId && this._ownerId && ownerId !== this._ownerId) {
			return
		}
		logger.debug('Entering picture-in-picture mode')
		this._isMini = true
		this.notify()
	}

	exitPictureInPicture(ownerId?: string): void {
		if (!this._isVisible) {
			return
		}
		if (ownerId && this._ownerId && ownerId !== this._ownerId) {
			return
		}
		logger.debug('Exiting picture-in-picture mode')
		this._isMini = false
		this.notify()
	}

	switchVideo(videoId: string, index: number): void {
		if (!this._isVisible || !this.currentOptions) {
			return
		}

		logger.debug(`Switching video: ${videoId} at index ${index}`)

		this._currentVideoId = videoId
		this._currentIndex = index

		// 获取或创建播放器
		const aspectRatio = this.getAspectRatio(this.currentOptions.styleConfig)
		playerPool
			.getOrCreatePlayer({
				videoId,
				ownerId: this._ownerId ?? undefined,
				container: this.previewContainer!,
				playerOptions: this.currentOptions.playerOptions,
				useEmptyPlayer: this.currentOptions.baseConfig?.useVideoExample,
				aspectRatio,
				autoplay: this.currentOptions.baseConfig?.autoplay ?? true,
				width: '100%',
				height: '100%'
			})
			.then(() => {
				playerState.setCurrentVideo(videoId, index, this._ownerId ?? undefined)
				if (this.currentOptions?.baseConfig?.autoplay !== false) {
					return playerState.play()
				}
			})
			.catch((e) => {
				logger.error('Error switching video:', e)
			})

		this.notify()
	}

	/**
	 * 仅更新当前视频状态，不操作播放器
	 * 用于 preview-overlay 内部切换视频时同步状态
	 */
	updateCurrentVideo(videoId: string, index: number): void {
		if (!this._isVisible) {
			return
		}

		this._currentVideoId = videoId
		this._currentIndex = index
		this.notify()
	}

	subscribe(callback: (state: PreviewState) => void): () => void {
		this.listeners.add(callback)
		callback(this.getState())
		return () => {
			this.listeners.delete(callback)
		}
	}

	setContainer(container: HTMLElement): void {
		this.previewContainer = container
		// 容器设置后，PreviewOverlay 会自动初始化播放器
		// 这里不需要手动初始化，因为 PreviewOverlay 会为每个 swiper-slide 创建容器
	}

	private notify(): void {
		const state = this.getState()
		this.listeners.forEach((callback) => {
			try {
				callback(state)
			} catch (e) {
				logger.error('Error in preview service listener:', e)
			}
		})
	}

	/**
	 * 通知所有 listeners 关闭指定 owner 的预览
	 * 用于跨实例关闭预览
	 */
	private notifyClose(ownerIdToClose: string | null): void {
		const closeState: PreviewState = {
			isVisible: false,
			currentVideoId: null,
			currentIndex: -1,
			isMini: false,
			ownerId: ownerIdToClose
		}
		this.listeners.forEach((callback) => {
			try {
				callback(closeState)
			} catch (e) {
				logger.error('Error in preview service listener (close):', e)
			}
		})
	}

	private getState(): PreviewState {
		return {
			isVisible: this._isVisible,
			currentVideoId: this._currentVideoId,
			currentIndex: this._currentIndex,
			isMini: this._isMini,
			ownerId: this._ownerId
		}
	}

	private async initializePlayer(): Promise<void> {
		if (!this.previewContainer || !this._currentVideoId || !this.currentOptions) {
			return
		}

		const videoId = this._currentVideoId
		const index = this._currentIndex
		const options = this.currentOptions

		// 获取或创建播放器（如果播放器已存在，会自动迁移到新容器）
		const aspectRatio = this.getAspectRatio(options.styleConfig)
		await playerPool.getOrCreatePlayer({
			videoId,
			ownerId: this._ownerId ?? undefined,
			container: this.previewContainer,
			playerOptions: options.playerOptions,
			useEmptyPlayer: options.baseConfig?.useVideoExample,
			aspectRatio,
			autoplay: false, // 先不自动播放，等迁移完成
			width: '100%',
			height: '100%'
		})

		// 更新 PlayerState（这会暂停之前的播放器，但播放器已经迁移到预览层了）
		playerState.setCurrentVideo(videoId, index, this._ownerId ?? undefined)
		// 延迟播放，确保播放器迁移完成并保留播放进度
		if (options.baseConfig?.autoplay !== false) {
			setTimeout(async () => {
				await playerState.play()
			}, 150)
		}
	}

	private getAspectRatio(styleConfig?: PreviewOptions['styleConfig']): '16:9' | '9:16' {
		if (!styleConfig) {
			return '16:9'
		}
		// 检查是否是 swiper 样式
		if ('ratio' in styleConfig && styleConfig.ratio === '9:16') {
			return '9:16'
		}
		// 检查是否是 float 样式
		if ('playerWindowType' in styleConfig && styleConfig.playerWindowType === 'vertical') {
			return '9:16'
		}
		return '16:9'
	}
}

// 全局单例
export const previewService = new PreviewServiceImpl()
