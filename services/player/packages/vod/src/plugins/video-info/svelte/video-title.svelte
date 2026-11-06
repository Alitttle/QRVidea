<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import type { VideoInfoPlugin } from '../video-info'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'
	import VideoMore from './video-more.svelte'
	import { tick } from 'svelte'

	export let vodPlayer: VodPlayerCore
	export let plugin: VideoInfoPlugin

	const { layoutIsMobile } = vodPlayer.store
	$: renderIsMobile = $layoutIsMobile

	const { appendControlTopSection } = useAppendPlayer(vodPlayer)

	const { showTitle, title, showMore, moreBtnPosition, isDescriptionExpanded } = plugin.store

	let titleRef: HTMLDivElement
	let titleTextRef: HTMLParagraphElement

	$: if ($showTitle && $title && titleRef) {
		console.log('appendControlTopSection', $showTitle, $title)
		appendControlTopSection(titleRef)
	}

	$: shouldAppendMoreAfterTitle = $showMore && $moreBtnPosition === 'after-title'

	// 动态检测标题是否多行，设置伪元素高度
	$: if (titleTextRef && $title) {
		// 使用 nextTick 确保DOM更新完成
		tick().then(() => {
			if (titleTextRef) {
				const lineHeight =
					parseInt(getComputedStyle(titleTextRef).lineHeight.replace('px', '')) || 0
				const scrollHeight = titleTextRef.scrollHeight || 0
				const isMultiLine = scrollHeight >= 2 * lineHeight
				const pseudoHeight = isMultiLine ? `${lineHeight + 2}px` : '0px'
				titleTextRef.style.setProperty('--pseudo-height', pseudoHeight)
			}
		})
	}
</script>

{#if $showTitle && $title}
	<div
		class="kwplayer-video-title kwplayer-control__top-item"
		class:kwplayer-video-title--mobile={renderIsMobile}
		bind:this={titleRef}
	>
		<div class="kwplayer-video-title__text" bind:this={titleTextRef}>
			{#if shouldAppendMoreAfterTitle && !$isDescriptionExpanded}
				<VideoMore class="kwplayer-video-title__more" inline={true} {vodPlayer} {plugin} />
			{/if}
			{$title}
		</div>
	</div>
{/if}

<style global lang="scss">
	.kwplayer-video-title {
		line-height: 24px;
		color: #fff;
		font-size: 18px;
		font-weight: bold;
		text-shadow: 0.5px 0.5px 1px rgba(0, 0, 0, 0.7);
		order: 300;
		letter-spacing: 1px;
		position: relative;

		.kwplayer-video-title--mobile {
			font-size: 16px;
		}

		.kwplayer-video-title__text {
			display: block;
			@include multiline-text(1);
			/* 动态调整伪元素高度 */
			&::before {
				content: '';
				float: right;
				width: 0px;
				/* 动态高度：一行时为0，多行时为26px */
				height: var(--pseudo-height, 0px);
				max-height: 26px;
			}

			.kwplayer-video-title__more {
				float: right;
				clear: both;
			}
		}
	}

	.kwplayer-video-title--mobile .kwplayer-video-title__text {
		@include multiline-text(2);
	}
</style>
