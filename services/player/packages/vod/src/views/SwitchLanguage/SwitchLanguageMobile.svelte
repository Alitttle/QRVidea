<script lang="ts">
	import MobilePopup from '@/components/player-popup/mobile-popup.svelte'
	import type VodPlayerCore from '@/core/vod-player-core'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'
	import ControlButton from '@/control/common/control-button.svelte'
	import { usePlayerSize } from '@/hooks/use-player/use-player-size'
	import PlayerIcon from '@/components/icon/player-icon.svelte'
	import { get } from 'svelte/store'

	export let core: VodPlayerCore

	const { currentLanguage, languageTracks, isEmbed, playerCore } = core.store

	const playerOptions = get(playerCore).core.playerOptions

	function switchLanguage(language: string) {
		if (language === $currentLanguage) {
			return
		}
		core.switchLanguage(language)
		hide()
	}

	export let popupVisible = false

	function show() {
		popupVisible = true
	}

	function hide() {
		popupVisible = false
	}

	const { isMobileMini } = usePlayerSize(core)
	const { appendBottomRightPendant, appendControlSuffix } = useAppendPlayer(core)

	// 挂件区
	const rootElem = core.getRootElement()
	let buttonRef: HTMLDivElement
	$: if ($languageTracks.length && buttonRef) {
		appendBottomRightPendant(buttonRef)
		rootElem.setAttribute('data-switch-language', 'true')
	} else {
		rootElem.removeAttribute('data-switch-language')
	}

	// 控制栏区
	let controlButtonRef: ControlButton
	$: if (controlButtonRef) {
		appendControlSuffix(controlButtonRef)
	}
</script>

{#if playerOptions.needSwitchLanguageButton !== false && $languageTracks.length}
	{#if $isMobileMini || $isEmbed}
		<!-- 控制栏 -->
		<ControlButton
			buttonClass="kwplayer-control-switch-language-mobile"
			icon="yuyan"
			bind:this={controlButtonRef}
			on:click-button={show}
		/>
	{:else}
		<!-- 挂件区 -->
		<div class="kwplayer-switch-language-mobile" bind:this={buttonRef} on:click={show}>
			<PlayerIcon icon="yuyan" />
			<span>Language</span>
		</div>
	{/if}

	<MobilePopup title="Language" vodPlayer={core} bind:visible={popupVisible}>
		<div class="kwplayer-switch-language-mobile__popup__body__list">
			{#each $languageTracks as item (item.language)}
				<div
					class="kwplayer-switch-language-mobile__popup__item"
					class:kwplayer-switch-language-mobile__popup__item--active={item.language ===
						$currentLanguage}
					on:click={() => switchLanguage(item.language)}
				>
					{item.language}
				</div>
			{/each}
		</div>
	</MobilePopup>
{/if}

<style global lang="scss">
	@include set-control-padding-right('data-switch-language');

	.kwplayer-control-switch-language-mobile {
		order: 500;
	}

	.kwplayer-switch-language-mobile {
		width: 48px;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-direction: column;
		color: #fff;
		cursor: default;
		order: 400;

		.kplayer__icon {
			font-size: 32px;
		}

		span {
			font-size: 10px;
			margin-top: 8px;
		}
	}

	.kwplayer-switch-language-mobile__popup__body__list {
		padding: 12px 16px 36px;
	}
	.kwplayer-switch-language-mobile__popup__item {
		height: 56px;
		line-height: 56px;
		text-align: center;
		border-radius: 8px;
		background: #fff;
		color: #100146;
		font-size: 16px;
		border: 1px solid transparent;

		& + & {
			margin-top: 8px;
		}

		&.kwplayer-switch-language-mobile__popup__item--active {
			background: rgba(92, 0, 203, 0.04);
			color: #5c00cb;
			border: 1px solid #5c00cb;
		}
	}
</style>
