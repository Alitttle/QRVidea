import type { VideoListExtendOptions, VideoItem, LimitInContainerConfig } from '@/types'
import type { VodPlayerOptions } from '@/types'

/**
 * Widget 组件的基础 Props 接口
 */
export interface BaseWidgetProps {
	videoList: VideoItem[]
	currentIndex: number
	playerOptions: Partial<VodPlayerOptions>
	autoplayNext: boolean
	limitInContainer: LimitInContainerConfig
	forceMobile: boolean
	baseConfig: VideoListExtendOptions['baseConfig']
	widgetConfig: VideoListExtendOptions['widgetConfig']
	onVideoChange: (index: number) => void
	onPlay: () => void
	onPause: () => void
	onPlaylistEnd: () => void
	onLoadMore: () => void
}

/**
 * 构建 Widget 组件的基础 Props
 * 统一处理 props 构建逻辑，减少重复代码
 */
export function buildBaseWidgetProps(
	options: VideoListExtendOptions,
	videoList: VideoItem[],
	currentIndex: number,
	eventHandlers: {
		onVideoChange: (index: number) => void
		onPlay: () => void
		onPause: () => void
		onPlaylistEnd: () => void
		onLoadMore: () => void
	}
): BaseWidgetProps {
	const baseConfig = options.baseConfig || {}

	return {
		videoList,
		currentIndex,
		playerOptions: {
			...options.playerOptions,
			// 确保 apiDomain 被传递
			apiDomain: baseConfig.apiDomain || options.playerOptions?.apiDomain
		},
		autoplayNext: baseConfig.autoplayNext || false,
		limitInContainer: baseConfig.limitInContainer,
		forceMobile: baseConfig.forceMobile || false,
		baseConfig,
		widgetConfig: options.widgetConfig,
		...eventHandlers
	}
}
