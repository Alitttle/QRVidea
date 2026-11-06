import type VodPlayerCore from '@/core/vod-player-core'
import { onDestroy, onMount } from 'svelte'

export const useRootResizeObserver = (
	vodPlayer: VodPlayerCore,
	resizeCallback: (data: { width: number; height: number }) => unknown,
	options: {
		/** mount 时调用 */
		mountCall?: boolean
	} = {}
) => {
	const { mountCall = true } = options

	function toCallback() {
		const rootElem = vodPlayer.getRootElement()!
		resizeCallback({
			width: rootElem.clientWidth,
			height: rootElem.clientHeight
		})
	}

	const observer = new ResizeObserver(toCallback)

	onMount(() => {
		if (mountCall) {
			toCallback()
		}

		const videoContainer = vodPlayer.getRootElement()
		observer.observe(videoContainer)
	})

	onDestroy(() => {
		observer.disconnect()
	})
}
