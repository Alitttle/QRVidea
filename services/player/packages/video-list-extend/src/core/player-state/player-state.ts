import { playerPool } from '../player-pool'
import type { Player } from '../player-pool'
import type { PlayerStateSnapshot, PlayerState } from './types'
import { createLogger } from '@/common/utils/logger'

const logger = createLogger('PlayerState')

function makeKey(ownerId: string | undefined | null, videoId: string): string {
	return `${ownerId ?? 'global'}::${videoId}`
}

/**
 * 播放状态管理
 * 统一管理当前播放的视频、播放状态
 * 提供统一的状态接口，减少响应式依赖
 */
class PlayerStateImpl implements PlayerState {
	private _currentVideoId: string | null = null
	private _currentOwnerId: string | null = null
	private _currentIndex: number = -1
	private _isPlaying: boolean = false
	private _previewingVideoIds = new Set<string>()
	private listeners = new Set<(snapshot: PlayerStateSnapshot) => void>()
	private currentPlayer: Player | null = null

	get currentVideoId(): string | null {
		return this._currentVideoId
	}

	get currentOwnerId(): string | null {
		return this._currentOwnerId
	}

	get currentIndex(): number {
		return this._currentIndex
	}

	get isPlaying(): boolean {
		return this._isPlaying
	}

	get previewingVideoIds(): Set<string> {
		return new Set(this._previewingVideoIds)
	}

	setCurrentVideo(videoId: string, index: number, ownerId?: string): void {
		if (this._currentVideoId === videoId && this._currentOwnerId === (ownerId ?? null)) {
			return
		}

		logger.debug(`Setting current video: ${videoId} at index ${index}`)

		const sameOwner = this._currentOwnerId === (ownerId ?? null)

		// 仅在同一 owner 下切换时暂停当前播放器，避免跨组件互相打断
		if (sameOwner && this.currentPlayer) {
			try {
				this.currentPlayer.pause()
			} catch (e) {
				logger.warn('Error pausing current player:', e)
			}
		}

		this._currentVideoId = videoId
		this._currentOwnerId = ownerId ?? null
		this._currentIndex = index
		this.currentPlayer = playerPool.getPlayer(videoId, ownerId)
		this._isPlaying = false
		this.notify()
	}

	async play(): Promise<void> {
		if (!this._currentVideoId) {
			return
		}

		const player = playerPool.getPlayer(this._currentVideoId, this._currentOwnerId ?? undefined)
		if (player) {
			try {
				await player.play()
				this._isPlaying = true
				this.currentPlayer = player
				this.notify()
			} catch (e) {
				logger.warn(`Error playing video ${this._currentVideoId}:`, e)
				this._isPlaying = false
				this.notify()
			}
		}
	}

	pause(): void {
		if (this.currentPlayer) {
			try {
				this.currentPlayer.pause()
				this._isPlaying = false
				this.notify()
			} catch (e) {
				logger.warn('Error pausing player:', e)
			}
		}
	}

	startPreview(videoId: string, ownerId?: string): void {
		const key = makeKey(ownerId, videoId)
		if (this._previewingVideoIds.has(key)) {
			return
		}

		logger.debug(`Starting preview: ${videoId}`)
		this._previewingVideoIds.add(key)
		this.notify()
	}

	stopPreview(videoId: string, ownerId?: string): void {
		const key = makeKey(ownerId, videoId)
		if (!this._previewingVideoIds.has(key)) {
			return
		}

		logger.debug(`Stopping preview: ${videoId}`)
		this._previewingVideoIds.delete(key)
		const player = playerPool.getPlayer(videoId, ownerId)
		if (player) {
			try {
				player.pause()
			} catch (e) {
				logger.warn(`Error stopping preview for ${videoId}:`, e)
			}
		}
		this.notify()
	}

	subscribe(callback: (snapshot: PlayerStateSnapshot) => void): () => void {
		this.listeners.add(callback)
		// 立即调用一次
		callback(this.getSnapshot())
		// 返回取消订阅函数
		return () => {
			this.listeners.delete(callback)
		}
	}

	private notify(): void {
		const snapshot = this.getSnapshot()
		this.listeners.forEach((callback) => {
			try {
				callback(snapshot)
			} catch (e) {
				logger.error('Error in state listener:', e)
			}
		})
	}

	private getSnapshot(): PlayerStateSnapshot {
		return {
			currentOwnerId: this._currentOwnerId,
			currentVideoId: this._currentVideoId,
			currentIndex: this._currentIndex,
			isPlaying: this._isPlaying,
			previewingVideoIds: new Set(this._previewingVideoIds)
		}
	}
}

// 全局单例
export const playerState = new PlayerStateImpl()
