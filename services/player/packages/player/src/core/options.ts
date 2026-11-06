import { PreloadType, type SpeedLevel } from '@player/types/player'

export interface PlayerOptions {
	debug?: boolean
	i18n?: string
	autoplay?: boolean
	width?: number | string
	height?: number | string
	/** 固定外部尺寸 */
	fixedRatio?: string
	source?: string
	loop?: boolean
	volume?: number
	muted?: boolean
	speedLevels?: SpeedLevel[]
	poster?: string
	preload?: '' | 'none' | 'metadata' | 'auto'
	popoverPlay?: boolean
	defaultLanguage?: string
	/** 视频尺寸 */
	sizeProp?: number
	getFullscreenElement?: () => Element | null
	forceMobile?: boolean
	/** 起播后前向缓冲目标秒数，默认 20 */
	hlsMaxBufferLength?: number
	/** 前向缓冲上限秒数，默认 30 */
	hlsMaxMaxBufferLength?: number
}
export type ValidatedPlayerOptions = PlayerOptions &
	Required<Omit<PlayerOptions, 'getFullscreenElement' | 'forceMobile' | 'defaultLanguage' | 'sizeProp' | 'fixedRatio' | 'hlsMaxBufferLength' | 'hlsMaxMaxBufferLength'>>

export const defaultOptions: PlayerOptions = {
	/** 是否开启调试 */
	debug: false,
	/** 语言 */
	i18n: 'zh-CN',
	/** 自动播放 */
	autoplay: false,
	/** 宽 */
	width: 640,
	/** 高 */
	height: 360,
	/** 视频地址 */
	source: '',
	/** 是否循环播放 */
	loop: false,
	/** 音量 */
	volume: 0.75,
	/** 是否静音 */
	muted: false,
	/** 自定义速率列表 */
	speedLevels: [
		{ key: 0.5, text: '0.5x' },
		{ key: 1.0, text: '1.0x' },
		{ key: 1.5, text: '1.5x' },
		{ key: 2.0, text: '2.0x' }
	],
	/** 封面 */
	poster: '',
	preload: PreloadType.Empty,
	popoverPlay: false
}

/**
 * @description: 检验入参，类DTO效果
 * @param {PlayerOptions} opts
 * @return {ValidatedPlayerOptions}
 */
export function validateOptions(opts?: PlayerOptions): ValidatedPlayerOptions {
	// TODO 手动同步校验
	return Object.assign({}, defaultOptions, opts) as ValidatedPlayerOptions
}
