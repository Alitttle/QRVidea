<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import PlayerIcon from '@/components/icon/player-icon.svelte'
	import { usePlayerComputed } from '@/hooks/use-player/use-player-computed'
	import { useRootResizeObserver } from '@/hooks/use-player/use-resize-observer'
	import { onDestroy, onMount } from 'svelte'
	import { toggleWebPageFullscreen } from '@/plugins/anti-record/webpage-fullscreen'

	export let vodPlayer: VodPlayerCore

	const { isFullscreen } = vodPlayer.player!.store
	const { rootProp, resultionProp } = vodPlayer.store

	const { computedResultionBottomDistance } = usePlayerComputed(vodPlayer)
	let renderTop: number | undefined

	function computedPosition() {
		if ($rootProp > 1 || $resultionProp < 1) {
			renderTop = undefined
			return
		}

		const top = computedResultionBottomDistance()
		renderTop = top + 18
	}

	useRootResizeObserver(vodPlayer, () => {
		computedPosition()
	})

	async function onClick(event: Event) {
		event.stopPropagation()
		if (vodPlayer.playerOptions?.webPageFullScreen) {
			toggleWebPageFullscreen(vodPlayer.getRootElement(), (value) => {
				vodPlayer.player!.store.isFullscreen.set(value)
			})
			return
		}
		await vodPlayer.player!.requestFullscreen()

		try {
			await (screen.orientation as any).lock('landscape')
		} catch (error) {
			const e = error as Error
			console.error('Orientation lock failed:', error, e.message)
			setTimeout(() => {
				if (!document.fullscreenElement) {
					return
				}
				const rootElem = vodPlayer.getRootElement()
				if (rootElem.clientWidth < rootElem.clientHeight) {
					vodPlayer.player!.showToast({
						content: 'Please rotate your phone for fullscreen viewing.'
					})
				}
			}, 1000)
		}
	}

	function onFullscreenChange() {
		if (!document.fullscreenElement) {
			try {
				screen.orientation.unlock()
			} catch (error) {
				const e = error as Error
				console.error('Orientation unlock failed:', error, e.message)
			}
		}
	}

	onMount(() => {
		computedPosition()
		document.addEventListener('fullscreenchange', onFullscreenChange)
	})

	onDestroy(() => {
		document.removeEventListener('fullscreenchange', onFullscreenChange)
	})
</script>

{#if vodPlayer.playerOptions?.needFullscreenButton !== false && renderTop && !$isFullscreen}
	<div class="kwplayer-video-fullscreen" style="top: {renderTop}px" on:click={onClick}>
		<PlayerIcon icon="expend" iconClass="kwplayer-video-fullscreen__icon" />
		<span class="kwplayer-video-fullscreen__text">Full screen</span>
	</div>
{/if}

<style global lang="scss">
	.kwplayer-video-fullscreen {
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		height: 32px;
		border-radius: 16px;
		border: 1px solid #ffffff45;
		display: flex;
		align-items: center;
		padding: 0 10px;
		color: #fff;
		box-sizing: border-box;
		z-index: 75;
	}
	.kwplayer-video-fullscreen__icon {
		font-size: 16px;
		display: flex;
		margin-right: 6px;
		line-height: 16px;
	}

	.kwplayer-video-fullscreen__text {
		font-size: 12px;
	}
</style>
