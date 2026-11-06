import type { Player, PlayerConfig } from './types'
import { LRUCache } from './player-cache'
import { createVodPlayer } from '@/widgets/utils/player-utils'
import { createLogger } from '@/common/utils/logger'
import { isMobile } from '@/common/utils/utils'
import { TIMING } from '@/common/constants/timing'

function makeKey(ownerId: string | undefined, videoId: string): string {
	return `${ownerId ?? 'global'}::${videoId}`
}

function parseKey(key: string): { ownerId: string | undefined; videoId: string } {
	const [owner, ...rest] = key.split('::')
	return { ownerId: owner === 'global' ? undefined : owner, videoId: rest.join('::') }
}

const logger = createLogger('PlayerPool')

/**
 * 播放器池
 * 全局单例，管理所有播放器实例，按 videoId 缓存
 * 支持播放器在不同容器间迁移，实现预览层复用
 */
class PlayerPoolImpl {
	private cache: LRUCache<Player>
	private playerConfigs = new Map<string, PlayerConfig>()
	private containers = new Map<string, HTMLElement>()
	// 用于去重同一 key 并发创建的 Promise，防止重复构造 VodPlayer
	private pendingCreates = new Map<string, Promise<Player>>()
	// 正在进行的迁移操作，防止并发迁移
	private migratingPlayers = new Set<string>()

	constructor(maxSize: number = 10) {
		this.cache = new LRUCache<Player>(maxSize, (player, key) => {
			const { videoId, ownerId } = parseKey(key)
			logger.debug(`LRU evict: ${ownerId ?? 'global'}::${videoId}`)
			this.destroyPlayer(videoId, ownerId)
		})
	}

	async getOrCreatePlayer(config: PlayerConfig): Promise<Player> {
		const { videoId, ownerId } = config
		const key = makeKey(ownerId, videoId)
		// 检查缓存
		const cached = this.cache.get(key)
		if (cached) {
			// 如果容器不同，需要迁移
			// 重要：在每次检查时都重新获取容器引用，因为可能被其他并发调用更新
			const currentContainer = this.containers.get(key)
			if (currentContainer === config.container) {
				// 容器匹配，直接返回缓存的播放器
				return cached
			}

			// 容器不匹配，需要迁移
			try {
				await this.migratePlayer(videoId, config.container, ownerId)
				// 迁移成功后，再次检查容器是否匹配（可能被其他并发调用更新了）
				const finalContainer = this.containers.get(key)
				if (finalContainer === config.container) {
					return cached
				}
				// 容器不匹配，说明被其他调用迁移了，直接返回播放器
				return cached
			} catch (error) {
				console.error('[PlayerPool] Migration failed, will recreate player:', error)
				// 迁移失败，说明播放器的 DOM 已经丢失，需要重新创建播放器
				// 先销毁旧播放器（需要传入 ownerId，避免销毁错误的播放器）
				this.destroyPlayer(videoId, ownerId)
				// 继续创建新播放器（会走到下面的创建逻辑）
			}
		}

		// 如果已有同一 key 的创建在进行，等待结果并在必要时迁移容器
		const pending = this.pendingCreates.get(key)
		if (pending) {
			return pending.then(async (player) => {
				const currentContainer = this.containers.get(key)
				// 如果创建完成后容器与期望不一致，迁移到新容器
				if (currentContainer && currentContainer !== config.container) {
					await this.migratePlayer(videoId, config.container, ownerId)
				} else if (!currentContainer) {
					this.containers.set(key, config.container)
				}
				return player
			})
		}

		// **重要**：创建新播放器之前，处理容器中其他播放器的元素
		// 检查容器中是否有其他播放器的元素
		if (config.container && config.container.children.length > 0) {
			// 查找容器中的 .kplayer 元素
			const existingKplayer = config.container.querySelector('.kplayer')
			if (existingKplayer) {
				// 检查这个元素属于哪个播放器
				let otherKey: string | null = null
				// 遍历容器映射，查找使用相同容器的其他播放器
				for (const [k, otherContainer] of this.containers.entries()) {
					if (k !== key && otherContainer === config.container) {
						// 这个容器被其他播放器使用
						// 检查元素是否匹配（由于 otherContainer === config.container，
						// querySelector 会找到同一个元素，但为了确保准确性，还是查询一次）
						const otherPlayerElement = otherContainer.querySelector('.kplayer')
						if (otherPlayerElement === existingKplayer) {
							otherKey = k
							break
						}
					}
				}
				if (otherKey) {
					// 找到了其他播放器，需要先迁移它
					// 但是，如果旧播放器还在使用这个容器，我们不能简单地迁移它
					// 实际上，在 FloatWidget 的场景中，当切换到新视频时，旧播放器应该已经不在 FloatWidget 容器中了
					// 所以，这里应该清理容器，并清理容器引用，让迁移逻辑重新创建播放器
					// 清理容器
					while (config.container.firstChild) {
						config.container.removeChild(config.container.firstChild)
					}
					// 清理容器引用，这样迁移时会抛出错误，然后重新创建播放器
					// 注意：现在容器是用 key 作为键的，需要删除 key 而不是 videoId
					this.containers.delete(otherKey)
				}
			} else {
				// 没有 .kplayer 元素，可能是残留元素，直接清理
				while (config.container.firstChild) {
					config.container.removeChild(config.container.firstChild)
				}
			}
		}

		const isVertical = isMobile() || config.aspectRatio === '9:16'

		// 创建新播放器（异步，需要等待 VodPlayer 加载）
		const creationPromise = (async () => {
			const player = await createVodPlayer({
				container: config.container,
				videoId: config.videoId,
				playerOptions: config.playerOptions,
				autoplay: config.autoplay ?? false,
				useEmptyPlayer: config.useEmptyPlayer ?? false,
				width: config.width ?? '100%',
				height: config.height ?? '100%',
				overrides: {
					muted: true,
					autoplay: true,
					controlBarTransition: isVertical ? 'fade' : 'move',
					forceMobile: isVertical,
					videoInfo: {
						showTitle: true,
						showDescription: true
					}
				}
			})

			// 缓存播放器
			this.cache.set(key, player)
			this.playerConfigs.set(key, { ...config })
			this.containers.set(key, config.container)

			return player
		})()

		this.pendingCreates.set(key, creationPromise)

		try {
			const player = await creationPromise
			return player
		} finally {
			this.pendingCreates.delete(key)
		}
	}

