/**
 * 统一的 VodPlayer 加载工具
 * 解决 index.ts 和 embed/index.ts 中的代码重复问题
 */
import { TIMING } from '../constants/timing'
import { WINDOW_SYMBOLS } from './window-symbol'

/**
 * 根据环境获取 VodPlayer CDN 地址
 */
function getVodPlayerUrl(currentEnv: string): string {
	const vodPlayerUrls: Record<string, string> = {
		dev: 'https://test-v-assets.kingswayvideo.com/cuplayer-vod-player/cu-dev/vod-player.min.js',
		test: 'https://test-v-assets.kingswayvideo.com/cuplayer-vod-player/cu-dev/vod-player.min.js',
		pre: 'https://pre-v-assets.kingswayvideo.com/cuplayer-vod-player/latest/vod-player.min.js',
		prod: 'https://websdk.kingswayvideo.com/cuplayer-vod-player/latest/vod-player.min.js'
	}

	return vodPlayerUrls[currentEnv] || vodPlayerUrls.prod
}

/**
 * 加载 VodPlayer 脚本
 */
function loadVodPlayerScript(currentEnv: string): Promise<void> {
	return new Promise((resolve, reject) => {
		const vodPlayerUrl = getVodPlayerUrl(currentEnv)
		const loadingKey = WINDOW_SYMBOLS.vodPlayerLoading

		// 检查是否已经在加载
		const existingScript = document.querySelector(`script[src="${vodPlayerUrl}"]`)
		if (existingScript) {
			// 如果脚本已存在，等待加载完成
			existingScript.addEventListener('load', () => {
				window[loadingKey] = false
				resolve()
			})
			existingScript.addEventListener('error', () => {
				window[loadingKey] = false
				reject(new Error('Failed to load vod-player'))
			})
			return
		}

		// 标记为正在加载
		window[loadingKey] = true

		const script = document.createElement('script')
		script.type = 'text/javascript'
		script.src = vodPlayerUrl
		script.onload = () => {
			window[loadingKey] = false
			resolve()
		}
		script.onerror = () => {
			window[loadingKey] = false
			reject(new Error('Failed to load vod-player'))
		}
		document.head.appendChild(script)
	})
}

/**
 * 等待 VodPlayer 加载完成（如果正在加载中）
 */
function waitForVodPlayerLoading(): Promise<void> {
	const loadingKey = WINDOW_SYMBOLS.vodPlayerLoading
	if (!window[loadingKey]) {
		return Promise.resolve()
	}

	return new Promise((resolve) => {
		const checkInterval = setInterval(() => {
			if (typeof window.VodPlayer !== 'undefined') {
				clearInterval(checkInterval)
				resolve()
			}
		}, TIMING.VOD_PLAYER_CHECK_INTERVAL)

		// 超时保护
		setTimeout(() => {
			clearInterval(checkInterval)
			resolve()
		}, TIMING.VOD_PLAYER_LOAD_TIMEOUT)
	})
}

/**
 * 检测并加载 VodPlayer（如果未加载）
 * @param currentEnv 当前环境
 * @param options 加载选项
 * @returns Promise<void>
 */
export async function ensureVodPlayerLoaded(
	currentEnv: string,
	options?: {
		/** 是否延迟加载（非阻塞） */
		lazy?: boolean
		/** 延迟时间（毫秒），仅在 lazy 为 true 时有效 */
		delay?: number
	}
): Promise<void> {
	// 检查全局是否已有 VodPlayer
	if (typeof window.VodPlayer !== 'undefined') {
		return Promise.resolve()
	}

	// 如果正在加载中，等待加载完成
	await waitForVodPlayerLoading()

	// 再次检查（可能在等待期间已经加载完成）
	if (typeof window.VodPlayer !== 'undefined') {
		return Promise.resolve()
	}

	// 如果设置了延迟加载，使用 requestIdleCallback 或 setTimeout
	if (options?.lazy) {
		const delay = options.delay ?? TIMING.LAZY_LOAD_DELAY

		if ('requestIdleCallback' in window) {
			return new Promise((resolve, reject) => {
				requestIdleCallback(
					() => {
						loadVodPlayerScript(currentEnv).then(resolve).catch(reject)
					},
					{ timeout: delay + 5000 }
				)
			})
		}

		// 否则延迟指定时间后加载
		return new Promise((resolve, reject) => {
			setTimeout(() => {
				loadVodPlayerScript(currentEnv).then(resolve).catch(reject)
			}, delay)
		})
	}

	// 立即加载（阻塞模式）
	return loadVodPlayerScript(currentEnv)
}
