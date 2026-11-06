import type { IVideoWidget, VideoListExtendOptions } from '@/types'
import { WidgetStyleType } from '@/types'

/**
 * Widget 注册表
 * 使用注册表模式替代 switch 语句，提高扩展性
 */
class WidgetRegistry {
	private widgets = new Map<
		WidgetStyleType,
		new (container: HTMLElement | string, options: VideoListExtendOptions) => IVideoWidget
	>()

	/**
	 * 注册 Widget 类
	 */
	register(
		type: WidgetStyleType,
		WidgetClass: new (
			container: HTMLElement | string,
			options: VideoListExtendOptions
		) => IVideoWidget
	): void {
		this.widgets.set(type, WidgetClass)
	}

	/**
	 * 创建 Widget 实例
	 */
	create(
		type: WidgetStyleType,
		container: HTMLElement,
		options: VideoListExtendOptions
	): IVideoWidget {
		const WidgetClass = this.widgets.get(type)
		if (!WidgetClass) {
			throw new Error(`不支持的样式类型: ${type}`)
		}
		return new WidgetClass(container, options)
	}

	/**
	 * 检查是否支持该类型
	 */
	has(type: WidgetStyleType): boolean {
		return this.widgets.has(type)
	}
}

// 创建全局注册表实例
export const widgetRegistry = new WidgetRegistry()
