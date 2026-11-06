import type { VideoItem } from '@/types'
import type { VodPlayerOptions } from '@/types'
import type { VideoWidgetSwiperStyle, VideoWidgetFloatStyle } from '@/types'

export interface PreviewOptions {
	videoList: VideoItem[]
	playerOptions: Partial<VodPlayerOptions>
	baseConfig?: {
		useVideoExample?: boolean
		autoplay?: boolean
		autoplayNext?: boolean
		forceMobile?: boolean
		limitInContainer?: any
	}
	styleConfig?: VideoWidgetSwiperStyle | VideoWidgetFloatStyle
}

export interface PreviewState {
	isVisible: boolean
	currentVideoId: string | null
	currentIndex: number
	isMini: boolean
	ownerId?: string | null
}

export interface PreviewService {
	// 打开预览层（ownerId 用于区分多实例）
	open(videoId: string, index: number, options: PreviewOptions, ownerId?: string): Promise<void>

	// 关闭预览层
	close(ownerId?: string): void

	// 切换到画中画模式
	enterPictureInPicture(ownerId?: string): void

	// 退出画中画模式
	exitPictureInPicture(ownerId?: string): void

	// 切换视频
	switchVideo(videoId: string, index: number): void

	// 仅更新当前视频状态，不操作播放器（用于 preview-overlay 内部切换）
	updateCurrentVideo(videoId: string, index: number): void

	// 订阅预览层状态
	subscribe(callback: (state: PreviewState) => void): () => void

	// 设置预览层容器
	setContainer(container: HTMLElement): void
}
