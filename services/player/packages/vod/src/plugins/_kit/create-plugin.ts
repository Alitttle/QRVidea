import Plugin from '@/core/plugins/plugin'
import type VodPlayerCore from '@/core/vod-player-core'

/** 装了一个 Svelte 视图的插件：remove 时统一 $destroy。 */
export abstract class MountedSveltePlugin extends Plugin {
	protected view?: { $destroy: () => void }
	protected host?: VodPlayerCore

	protected bindHost(player: VodPlayerCore) {
		this.host = player
	}

	protected mountView(view: { $destroy: () => void }) {
		this.view = view
	}

	protected ensureView(factory: () => { $destroy: () => void }) {
		if (!this.view && this.host) {
			this.mountView(factory())
		}
	}

	public remove(): void {
		this.view?.$destroy()
		this.view = undefined
		this.host = undefined
	}
}
