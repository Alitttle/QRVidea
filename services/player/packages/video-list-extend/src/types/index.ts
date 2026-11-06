/** 列表包只依赖 VodPlayer 的运行时全局构造器，不跟进 vod 源码做类型检查。 */
export interface VodPlayerOptions {
	vid?: string
	apiDomain?: string
	forceMobile?: boolean
	preview?: boolean
	muted?: boolean
	autoplay?: boolean
	triggerIntercept?: (method: TriggerMethod) => boolean
	[key: string]: unknown
}

export interface VodPlayerInstance {
	destroy(): void
	play(): void
	pause(): void
	on?(event: string, handler: (...args: unknown[]) => void): void
	off?(event: string, handler?: (...args: unknown[]) => void): void
	resize?(): void
	seek?(time: number): void | Promise<void>
	playerOptions?: VodPlayerOptions
}

export type VodPlayerCtor = new (
	el: string | Element,
	options?: VodPlayerOptions,
	cb?: (player: VodPlayerInstance) => void
) => VodPlayerInstance

export type VodPlayerModule = { default: VodPlayerCtor }

/**
 * 视频项接口
 */
export interface VideoItem {
	videoId: string
	order?: number
	title?: string
	url?: string
	poster?: string
	description?: string
	thumbnailUrl?: string
	duration?: number
}

/**
 * 视频组件样式类型枚举
 */
export enum WidgetStyleType {
	SWIPER = 'swiper',
	FLOAT = 'float'
}

/**
 * 轮播视频列表样式配置
 */
export interface VideoWidgetSwiperStyle {
	// 比例
	ratio: '16:9' | '9:16'
	// 是否展示播放按钮
	showPlayButton: boolean
	// 切换按钮的颜色
	switchButtonColor: string
	// pc端轮播展示的列数
	pcColumn: number
	// 移动端展示的列数
	mobileColumn: number
	// 是哦福开启画中画
	enablePictureInPicture: boolean
}

/**
 * 悬浮视频列表样式配置
 */
export interface VideoWidgetFloatStyle {
	// PC 悬浮窗口大小
	floatWidth: string
	// 移动端悬浮窗口大小
	mobileFloatWidth: string
	// 类型
	playerWindowType: 'horizontal' | 'vertical' | 'circle'
}

/**
 * 组件样式配置联合类型
 */
export type WidgetStyle = VideoWidgetSwiperStyle | VideoWidgetFloatStyle

/**
 * API 响应：获取 extendedId 的详情
 */
export interface ExtendedDetailResponse {
	extendedId: number
	createTime: string
	type: 'swiper' | 'float'
	style: VideoWidgetSwiperStyle | VideoWidgetFloatStyle
	classify: {
		classifyId: number
		classifyType: string
		classifyName: string
		updateTime: string
		createTime: string
	},
	schema: Record<string, any>
}

/**
 * API 响应：获取视频列表
 */
export interface VideoListResponse {
	classifyList: {
		order?: number
		classifyVideo_order?: number
		videoId: string
		thumbnailUrl?: string
		duration?: number
	}[]
	classifyTotal: number
	classifyName: string | undefined
}

export interface FloatWidgetConfig {
	// 是否关闭悬浮视频窗口
	isClosed?: boolean
	// 悬浮窗口关闭状态变化回调（供宿主同步状态）
	onClosedChange?: (isClosed: boolean) => void
}

export interface LimitInContainerOptions {
	// 是否将预览弹层限制在容器内
	limitPopover?: boolean
	// 是否将悬浮小窗限制在容器内
	limitFloat?: boolean
}

export type LimitInContainerConfig = boolean | LimitInContainerOptions | undefined

export interface ResolvedLimitInContainerOptions {
	limitPopover: boolean
	limitFloat: boolean
}

export function resolveLimitInContainer(
	config?: LimitInContainerConfig
): ResolvedLimitInContainerOptions {
	if (typeof config === 'boolean') {
		return {
			limitPopover: config,
			limitFloat: config
		}
	}

	return {
		limitPopover: config?.limitPopover ?? false,
		limitFloat: config?.limitFloat ?? false
	}
}

/**
 * VideoListExtend配置选项
 */
export interface VideoListExtendOptions {
	// extendedId: 如果提供，将从 API 获取配置和视频列表
	extendedId?: number
	// 视频列表数据（如果提供了 extendedId，此字段将被忽略）
	videoList?: VideoItem[]
	// 播放器配置
	playerOptions?: Partial<VodPlayerOptions>
	// 样式类型（如果提供了 extendedId，此字段将被忽略）
	styleType?: WidgetStyleType
	// 样式配置（如果提供了 extendedId，此字段将被忽略）
	styleConfig?: WidgetStyle
	// 基础配置
	baseConfig?: {
		// 容器宽度
		width?: string
		// 容器高度
		height?: string
		// 是否自动播放
		autoplay?: boolean
		// 是否循环播放
		loop?: boolean
		// 初始视频索引
		initialVideoIndex?: number
		// 是否自动播放下一个视频
		autoplayNext?: boolean
		// API 域名（可选，默认使用环境变量）
		apiDomain?: string
		// 视频列表分页大小（当使用 extendedId 时）
		videoListSize?: number
		// 视频列表偏移量（当使用 extendedId 时）
		videoListOffset?: number
		// 预加载的视频数量（仅对 swiper 有效，默认按列数 * 2）
		preloadCount?: number
		// 是否将所有内容限制在容器内
		limitInContainer?: LimitInContainerConfig
		// 是否强制移动端
		forceMobile?: boolean
		// 是否使用占位视频
		useVideoExample?: boolean
	}
	widgetConfig?: FloatWidgetConfig
}

/**
 * 视频列表事件类型
 */
export type VideoListEventType =
	| 'videoChange'
	| 'playlistEnd'
	| 'play'
	| 'pause'
	| 'styleChange'
	| 'error'
	| 'loadMore'

/**
 * 视频列表事件回调
 */
export interface VideoListEventCallback {
	(event: {
		type: VideoListEventType
		currentVideo: VideoItem | null
		currentIndex: number
		data?: any
	}): void
}

/**
 * 组件实例接口
 */
export interface IVideoWidget {
	// 渲染组件
	render(): void
	// 更新配置
	update(options: Partial<VideoListExtendOptions>): void
	// 销毁组件
	destroy(): void
	// 播放视频
	playVideo(index: number): void
	// 暂停视频
	pauseVideo(): void
	// 监听事件
	on(event: VideoListEventType, callback: VideoListEventCallback): void
	// 移除事件监听
	off(event: VideoListEventType, callback?: VideoListEventCallback): void
	// 触发事件
	emit(event: VideoListEventType, data?: any): void
}

/**
 * 触发方式
 */
export enum TriggerMethod {
	/**
	 * 未知
	 */
	Unknown = 'unknown',
	/**
	 * 点击
	 */
	Click = 'clickButton',
	/**
	 * 暂停
	 */
	Pause = 'pauseScreen',
	/**
	 * 结束
	 */
	Ended = 'endScreen',
	/**
	 * 指定时间
	 */
	Time = 'timeBased',

	/**
	 * 自动
	 */
	Auto = 'auto',

	/**
	 * 循环
	 */
	Loop = 'loop'
}
