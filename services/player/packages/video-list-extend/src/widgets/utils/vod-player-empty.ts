import type { VodPlayerOptions } from '@/types'

/**
 * 空播放器类 - 用于占位模式，不创建真实播放器
 * 实现与 VodPlayer 相同的基本接口，但只显示纯色背景
 */
export class VodPlayerEmpty {
	private container: HTMLElement
	private placeholderDiv: HTMLElement | null = null
	private _muted: boolean = false
	private _paused: boolean = true
	private eventHandlers: Map<string, Set<(...args: any[]) => void>> = new Map()
	private destroyed: boolean = false

	constructor(
		domNode: string | Element,
		options?: VodPlayerOptions,
		callback?: (event: VodPlayerEmpty) => void
	) {
		// 获取容器元素
		if (typeof domNode === 'string') {
			const el = document.querySelector(domNode)
			if (!el || !(el instanceof HTMLElement)) {
				throw new Error(`找不到元素: ${domNode}`)
			}
			this.container = el
		} else {
			if (!(domNode instanceof HTMLElement)) {
				throw new Error('容器必须是 HTMLElement')
			}
			this.container = domNode
		}

		// 创建占位背景
		this.createPlaceholder()

		// 设置初始状态
		if (options?.muted !== undefined) {
			this._muted = options.muted
		}
		if (options?.autoplay) {
			this._paused = false
		}

		// 调用回调
		if (callback) {
			// 使用 setTimeout 模拟异步初始化
			setTimeout(() => {
				if (!this.destroyed) {
					callback(this)
				}
			}, 0)
		}
	}

	private createPlaceholder() {
		// 清空容器
		this.container.innerHTML = ''

		// 确保容器有基本样式
		if (!this.container.style.position || this.container.style.position === 'static') {
			this.container.style.position = 'relative'
		}
		if (!this.container.style.width || this.container.style.width === '') {
			this.container.style.width = '100%'
		}
		if (!this.container.style.height || this.container.style.height === '') {
			this.container.style.height = '100%'
		}

		// 创建占位 div
		this.placeholderDiv = document.createElement('div')
		this.placeholderDiv.style.width = '100%'
		this.placeholderDiv.style.height = '100%'
		this.placeholderDiv.style.backgroundColor = 'rgba(159, 155, 181)'
		this.placeholderDiv.style.borderRadius = '8px'
		this.placeholderDiv.style.position = 'absolute'
		this.placeholderDiv.style.top = '0'
		this.placeholderDiv.style.left = '0'
		this.placeholderDiv.style.overflow = 'hidden'
		this.placeholderDiv.style.boxSizing = 'border-box'

		this.container.appendChild(this.placeholderDiv)
	}

	// 事件系统
	on(event: string, handler: (...args: any[]) => void): void {
		if (this.destroyed) return
		if (!this.eventHandlers.has(event)) {
			this.eventHandlers.set(event, new Set())
		}
		this.eventHandlers.get(event)!.add(handler)
	}

	off(event: string, handler?: (...args: any[]) => void): void {
		if (!this.eventHandlers.has(event)) return
		if (handler) {
			this.eventHandlers.get(event)!.delete(handler)
		} else {
			this.eventHandlers.get(event)!.clear()
		}
	}

	private emit(event: string, data?: any): void {
		if (!this.eventHandlers.has(event)) return
		this.eventHandlers.get(event)!.forEach((handler) => {
			try {
				handler(data)
			} catch (error) {
				console.error(`事件回调执行失败 [${event}]:`, error)
			}
		})
	}

	// 播放器方法
	play(): void {
		if (this.destroyed) return
		if (this._paused) {
			this._paused = false
			this.emit('play')
		}
	}

	pause(): void {
		if (this.destroyed) return
		if (!this._paused) {
			this._paused = true
			this.emit('pause')
		}
	}

	destroy(): void {
		if (this.destroyed) return
		this.destroyed = true

		// 清理事件监听
		this.eventHandlers.clear()

		// 清理 DOM
		if (this.placeholderDiv && this.placeholderDiv.parentNode) {
			this.placeholderDiv.parentNode.removeChild(this.placeholderDiv)
		}
		this.placeholderDiv = null
		this.container.innerHTML = ''

		// 清理内联样式（恢复容器的原始样式，避免影响后续的真实播放器）
		this.container.style.position = ''
		this.container.style.width = ''
		this.container.style.height = ''
	}

	// 属性
	get muted(): boolean {
		return this._muted
	}

	set muted(value: boolean) {
		this._muted = value
	}

	get paused(): boolean {
		return this._paused
	}

	get autoplay(): boolean {
		return !this._paused
	}

	set autoplay(value: boolean) {
		if (value) {
			this.play()
		} else {
			this.pause()
		}
	}

	// 其他可能用到的属性（返回默认值）
	get duration(): number {
		return 0
	}

	get currentTime(): number {
		return 0
	}

	set currentTime(value: number) {
		// 空实现
	}

	get volume(): number {
		return 1
	}

	set volume(value: number) {
		// 空实现
	}

	getRootElement(): HTMLElement {
		return this.container
	}

	getVideoElement(): HTMLVideoElement | null {
		return null
	}
}
