import { BaseWidget } from '@/core/base-widget'
import type { VideoListExtendOptions, VideoWidgetSwiperStyle } from '@/types'
import { WidgetStyleType as StyleType } from '@/types'
import SwiperWidgetComponent from './swiper-widget.svelte'
import { createLogger } from '@/common/utils/logger'
import { validateVideoIndex } from '@/core/widget-utils'
import { buildBaseWidgetProps } from '@/core/widget-props-builder'
import { hasPlayVideoMethod, hasPauseVideoMethod } from '@/core/svelte-component-types'

const logger = createLogger('SwiperWidget')

export class SwiperWidget extends BaseWidget {
	private component: SwiperWidgetComponent | null = null
	private styleConfig: VideoWidgetSwiperStyle

	constructor(container: string | HTMLElement, options: VideoListExtendOptions) {
		super(container, options)

		if (options.styleType !== StyleType.SWIPER) {
			throw new Error('SwiperWidget 只支持 swiper 样式类型')
		}

		const style = options.styleConfig as VideoWidgetSwiperStyle
		if (!style) {
			throw new Error('SwiperWidget 需要 styleConfig 配置')
		}

		this.styleConfig = style
	}

	render(): void {
		const useVideoExample = this.options.baseConfig?.useVideoExample === true

		if (this.videoList.length === 0 && !useVideoExample) {
			logger.warn('视频列表为空')
			return
		}

		// 清空容器
		this.container.innerHTML = ''
		this.container.className = 'video-list-extend swiper-widget-container'

		// 构建基础 props
		const baseProps = buildBaseWidgetProps(this.options, this.videoList, this.currentIndex, {
			onVideoChange: (index: number) => {
				this.currentIndex = index
				this.emit('videoChange')
			},
			onPlay: () => {
				this.emit('play')
			},
			onPause: () => {
				this.emit('pause')
			},
			onPlaylistEnd: () => {
				this.emit('playlistEnd')
			},
			onLoadMore: () => {
				this.emit('loadMore')
			}
		})

		// 创建 Svelte 组件
		this.component = new SwiperWidgetComponent({
			target: this.container,
			props: {
				...baseProps,
				styleConfig: this.styleConfig
			}
		})
	}

	playVideo(index: number): void {
		try {
			validateVideoIndex(index, this.videoList.length, 'SwiperWidget')
		} catch (error) {
			return
		}

		this.currentIndex = index
		// 通过更新 currentIndex 来触发 Svelte 组件的响应式更新
		if (this.component) {
			this.component.$set({ currentIndex: index })
			// 类型安全地调用组件导出的函数
			if (hasPlayVideoMethod(this.component)) {
				this.component.playVideo(index)
			}
		}
		this.emit('videoChange')
	}

	pauseVideo(): void {
		if (this.component && hasPauseVideoMethod(this.component)) {
			this.component.pauseVideo()
		}
	}

	protected onUpdate(): void {
		if (this.component) {
			if (this.options.styleConfig) {
				this.styleConfig = this.options.styleConfig as VideoWidgetSwiperStyle
			}

			// 构建基础 props
			const baseProps = buildBaseWidgetProps(this.options, this.videoList, this.currentIndex, {
				onVideoChange: (index: number) => {
					this.currentIndex = index
					this.emit('videoChange')
				},
				onPlay: () => {
					this.emit('play')
				},
				onPause: () => {
					this.emit('pause')
				},
				onPlaylistEnd: () => {
					this.emit('playlistEnd')
				},
				onLoadMore: () => {
					this.emit('loadMore')
				}
			})

			// 更新组件属性
			this.component.$set({
				...baseProps,
				styleConfig: this.styleConfig
			})
		} else {
			// 如果组件不存在，重新渲染
			this.render()
		}
	}

	destroy(): void {
		if (this.component) {
			this.component.$destroy()
			this.component = null
		}
		super.destroy()
	}
}
