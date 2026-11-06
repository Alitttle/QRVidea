import type { SubtitleItem } from '../store'

export type GetSubtitleFn = (language: string) => Promise<SubtitleItem[]>

export interface SubtitleStyleConfig {
	fontFamily?: string
	fontSize?: string
	fontColor?: string
	backgroundColor?: string
	webkitTextStroke?: string
  webkitBackgroundClip?: string
	textAlign?: 'left' | 'center' | 'right'
}

/**
 * 字幕配置
 */
export interface SubtitleConfig {
	/** 字幕开关 */
	subtitleEnabled: boolean
	/** 字幕是否显示 */
	subtitleOpened: boolean
	/** 获取字幕内容 */
	getSubtitle: GetSubtitleFn
	/** 字幕样式 */
	subtitleStyle: string | SubtitleStyleConfig
}
