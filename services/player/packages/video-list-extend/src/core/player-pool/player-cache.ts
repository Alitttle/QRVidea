/**
 * LRU 缓存实现
 * 用于管理播放器实例，自动清理最久未使用的播放器
 */
export class LRUCache<T> {
	private cache = new Map<string, T>()
	private maxSize: number
	private onEvict?: (value: T, key: string) => void

	constructor(maxSize: number, onEvict?: (value: T, key: string) => void) {
		this.maxSize = maxSize
		this.onEvict = onEvict
	}

	get(key: string): T | null {
		const value = this.cache.get(key)
		if (value !== undefined) {
			// 移动到末尾（最近使用）
			this.cache.delete(key)
			this.cache.set(key, value)
			return value
		}
		return null
	}

	set(key: string, value: T): void {
		if (this.cache.has(key)) {
			// 更新现有值
			this.cache.delete(key)
		} else if (this.cache.size >= this.maxSize) {
			// 删除最旧的项（第一个）
			const firstKey = this.cache.keys().next().value
			if (firstKey) {
				const oldValue = this.cache.get(firstKey)
				this.cache.delete(firstKey)
				if (oldValue && this.onEvict) {
					this.onEvict(oldValue, firstKey)
				}
			}
		}
		this.cache.set(key, value)
	}

	delete(key: string): boolean {
		return this.cache.delete(key)
	}

	forEach(callback: (value: T, key: string) => void): void {
		this.cache.forEach(callback)
	}

	resize(newSize: number): void {
		this.maxSize = newSize
		while (this.cache.size > newSize) {
			const firstKey = this.cache.keys().next().value
			if (firstKey) {
				const value = this.cache.get(firstKey)
				this.cache.delete(firstKey)
				if (value && this.onEvict) {
					this.onEvict(value, firstKey)
				}
			}
		}
	}

	get size(): number {
		return this.cache.size
	}

	clear(): void {
		if (this.onEvict) {
			this.cache.forEach((value, key) => {
				this.onEvict!(value, key)
			})
		}
		this.cache.clear()
	}
}

