import { resolveLayoutIsMobile } from '@/core/layout-mode'
import { isMobile } from '@packages/utils/js'
import { get } from 'svelte/store'
import type VodPlayerCore from './vod-player-core'

/**
 * 容器宽度 / forceMobile → Vod store.layoutIsMobile（唯一写入）。
 * KPlayer store 只做镜像，给 App 读。
 */
export class LayoutSync {
	private observer?: ResizeObserver
	private timer?: ReturnType<typeof setTimeout>
	private unsubMirror?: () => void

	setForceMobile(core: VodPlayerCore, value?: boolean) {
		if (core.playerOptions) {
			if (value === undefined) {
				delete core.playerOptions.forceMobile
			} else {
				core.playerOptions.forceMobile = value
			}
		}
		if (core.player) {
			if (value === undefined) {
				delete core.player.core.playerOptions.forceMobile
			} else {
				core.player.core.playerOptions.forceMobile = value
			}
		}
		this.apply(core)
	}

	bindMirror(core: VodPlayerCore) {
		if (this.unsubMirror || !core.player) {
			return
		}
		this.unsubMirror = core.store.layoutIsMobile.subscribe((value) => {
			if (!core.isDestroyed()) {
				core.player?.store.layoutIsMobile.set(value)
			}
		})
	}

	setupObserver(core: VodPlayerCore) {
		this.bindMirror(core)
		const rootElem = core.player?.getRootElement()
		if (this.observer || !rootElem) {
			return
		}
		this.observer = new ResizeObserver(() => {
			if (core.isDestroyed()) {
				return
			}
			const clientWidth = rootElem.clientWidth
			const clientHeight = rootElem.clientHeight
			core.store.rootWidth.set(clientWidth)
			core.store.rootHeight.set(clientHeight)
			// 高或宽为 0 时除法是 Infinity / NaN，不能当横竖比。沿用上一帧。
			if (clientWidth > 0 && clientHeight > 0) {
				core.store.rootProp.set(clientWidth / clientHeight)
			}
			this.schedule(core)
		})
		this.observer.observe(rootElem)
		this.apply(core)
	}

	apply(core: VodPlayerCore) {
		if (core.isDestroyed()) {
			return
		}
		const fullscreen = core.player ? get(core.player.store.isFullscreen) : false
		const popoverVisible = core.player ? get(core.player.store.popoverVisible) : false
		if (fullscreen || popoverVisible) {
			return
		}

		const root = core.player?.getRootElement() as HTMLElement | undefined
		const next = resolveLayoutIsMobile({
			forceMobile: core.playerOptions?.forceMobile,
			containerWidth: root?.clientWidth,
			uaIsMobile: isMobile
		})
		if (get(core.store.layoutIsMobile) === next) {
			return
		}
		core.store.layoutIsMobile.set(next)
	}

	destroy() {
		if (this.timer) {
			clearTimeout(this.timer)
			this.timer = undefined
		}
		this.unsubMirror?.()
		this.unsubMirror = undefined
		this.observer?.disconnect()
		this.observer = undefined
	}

	private schedule(core: VodPlayerCore) {
		if (this.timer) {
			clearTimeout(this.timer)
		}
		this.timer = setTimeout(() => {
			this.timer = undefined
			if (!core.isDestroyed()) {
				this.apply(core)
			}
		}, 150)
	}
}
