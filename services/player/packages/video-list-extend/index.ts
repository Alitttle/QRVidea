import { VideoListExtend } from './src/video-list-extend'
import { initEmbed } from './src/embed'
import { getVideoListInitKey } from './src/common/utils/window-symbol'
import { WINDOW_SYMBOLS } from './src/common/utils/window-symbol'
import './src/common/styles/base.scss'

// 初始化嵌入代码
if (typeof window !== 'undefined') {
	// 获取当前环境变量，默认为 'prod'
	const currentEnv = ((import.meta as any).env?.VITE_ENV as string | undefined) || 'prod'

	// 防止同一环境的 JS 重复执行初始化
	// 使用环境变量作为 key 的一部分，确保不同环境的 JS 可以独立初始化
	const initKey = getVideoListInitKey(currentEnv)
	const windowNeedSingleInit = window[WINDOW_SYMBOLS.needSingleInit]
	// NOTE: 在 Shopify admin 等场景里，window.top 可能是跨域，会直接抛异常
	// 需求：如果读取不到，needSingleInit 认为 true（即不阻止初始化）
	let topNeedSingleInit: boolean | undefined = true
	try {
		topNeedSingleInit = window.top?.[WINDOW_SYMBOLS.needSingleInit]
	} catch (e) {
		console.error('window.top is not available', e)
		topNeedSingleInit = true
	}

	if (
		windowNeedSingleInit === false ||
		(windowNeedSingleInit === undefined && topNeedSingleInit === false)
	) {
		window[initKey] = false
	}

	if (!window[initKey]) {
		window[initKey] = true

		// 立即执行一次初始化（不等待 VodPlayer，先渲染 UI）、首次渲染性能
		initEmbed(currentEnv).catch((error) => {
			console.error('[VideoListExtend] Failed to init embed:', error)
		})

		// 如果 DOM 还在加载，也监听 DOMContentLoaded
		if (document.readyState === 'loading') {
			document.addEventListener('DOMContentLoaded', () => {
				initEmbed(currentEnv).catch((error) => {
					console.error('[VideoListExtend] Failed to init embed:', error)
				})
			})
		}
	}
}

export { VideoListExtend, WidgetStyleType } from './src/video-list-extend'
export type {
	VideoListExtendOptions,
	VideoItem,
	VideoWidgetSwiperStyle,
	VideoWidgetFloatStyle
} from './src/video-list-extend'
export default VideoListExtend
