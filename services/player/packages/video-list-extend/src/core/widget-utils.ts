import type { IVideoWidget, VideoListExtendOptions, VideoItem } from '@/types'
import { createLogger } from '@/common/utils/logger'

const logger = createLogger('WidgetUtils')

/**
 * 创建 Widget 组件的公共逻辑
 */
export function createWidgetComponent<T extends IVideoWidget>(
	WidgetClass: new (container: HTMLElement, options: VideoListExtendOptions) => T,
	container: HTMLElement,
	options: VideoListExtendOptions,
	videoList: VideoItem[],
	widgetName: string
): T {
	if (videoList.length === 0) {
		logger.warn(`${widgetName}: 视频列表为空`)
		throw new Error(`${widgetName}: 视频列表为空`)
	}

	// 清空容器
	container.innerHTML = ''
	container.className = `video-list-extend ${widgetName.toLowerCase()}-widget-container`

	// 创建 Widget 实例
	return new WidgetClass(container, options)
}

/**
 * 验证视频索引
 */
export function validateVideoIndex(
	index: number,
	videoListLength: number,
	widgetName: string
): void {
	if (index < 0 || index >= videoListLength) {
		logger.warn(`${widgetName}: 无效的视频索引 ${index}`)
		throw new Error(`${widgetName}: 无效的视频索引 ${index}`)
	}
}