	getPlayer(videoId: string, ownerId?: string): Player | null {
		return this.cache.get(makeKey(ownerId, videoId))
	}

	getContainer(videoId: string, ownerId?: string): HTMLElement | null {
		return this.containers.get(makeKey(ownerId, videoId)) || null
	}

	/**
	 * 检查容器中的元素是否属于指定的播放器
	 * @param container 容器元素
	 * @param videoId 播放器的 videoId
	 * @returns 如果元素属于指定的播放器，返回 true
	 */
	isContainerElementBelongsToPlayer(
		container: HTMLElement,
		videoId: string,
		ownerId?: string
	): boolean {
		const playerContainer = this.containers.get(makeKey(ownerId, videoId))
		if (playerContainer !== container) {
			return false
		}
		// 检查容器中是否有 .kplayer 元素
		const kplayerElement = container.querySelector('.kplayer')
		return !!kplayerElement
	}

	async migratePlayer(videoId: string, newContainer: HTMLElement, ownerId?: string): Promise<void> {
		const key = makeKey(ownerId, videoId)
		const player = this.cache.get(key)
		if (!player) {
			console.error('[PlayerPool] migratePlayer: Player not found:', { videoId, ownerId, key })
			throw new Error(`Player not found: ${ownerId ?? 'global'}::${videoId}`)
		}

		// 在迁移之前，检查容器是否已经匹配（可能被其他并发调用更新了）
		// 重要：在每次检查时都重新获取容器引用，因为可能被其他并发调用更新
		let oldContainer = this.containers.get(key)
		if (!oldContainer) {
			console.warn('[PlayerPool] migratePlayer: Old container not found for:', {
				videoId,
				ownerId,
				key
			})
			logger.warn(`Old container not found for ${ownerId ?? 'global'}::${videoId}`)
			// 如果旧容器不存在，说明播放器的 DOM 已经丢失，需要重新创建
			// 抛出错误，让 getOrCreatePlayer 重新创建播放器
			throw new Error(
				`Old container not found for ${ownerId ?? 'global'}::${videoId}, player DOM may have been removed`
			)
		}

		// 在开始迁移之前，再次检查容器引用（防止并发迁移）
		// 这是关键检查：如果容器引用已经被其他调用更新了，就不需要迁移了
		const currentContainer = this.containers.get(key)
		if (currentContainer === newContainer) {
			return // 容器已经被其他调用更新了，无需迁移
		}

		// 如果容器引用改变了，使用新的容器引用
		if (currentContainer && currentContainer !== oldContainer) {
			oldContainer = currentContainer
		}

		// 再次检查：如果使用新容器引用后，容器已经匹配，就不需要迁移了
		if (oldContainer === newContainer) {
			return // 容器相同，无需迁移
		}

		// 确保 oldContainer 存在
		if (!oldContainer) {
			throw new Error(
				`Old container not found for ${ownerId ?? 'global'}::${videoId} after recheck`
			)
		}

		// 检查是否正在迁移（防止并发迁移）
		if (this.migratingPlayers.has(key)) {
			// 等待正在进行的迁移完成
			// 轮询检查容器引用，直到迁移完成或超时
			const maxWaitTime = 5000 // 最多等待 5 秒
			const startTime = Date.now()
			while (this.migratingPlayers.has(key) && Date.now() - startTime < maxWaitTime) {
				await new Promise((resolve) => setTimeout(resolve, 50))
				// 检查容器引用是否已经更新
				const currentContainer = this.containers.get(key)
				if (currentContainer === newContainer) {
					return
				}
			}
			// 如果超时，继续执行迁移（可能是死锁）
			if (this.migratingPlayers.has(key)) {
				console.warn('[PlayerPool] migratePlayer: Migration timeout, proceeding anyway')
			}
		}

		// 标记正在迁移
		this.migratingPlayers.add(key)

		// 保存播放状态
		const currentTime = await this.getCurrentTime(player)

		// 迁移 DOM（查找播放器根元素）
		// 注意：VodPlayer 会在 container 中创建 .kplayer 元素
		// 重要：只查找属于当前播放器的元素，不要影响容器中的其他元素
		let playerElement: Element | null = null

		// 首先尝试通过查找 .kplayer 元素（VodPlayer 的标准结构）
		// 注意：querySelectorAll 会查找所有后代元素，我们需要找到直接子元素或根元素
		const kplayerElements = Array.from(oldContainer.querySelectorAll('.kplayer'))

		// 优先查找直接子元素中的 .kplayer
		const directKplayer = Array.from(oldContainer.children).find((child) =>
			child.classList.contains('kplayer')
		)

		if (directKplayer) {
			// 如果直接子元素中有 .kplayer，使用它
			playerElement = directKplayer
		} else if (kplayerElements.length === 1) {
			// 如果只有一个 .kplayer 元素（可能是后代元素），使用它
			playerElement = kplayerElements[0]
		} else if (kplayerElements.length > 1) {
			// 如果有多个 .kplayer 元素，尝试找到最接近根的那个
			// 通常播放器的根元素是直接子元素或第一层后代
			const rootKplayer = kplayerElements.find((el) => {
				// 检查是否是直接子元素，或者父元素是 oldContainer
				return (
					el.parentElement === oldContainer ||
					(el.parentElement && el.parentElement.parentElement === oldContainer)
				)
			})
			playerElement = rootKplayer || kplayerElements[0]
			console.warn(
				'[PlayerPool] Multiple .kplayer elements found, using:',
				rootKplayer ? 'root one' : 'first one'
			)
		} else {
			// 如果没有 .kplayer 元素，说明播放器的 DOM 可能已经被移除或结构不同
			// 这种情况下，我们不能迁移，需要重新创建播放器
			console.error('[PlayerPool] No .kplayer element found in old container, cannot migrate')
			console.error(
				'[PlayerPool] Old container children:',
				Array.from(oldContainer.children).map((c) => ({
					tag: c.tagName,
					class: c.className,
					children: c.children.length
				}))
			)
			// 不设置 playerElement，让后续逻辑处理
			playerElement = null
		}

		if (playerElement && newContainer) {
			// 先清空新容器，确保没有残留元素
			while (newContainer.firstChild) {
				newContainer.removeChild(newContainer.firstChild)
			}

			// 从旧容器中移除播放器元素（如果还在的话）
			// 重要：只移除当前播放器的元素，不要清空整个容器
			if (playerElement.parentNode === oldContainer) {
				oldContainer.removeChild(playerElement)
			} else if (playerElement.parentNode) {
				// 如果元素在其他父节点中，也从那里移除
				playerElement.parentNode.removeChild(playerElement)
			}

			// 移动播放器元素到新容器
			newContainer.appendChild(playerElement)
		} else {
			console.warn('[PlayerPool] migratePlayer: Missing playerElement or newContainer', {
				hasPlayerElement: !!playerElement,
				hasNewContainer: !!newContainer,
				oldContainerChildren: oldContainer.children.length
			})
			// 如果找不到播放器元素，说明播放器的 DOM 已经被移除或结构不同
			// 这种情况下，抛出错误，让调用方重新创建播放器
			// 清理旧容器
			while (oldContainer.firstChild) {
				oldContainer.removeChild(oldContainer.firstChild)
			}
			// 清理容器引用
			this.containers.delete(key)
			// 移除迁移标记
			this.migratingPlayers.delete(key)
			// 抛出错误，让 getOrCreatePlayer 重新创建播放器
			throw new Error(
				`Player element not found for ${ownerId ?? 'global'}::${videoId}, DOM may have been removed`
			)
		}

		// 更新容器引用（在迁移完成后立即更新，防止并发调用重复迁移）
		this.containers.set(key, newContainer)
		const config = this.playerConfigs.get(key)
		if (config) {
			config.container = newContainer
		}
		// 移除迁移标记（在容器引用更新之后）
		this.migratingPlayers.delete(key)

		// 移除迁移标记
		this.migratingPlayers.delete(key)

		// 更新播放器尺寸以适应新容器
		// 确保播放器元素填满新容器
		if (playerElement && 'style' in playerElement) {
			;(playerElement as HTMLElement).style.width = '100%'
			;(playerElement as HTMLElement).style.height = '100%'
		}

		// 触发 resize 事件，让播放器重新计算尺寸
		// 等待 DOM 更新
		await new Promise((resolve) => setTimeout(resolve, TIMING.PLAYER_RESIZE_DELAY))

		// 如果播放器有 resize 方法，调用它
		if ('resize' in player && typeof player.resize === 'function') {
			try {
				player.resize()
			} catch (e) {
				logger.warn(`Failed to resize player:`, e)
			}
		}

		// 恢复播放状态
		if (currentTime > 0 && 'seek' in player && typeof player.seek === 'function') {
			try {
				await player.seek(currentTime)
			} catch (e) {
				logger.warn(`Failed to seek to ${currentTime}:`, e)
			}
		}
	}

