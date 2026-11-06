import type { VodPlayerInstance } from '@/types'
import type { VodPlayerEmpty } from '@/widgets/utils/vod-player-empty'
import { PLAYER_CONFIG } from './constants'

/**
 * 等待播放器创建完成
 * @param getPlayer 获取播放器的函数
 * @param timeout 超时时间（毫秒）
 * @returns Promise<VodPlayer | VodPlayerEmpty>
 */
export function waitForPlayer(
	getPlayer: () => VodPlayerInstance | VodPlayerEmpty | null,
	timeout: number = PLAYER_CONFIG.retry.timeout
): Promise<VodPlayerInstance | VodPlayerEmpty> {
	return new Promise((resolve, reject) => {
		const startTime = Date.now()
		const checkInterval = setInterval(() => {
			const player = getPlayer()
			if (player) {
				clearInterval(checkInterval)
				resolve(player)
			} else if (Date.now() - startTime > timeout) {
				clearInterval(checkInterval)
				reject(new Error(`播放器创建超时: ${timeout}ms`))
			}
		}, PLAYER_CONFIG.retry.interval)
	})
}
