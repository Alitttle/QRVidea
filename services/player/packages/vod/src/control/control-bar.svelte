<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import { useControl } from './hooks/use-control'
	import PcVolumn from './pc-control/pc-volumn.svelte'
	import ControlPlayback from './control-playback.svelte'
	import { useControlElem } from './hooks/use-control-elem'
	import { ControlElement } from './types'
	import { get } from 'svelte/store'
	import { onMount } from 'svelte'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'
	import { useWritableSubscribe } from '@/hooks/use-svelte'
	import { usePlayerSize } from '@/hooks/use-player/use-player-size'
	import { isMobile } from '@packages/utils/js'

	export let vodPlayer: VodPlayerCore

	const { layoutIsMobile, controlBarLocked, controlBarShow, vipInfo } = vodPlayer.store
	const { isFullscreen, popoverPlay } = vodPlayer.player!.store
	const { controlRef, togglePlay } = useControl(vodPlayer)
	const { canRenderElem } = useControlElem(vodPlayer)
	const { appendRootWrap, removeRootWrap } = useAppendPlayer(vodPlayer)
	const { isMobileMini } = usePlayerSize(vodPlayer)

	/** 默认展示；显式传 false 时隐藏（私有化观看页） */
	const showPoweredBy = vodPlayer.playerOptions?.showPoweredBy !== false

	let pendantRef: HTMLDivElement
	let pendantContentRef: HTMLDivElement

	function checkPendantAppend() {
		if (!pendantContentRef || !pendantRef) {
			return
		}
		if (get(popoverPlay)) {
			if (pendantContentRef.classList.contains('kwplayer-append-root-wrap')) {
				removeRootWrap(pendantContentRef)
			}
			if (pendantContentRef.parentNode !== pendantRef) {
				pendantRef.append(pendantContentRef)
			}
			return
		}
		if (get(isMobileMini)) {
			appendRootWrap(pendantContentRef)
		} else {
			removeRootWrap(pendantContentRef)
			pendantRef.append(pendantContentRef)
		}
	}

	useWritableSubscribe(isMobileMini, checkPendantAppend)
	useWritableSubscribe(popoverPlay, checkPendantAppend)
	$: if (pendantRef) {
		checkPendantAppend()
	}
	onMount(() => {
		checkPendantAppend()
	})

	function handleTopClick() {
		controlBarShow.set(!get(controlBarShow))
	}
</script>

<div
	class="kwplayer-control"
	class:kwplayer-control--pc={!$layoutIsMobile}
	class:kwplayer-control--mobile={$layoutIsMobile}
	class:kwplayer-control--locked={$controlBarLocked}
	class:kwplayer-control--fullscreen={$isFullscreen}
	on:click|stopPropagation
	on:mousedown|stopPropagation
	on:mousemove|stopPropagation
	on:mouseleave|stopPropagation
	on:mouseup|stopPropagation
	bind:this={$controlRef}