	private async getCurrentTime(player: Player): Promise<number> {
		// 尝试从播放器对象获取
		if ('currentTime' in player && typeof player.currentTime === 'number') {
			return player.currentTime
		}
		// 通过 video 元素获取
		// 找到对应的容器
		let container: HTMLElement | null = null
		for (const [videoId, c] of this.containers.entries()) {
			if (this.cache.get(videoId) === player) {
				container = c
				break
			}
		}
		// 如果找不到，尝试从播放器的 getRootElement 方法获取（VodPlayerEmpty）
		if (!container && 'getRootElement' in player && typeof player.getRootElement === 'function') {
			try {
				const c = player.getRootElement()
				if (c instanceof HTMLElement) {
					container = c
				}
			} catch (e) {
				// 忽略错误
			}
		}
		if (container) {
			const videoElement = container.querySelector('video') as HTMLVideoElement | null
			return videoElement?.currentTime ?? 0
		}
		return 0
	}

	destroyPlayer(videoId: string, ownerId?: string): void {
		const key = makeKey(ownerId, videoId)
		const player = this.cache.get(key)
		if (player) {
			logger.debug(`Destroying player: ${videoId}`)
			try {
				player.destroy()
			} catch (e) {
				logger.warn(`Error destroying player ${videoId}:`, e)
			}
			this.cache.delete(key)
			this.playerConfigs.delete(key)
			this.containers.delete(key)
		}
	}

	destroyAll(): void {
		logger.debug('Destroying all players')
		const keys = Array.from(this.containers.keys())
		keys.forEach((key) => {
			const { videoId, ownerId } = parseKey(key)
			this.destroyPlayer(videoId, ownerId)
		})
	}

	cleanupUnused(maxSize?: number): void {
		if (maxSize !== undefined) {
			this.cache.resize(maxSize)
		}
	}
}

// 全局单例
export const playerPool = new PlayerPoolImpl(10)
