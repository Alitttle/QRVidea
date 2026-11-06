import type {
	VideoListExtendOptions,
	IVideoWidget,
	VideoItem,
	VideoListEventType,
	VideoListEventCallback,
	ResolvedLimitInContainerOptions
} from '@/types'
import { EventEmitter } from './utils/event-emitter'
import { getElement } from '@/common/utils/utils'
import { version } from '../../package.json'
import { resolveLimitInContainer } from '@/types'

/**
 * 基础 Widget 抽象类
 * 所有具体的 Widget 都应该继承此类
 */
export abstract class BaseWidget implements IVideoWidget {
	protected container: HTMLElement
	protected options: VideoListExtendOptions
	protected videoList: VideoItem[] = []
	protected currentIndex: number = 0
	protected eventEmitter: EventEmitter = new EventEmitter()

	constructor(container: string | HTMLElement, options: VideoListExtendOptions) {
		console.log(
			'%c video-list-extend 版本 ',
			'background:#bf53e7 ; padding: 1px; border-radius: 3px;  color: #fff',
			version
		)
		this.container = getElement(container)
		this.options = options
		this.videoList = options.videoList || []
		this.currentIndex = options.baseConfig?.initialVideoIndex || 0
	}

	/**
	 * 获取 forceMobile 选项
	 */
	protected get forceMobile(): boolean {
		return this.options.baseConfig?.forceMobile || false
	}

	/**
	 * 获取 limitInContainer 选项
	 */
	protected get limitInContainer(): ResolvedLimitInContainerOptions {
		return resolveLimitInContainer(this.options.baseConfig?.limitInContainer)
	}

	/**
	 * 渲染组件（子类必须实现）
	 */
	abstract render(): void

	/**
	 * 更新配置
	 */
	update(options: Partial<VideoListExtendOptions>): void {
		this.options = { ...this.options, ...options }

		if (options.videoList) {
			this.videoList = options.videoList
		}

		if (options.baseConfig?.initialVideoIndex !== undefined) {
			this.currentIndex = options.baseConfig.initialVideoIndex
		}

		// 子类可以重写此方法以实现更具体的更新逻辑
		this.onUpdate()
	}

	/**
	 * 更新时的钩子（子类可以重写）
	 */
	protected onUpdate(): void {
		// 默认实现为空，子类可以重写
	}

	/**
	 * 播放指定索引的视频
	 */
	abstract playVideo(index: number): void

	/**
	 * 暂停视频
	 */
	abstract pauseVideo(): void

	/**
	 * 获取当前视频
	 */
	protected getCurrentVideo(): VideoItem | null {
		if (
			this.videoList.length === 0 ||
			this.currentIndex < 0 ||
			this.currentIndex >= this.videoList.length
		) {
			return null
		}
		return this.videoList[this.currentIndex]
	}

	/**
	 * 触发事件
	 */
	emit(event: VideoListEventType, data?: any): void {
		this.eventEmitter.emit(event, {
			type: event,
			currentVideo: this.getCurrentVideo(),
			currentIndex: this.currentIndex,
			data
		})
	}

	/**
	 * 监听事件
	 */
	on(event: VideoListEventType, callback: VideoListEventCallback): void {
		this.eventEmitter.on(event, callback)
	}

	/**
	 * 移除事件监听
	 */
	off(event: VideoListEventType, callback?: VideoListEventCallback): void {
		this.eventEmitter.off(event, callback)
	}

	/**
	 * 销毁组件
	 */
	destroy(): void {
		this.eventEmitter.removeAllListeners()
		// 清空容器
		if (this.container) {
			this.container.innerHTML = ''
		}
	}
}
