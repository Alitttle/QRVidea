/**
 * 常量定义
 */

/**
 * 播放器相关常量
 */
export const PLAYER_CONFIG = {
	retry: {
		count: 10,
		interval: 50,
		timeout: 1000
	},
	preload: {
		threshold: 4
	}
} as const

/**
 * 默认配置
 */
export const DEFAULT_CONFIG = {
	pageSize: 20,
	videoListSize: 10,
	preloadThreshold: 4,
	apiDomain: 'https://test-mexico.kingswayvideo.com'
} as const