>
	<div class="kwplayer-control__mask"></div>
	<div
		class="kwplayer-control__top"
		on:click|stopPropagation={$layoutIsMobile ? handleTopClick : undefined}
	></div>
	<div
		class="kwplayer-control__pendant"
		class:kwplayer-control__pendant--mobile={$layoutIsMobile}
		bind:this={pendantRef}
	>
		<div class="kwplayer-control__pendant__content" bind:this={pendantContentRef}></div>
	</div>

	<ControlPlayback
		vodPlayer={vodPlayer}
		sliderDotInteractive={!$layoutIsMobile}
		hotAreaSize={$layoutIsMobile ? 12 : undefined}
		forceShow={$layoutIsMobile ? $isFullscreen : undefined}
		togglePlay={togglePlay}
	>
		<svelte:fragment slot="right">
			{#if !$layoutIsMobile && canRenderElem(ControlElement.Volume)}
				<PcVolumn vodPlayer={vodPlayer} />
			{/if}
		</svelte:fragment>
	</ControlPlayback>

	{#if showPoweredBy && $layoutIsMobile && isMobile && $vipInfo && (!$vipInfo.isVip || $vipInfo.type === 'Free')}
		<div class="kwplayer-powered-by">
			Powered by
			<a href="https://www.cuplayer.com/" target="_blank" rel="noopener noreferrer">
				<span class="kwplayer-powered-brand">QRVeo</span>
			</a>
		</div>
	{/if}
</div>

<style global lang="scss">
	.kwplayer-control--pc {
		.kwplayer-control__mask {
			position: absolute;
			bottom: 0;
			left: 0;
			z-index: -1;
			width: 100%;
			height: var(--kw-control-height-pc, 120px);
			pointer-events: none;
			background: linear-gradient(to bottom, transparent, rgb(0 0 0 / 30%));
			transition: opacity 0.2s ease-out;
		}

		.kwplayer-control__top {
			padding: 0 24px;
		}

		.kwplayer-control__progress {
			margin: 12px 24px 0;
		}

		.kwplayer-control__bottom {
			height: 48px;
			box-sizing: border-box;
			display: flex;
			justify-content: space-between;
			align-items: center;
			margin: 0 24px;
		}

		.kwplayer-control__bottom__left {
			display: flex;
			align-items: center;
			height: 100%;
		}

		.kwplayer-control__bottom__right {
			display: flex;
			flex-direction: row-reverse;
			align-items: center;
			height: 100%;
		}

		.kwplayer-control__button {
			position: relative;
			width: 36px;
			height: 100%;
			color: #fff;
			display: flex;
			align-items: center;
			justify-content: center;
			margin-left: 8px;
			cursor: pointer;

			.kplayer__icon {
				font-size: 24px;
			}
		}

		.kwplayer-control__play-icon {
			margin-left: -8px;
		}

		.kwplayer-control__time {
			color: #fff;
			font-size: 14px;
			white-space: nowrap;
			margin-left: 12px;
		}
	}

	.kwplayer-control--mobile {
		.kwplayer-control__mask {
			position: absolute;
			bottom: 0;
			left: 0;
			z-index: -1;
			width: 100%;
			height: 82px;
			padding-bottom: constant(safe-area-inset-bottom);
			padding-bottom: env(safe-area-inset-bottom);
			pointer-events: none;
			background: linear-gradient(to bottom, transparent, rgb(0 0 0 / 30%));
			transition: opacity 0.2s ease-out;
		}

		.kwplayer-control__top {
			padding: 0 24px;
		}

		.kwplayer-control__progress {
			padding: 0 24px;
			margin-top: 12px;
		}

		.kwplayer-control__bottom {
			padding: 0 24px;
			display: flex;
			align-items: center;
			height: 48px;
		}

		.kwplayer-control__bottom__left {
			display: flex;
			align-items: center;
			height: 100%;
			margin-left: -4px;
		}

		.kwplayer-control__bottom__right {
			display: flex;
			flex-direction: row-reverse;
			align-items: center;
			height: 100%;
			margin-left: auto;
			margin-right: -4px;
		}

		.kwplayer-control__button {
			position: relative;
			width: 24px;
			height: 24px;
			color: #fff;
			display: flex;
			align-items: center;
			justify-content: center;
			margin-left: 16px;
			cursor: pointer;

			.kplayer__icon {
				font-size: 24px !important;
			}
		}

		.kwplayer-control__play-icon {
			margin-left: 0;
			margin-right: 8px;
		}

		.kwplayer-control__time {
			color: #fff;
			font-size: 14px;
			white-space: nowrap;
		}
	}

	.kwplayer-control__pendant__content.kwplayer-append-root-wrap {
		position: relative;
		bottom: initial;
		right: initial;
		flex-direction: row;
		justify-content: flex-start;
		padding: 12px 0 12px 20px;

		& > div {
			margin-top: 0;
			margin-right: 16px;
			width: 32px;
			height: 32px;
		}
	}

	.kwplayer-powered-by {
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 12px;
		color: #fff;
		margin-top: 4px;
		margin-bottom: 8px;
		font-family:
			system-ui,
			-apple-system,
			BlinkMacSystemFont,
			'Segoe UI',
			Roboto,
			Oxygen,
			Ubuntu,
			Cantarell,
			'Open Sans',
			'Helvetica Neue',
			sans-serif !important;
	}
	.kwplayer-powered-brand {
		margin-left: 4px;
		font-size: 13px;
		font-weight: 600;
		line-height: 17px;
		vertical-align: middle;
	}
</style>
