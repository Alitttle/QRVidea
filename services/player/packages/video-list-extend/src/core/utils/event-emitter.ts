import type { VideoListEventCallback, VideoListEventType } from '@/types'
import { logger } from '@/common/utils/logger'

/**
 * 事件发射器
 */
export class EventEmitter {
	private events: Map<VideoListEventType, Set<VideoListEventCallback>> = new Map()

	/**
	 * 监听事件
	 */
	on(event: VideoListEventType, callback: VideoListEventCallback): void {
		if (!this.events.has(event)) {
			this.events.set(event, new Set())
		}
		this.events.get(event)!.add(callback)
	}

	/**
	 * 移除事件监听
	 */
	off(event: VideoListEventType, callback?: VideoListEventCallback): void {
		if (!this.events.has(event)) {
			return
		}

		if (callback) {
			this.events.get(event)!.delete(callback)
		} else {
			this.events.get(event)!.clear()
		}
	}

	/**
	 * 触发事件
	 */
	emit(event: VideoListEventType, data: any): void {
		if (!this.events.has(event)) {
			return
		}

		this.events.get(event)!.forEach((callback) => {
			try {
				callback(data)
			} catch (error) {
				logger.error(`事件回调执行失败 [${event}]:`, error)
			}
		})
	}

	/**
	 * 移除所有事件监听
	 */
	removeAllListeners(): void {
		this.events.clear()
	}
}
