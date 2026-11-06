<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import type { VideoInfoPlugin } from '../video-info'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'

	export let vodPlayer: VodPlayerCore
	export let plugin: VideoInfoPlugin
	export let inline: boolean = false

	const { appendControlTopSection } = useAppendPlayer(vodPlayer)

	const { showMore, moreBtnPosition, isDescriptionExpanded } = plugin.store

	let moreRef: HTMLButtonElement

	// 渲染条件：只要 showMore 为 true 就显示
	$: shouldRender = $showMore

	// 仅非 inline 模式时，插入到顶部区域
	$: if (shouldRender && !inline && moreRef) {
		appendControlTopSection(moreRef)
	}

	$: order = $moreBtnPosition === 'after-title' ? 301 : 201

	function onClickMore(event: Event) {
		event.stopPropagation()

		// 优先 More 按钮回调
		if (vodPlayer.playerOptions?.clickMoreCallback) {
			vodPlayer.playerOptions.clickMoreCallback()
			return
		}

		// 默认行为：切换描述展开
		isDescriptionExpanded.set(!$isDescriptionExpanded)
	}
</script>

{#if shouldRender}
	<button
		type="button"
		class="kwplayer-video-more {inline ? '' : 'kwplayer-control__top-item'} {$$props.class
			? $$props.class
			: ''}"
		bind:this={moreRef}
		style={!inline ? `order: ${order};` : ''}
		on:click={onClickMore}
	>
		{$isDescriptionExpanded ? 'Hide' : 'More'}
	</button>
{/if}

<style global lang="scss">
	.kwplayer-video-more {
		align-items: center;
		border: none;
		cursor: pointer;
		line-height: 22px;
		flex-shrink: 0;
		height: 22px;
		border-radius: 4px;
		background: rgba(#fff, 0.15);
		color: rgba(#fff, 0.9);
		user-select: none;
		box-sizing: border-box;
		min-width: 44px;
		text-align: center;
	}
</style>
