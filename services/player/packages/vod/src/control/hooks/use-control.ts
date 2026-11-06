import type VodPlayerCore from '@/core/vod-player-core'
import { usePlayerTrigger } from '@/hooks/use-player/use-player-trigger'
import { useResizeObserver } from '@/hooks/use-resize-observer.ts'
import { writable } from 'svelte/store'

/**
 * 播放进度 hook
 */
export const usePlayProgress = (vodPlayer: VodPlayerCore) => {
	const progressValue = writable(0)

	const { progressHoverValue } = vodPlayer.store

	let eventLock = false

	const onProgressDragEnd = (event: CustomEvent<number>) => {
		eventLock = true
		progressValue.set(event.detail)
		vodPlayer.currentTime = event.detail

		setTimeout(() => {
			eventLock = false
		}, 1000)
	}

	usePlayerTrigger(vodPlayer, {
		event: 'timeupdate',
		callback: () => {
			if (eventLock) {
				return
			}
			const currentTime = vodPlayer.currentTime
			progressValue.set(currentTime)
		}
	})

	return {
		progressValue,
		progressHoverValue,
		onProgressDragEnd
	}
}

export const useControl = (vodPlayer: VodPlayerCore) => {
	const controlRef = writable<HTMLDivElement | undefined>()

	useResizeObserver(controlRef, (data) => {
		vodPlayer.store.controlBarHeight.set(data.height)
	})

	function togglePlay() {
		if (!vodPlayer.paused) {
			vodPlayer.player!.core.emitter.emit('forwardlyPause')
		}
		vodPlayer.player!.togglePlayCommand()
	}

	return {
		controlRef,
		togglePlay
	}
}
