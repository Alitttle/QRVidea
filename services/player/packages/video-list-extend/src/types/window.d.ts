import type { VodPlayerCtor } from './index'
import type { WINDOW_SYMBOLS } from '../common/utils/window-symbol'

type WindowSymbolKey = (typeof WINDOW_SYMBOLS)[keyof typeof WINDOW_SYMBOLS]

type KingswayWindowSymbols = {
	[WINDOW_SYMBOLS.hasFloatInstance]?: boolean
	[WINDOW_SYMBOLS.needSingleInit]?: boolean
	[WINDOW_SYMBOLS.vodPlayerLoading]?: boolean
	[WINDOW_SYMBOLS.previewServiceState]?: unknown
} & {
	/**
	 * 用于动态挂载的初始化标记等（例如：__kingsway_video_list_extend_initialized_{env}）。
	 * 仅限定为 boolean，避免把 Window 变成 “any 字典”。
	 */
	[key: `__kingsway_video_list_extend_initialized_${string}`]: boolean | undefined
}

declare global {
	interface Window extends KingswayWindowSymbols {
		/** VodPlayer 的全局构造函数（由 vod 包注入） */
		VodPlayer?: VodPlayerCtor
	}
}

export {}


