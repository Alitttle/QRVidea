import type { VodPlayerCtor, VodPlayerInstance, VodPlayerOptions } from '@/types'
import { VodPlayerEmpty } from './vod-player-empty'

/**
 * 等待 VodPlayer 加载完成（最多等待 10 秒）
 */
async function waitForVodPlayer(maxWaitTime: number = 10000): Promise<VodPlayerCtor> {
	if (typeof window === 'undefined') {
		throw new Error('window is not available')
	}

	// 如果已经存在，直接返回
	if (window.VodPlayer) {
		return window.VodPlayer
	}

	// 等待加载完成
	const startTime = Date.now()
	return new Promise((resolve, reject) => {
		const checkInterval = setInterval(() => {
			if (window.VodPlayer) {
				clearInterval(checkInterval)
				resolve(window.VodPlayer)
			} else if (Date.now() - startTime >= maxWaitTime) {
				clearInterval(checkInterval)
				reject(
					new Error(
						'VodPlayer is not available. Please ensure @kingsway/vod-player is loaded before using video-list-extend.'
					)
				)
			}
		}, 50)
	})
}

/**
 * 从全局对象获取 VodPlayer（支持外部化）
 * 如果未加载，会等待一段时间（最多 10 秒）
 */
function getVodPlayer(): VodPlayerCtor {
	if (typeof window !== 'undefined' && window.VodPlayer) {
		return window.VodPlayer
	}
	// 如果外部化已启用但全局对象不存在，抛出错误
	// 注意：这里抛出错误，调用方应该先确保 VodPlayer 已加载
	// 但为了兼容性，createVodPlayer 会使用异步等待
	throw new Error(
		'VodPlayer is not available. Please ensure @kingsway/vod-player is loaded before using video-list-extend.'
	)
}

export interface CreatePlayerConfig {
	container: HTMLElement
	width?: string
	height?: string
	videoId: string
	playerOptions: Partial<VodPlayerOptions>
	autoplay?: boolean
	overrides?: Partial<VodPlayerOptions>
	useEmptyPlayer?: boolean
}

export function resolveApiDomain(options?: Partial<VodPlayerOptions>): string {
	if (options?.apiDomain) {
		return options.apiDomain
	}

	const apiDomain = (import.meta as any).env?.VITE_API_DOMAIN
	return apiDomain || 'https://test-mexico.kingswayvideo.com'
}

/**
 * 创建 VodPlayer 实例或空播放器实例
 * @param config - 创建播放器配置
 * @returns - VodPlayer 或 VodPlayerEmpty 实例
 */
export async function createVodPlayer(
	config: CreatePlayerConfig
): Promise<VodPlayerInstance | VodPlayerEmpty> {
	const { container, width, height, videoId, playerOptions, autoplay, overrides, useEmptyPlayer } =
		config

	// 如果使用空播放器，返回 VodPlayerEmpty 实例
	if (useEmptyPlayer) {
		return new VodPlayerEmpty(container, {
			...playerOptions,
			...overrides,
			autoplay: autoplay ?? false,
			width: width ?? '100%',
			height: height ?? '100%'
		})
	}

	// 从全局对象获取 VodPlayer（支持外部化）
	// 如果未加载，等待一段时间
	let VodPlayer: VodPlayerCtor
	try {
		VodPlayer = getVodPlayer()
	} catch (error) {
		// 如果立即获取失败，等待加载完成（最多 10 秒）
		try {
			VodPlayer = await waitForVodPlayer(10000)
		} catch (waitError) {
			throw new Error(
				'VodPlayer is not loaded. Please ensure @kingsway/vod-player is loaded before using video-list-extend.'
			)
		}
	}

	if (!VodPlayer) {
		throw new Error(
			'VodPlayer is not loaded. Please ensure @kingsway/vod-player is loaded before using video-list-extend.'
		)
	}

	// 否则返回真实的 VodPlayer 实例
	return new VodPlayer(container, {
		...playerOptions,
		...overrides,
		vid: videoId,
		autoplay: autoplay ?? false,
		width: width ?? '100%',
		height: height ?? '100%',
		apiDomain: resolveApiDomain(playerOptions)
	})
}
