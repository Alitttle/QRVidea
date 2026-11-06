<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import { formatSeconds } from '@/common/utils/utils'
	import SliderBar from '@/components/slider-bar/slider-bar.svelte'
	import ControlButton from './common/control-button.svelte'
	import { useControlElem } from './hooks/use-control-elem'
	import { usePlayProgress } from './hooks/use-control'
	import { ControlElement } from './types'

	export let vodPlayer: VodPlayerCore
	export let sliderDotInteractive = false
	export let hotAreaSize: number | undefined = undefined
	export let forceShow = false

	const { isPaused, currentTime, duration } = vodPlayer.player!.store
	const { canRenderElem } = useControlElem(vodPlayer)
	const { progressValue, progressHoverValue, onProgressDragEnd } = usePlayProgress(vodPlayer)
	export let togglePlay: () => void
</script>

{#if canRenderElem(ControlElement.Progress) || forceShow}
	<div class="kwplayer-control__progress">
		<SliderBar
			max={$duration}
			sliderDotInteractive={sliderDotInteractive}
			hotAreaSize={hotAreaSize}
			bind:value={$progressValue}
			bind:trackHoverValue={$progressHoverValue}
			on:drag-end={onProgressDragEnd}
		/>
	</div>
{/if}

<div class="kwplayer-control__bottom">
	<div class="kwplayer-control__bottom__left">
		{#if canRenderElem(ControlElement.Play) || forceShow}
			<ControlButton
				buttonClass="kwplayer-control__play-icon"
				icon={$isPaused ? 'play' : 'pause'}
				on:click-button={togglePlay}
			/>
		{/if}

		{#if canRenderElem(ControlElement.CurrentTime) || forceShow}
			<div class="kwplayer-control__time">
				<span>{formatSeconds($currentTime)}</span>
				<span class="kwplayer-control__time__divide">/</span>
				<span>{formatSeconds($duration)}</span>
			</div>
		{/if}
	</div>

	<div class="kwplayer-control__bottom__right">
		<slot name="right" />
	</div>
</div>
