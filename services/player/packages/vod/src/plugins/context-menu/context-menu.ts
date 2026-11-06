import Plugin from '@/core/plugins/plugin'
import type VodPlayerCore from '@/core/vod-player-core'
import ContextMenuSvelte from './context-menu.svelte'

export class ContextMenuPlugin extends Plugin {
	static name = 'context-menu'

	private view?: ContextMenuSvelte

	public install(vodPlayer: VodPlayerCore): void {
		this.view = new ContextMenuSvelte({
			target: document.body,
			props: { vodPlayer }
		})
	}

	public remove(): void {
		this.view?.$destroy()
		this.view = undefined
	}
}
