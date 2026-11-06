import type { VodPlayerOptions } from '@/core/options'
import Plugin from '@/core/plugins/plugin'
import type VodPlayerCore from '@/core/vod-player-core'
import type { VideoDetail } from '@/types/video'
import { createWidgetStore } from './store'
import WidgetSvelte from './svelte/widget.svelte'
import type { WidgetConfig } from './types'

export class WidgetPlugin extends Plugin {
	static name = 'widget'

	public store = createWidgetStore()

	private __svelte?: WidgetSvelte
	private host?: VodPlayerCore

	public install(
		vodPlayer: VodPlayerCore,
		options: VodPlayerOptions,
		videoDetail?: VideoDetail
	): void {
		this.host = vodPlayer
		let config = options.widget
		if (videoDetail?.player.widget?.length) {
			config = videoDetail.player.widget[0]
			config.isOpen = options.widget?.isOpen ?? config.isOpen
		}
		if (config) {
			this.setupConfig(config)
		}
	}

	public setupConfig(config: Partial<WidgetConfig>) {
		this.store.isOpen.set(config.isOpen ?? false)
		this.store.type.set(config.type || 'WeChat')
		this.store.title.set(config.title || '')
		this.store.linkUrl.set(config.linkUrl || '')
		this.store.qrCodeUrl.set(config.qrCodeUrl || '')
		this.store.buttonColor.set(config.buttonColor || '#2eb742')
		if (config.isOpen) {
			this.ensureSvelte()
		}
	}

	public openWidget(): void {
		this.ensureSvelte()
		if (this.__svelte && this.__svelte.open) {
			this.__svelte.open()
		}
	}

	public closeWidget(): void {
		if (this.__svelte && this.__svelte.close) {
			this.__svelte.close()
		}
	}

	public remove(): void {
		this.__svelte?.$destroy()
		this.__svelte = undefined
		this.host = undefined
	}

	private ensureSvelte() {
		if (this.__svelte || !this.host) {
			return
		}
		this.__svelte = new WidgetSvelte({
			target: this.host.getRootElement(),
			props: {
				vodPlayer: this.host,
				plugin: this
			}
		})
	}
}
