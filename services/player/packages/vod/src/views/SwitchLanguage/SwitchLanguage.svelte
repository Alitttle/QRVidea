<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'
	import PlayerIcon from '@/components/icon/player-icon.svelte'
	import { get } from 'svelte/store'

	export let core: VodPlayerCore

	const { currentLanguage, languageTracks, playerCore } = core.store

	const playerOptions = get(playerCore).core.playerOptions

	function switchLanguage(language: string) {
		if (language === $currentLanguage) {
			return
		}
		core.switchLanguage(language)
	}

	let wrapRef: HTMLDivElement

	const { appendControlSuffix } = useAppendPlayer(core)

	$: if ($languageTracks.length && wrapRef) {
		appendControlSuffix(wrapRef)
	}
</script>

{#if playerOptions.needSwitchLanguageButton !== false && $languageTracks.length}
	<div class="kwplayer-control__button kwplayer-switch-language" bind:this={wrapRef}>
		<PlayerIcon icon="yuyan" />

		<div class="kwplayer-switch-language__popover" on:wheel|stopPropagation>
			{#each $languageTracks as item (item.language)}
				<div
					class="kwplayer-switch-language__popover__item"
					class:kwplayer-switch-language__popover__item--active={item.language === $currentLanguage}
					on:click={() => switchLanguage(item.language)}
				>
					{item.language}
				</div>
			{/each}
		</div>
	</div>
{/if}

<style lang="scss">
	.kwplayer-switch-language {
		text-align: center;
		font-size: 14px;
		height: 100%;
		display: flex;
		color: #fff;
		cursor: pointer;
		position: relative;
		align-items: center;
		justify-content: center;
		order: 500;

		&:hover {
			.kwplayer-switch-language__popover {
				display: block;
			}
		}
	}
	.kwplayer-switch-language__popover {
		width: 134px;
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		background: #fff;
		border-radius: 8px;
		bottom: 100%;
		color: #100146;
		text-align: center;
		padding: 12px 0;
		max-height: 244px;
		overflow-y: auto;
		display: none;
	}
	.kwplayer-switch-language__popover__item {
		height: 44px;
		line-height: 44px;
	}
	.kwplayer-switch-language__popover__item--active {
		color: #5c00cb;
	}
</style>
