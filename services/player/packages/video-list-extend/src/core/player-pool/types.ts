import type { VodPlayerOptions } from '@/types'
import type { VodPlayerInstance } from '@/types'
import { VodPlayerEmpty } from '@/widgets/utils/vod-player-empty'

export type Player = VodPlayerInstance | VodPlayerEmpty

export interface PlayerConfig {
	videoId: string
	ownerId?: string
	container: HTMLElement
	playerOptions: Partial<VodPlayerOptions>
	useEmptyPlayer?: boolean
	aspectRatio?: '16:9' | '9:16'
	autoplay?: boolean
	width?: string
	height?: string
}

export interface PlayerPool {
	// 获取或创建播放器
	getOrCreatePlayer(config: PlayerConfig): Promise<Player>

	// 获取播放器（不创建）
	getPlayer(videoId: string, ownerId?: string): Player | null

	// 获取播放器的容器
	getContainer(videoId: string, ownerId?: string): HTMLElement | null
	isContainerElementBelongsToPlayer(
		container: HTMLElement,
		videoId: string,
		ownerId?: string
	): boolean

	// 迁移播放器到新容器（用于预览层复用）
	migratePlayer(videoId: string, newContainer: HTMLElement, ownerId?: string): Promise<void>

	// 销毁播放器
	destroyPlayer(videoId: string, ownerId?: string): void

	// 销毁所有播放器
	destroyAll(): void

	// 清理未使用的播放器（LRU）
	cleanupUnused(maxSize?: number): void
}
