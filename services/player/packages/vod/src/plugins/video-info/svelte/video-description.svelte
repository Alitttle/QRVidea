<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import type { VideoInfoPlugin } from '../video-info'
	import { onMount } from 'svelte'
	import { useRootResizeObserver } from '@/hooks/use-player/use-resize-observer'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'
	import { convertNewlinesToBr } from '@/common/utils/utils'
	import VideoMore from './video-more.svelte'

	export let vodPlayer: VodPlayerCore
	export let plugin: VideoInfoPlugin

	const { layoutIsMobile } = vodPlayer.store
	$: renderIsMobile = $layoutIsMobile

	const { showDescription, description, isDescriptionExpanded, showMore, moreBtnPosition } =
		plugin.store
	let descriptionRef: HTMLDivElement
	let contentRef: HTMLDivElement

	const { appendControlTopSection } = useAppendPlayer(vodPlayer)
	$: if (
		($showDescription || $isDescriptionExpanded || $moreBtnPosition === 'after-description') &&
		descriptionRef
	) {
		appendControlTopSection(descriptionRef)
	}

	/** 当前是否多行截断 */
	let isMultiLineClamp = false

	const isSeoPage = vodPlayer.playerOptions?.isSeoPage

	function callbackClick() {
		if (vodPlayer.playerOptions?.clickMoreCallback) {
			vodPlayer.playerOptions.clickMoreCallback()
			return
		}
		// 无任何回调时，默认切换展开
		toggerExpand()
	}

	/** 切换展开状态 */
	function toggerExpand(event?: Event) {
		if (vodPlayer.playerOptions?.clickMoreCallback) {
			return
		}
		if (event) {
			event.stopPropagation()
		}
		const next = !$isDescriptionExpanded
		isDescriptionExpanded.set(next)
		if (!next) {
			computedIsMultiLineClamp()
		}
	}

	/** 计算是否过长 */
	function computedIsMultiLineClamp() {
		if (!contentRef) {
			return
		}
		setTimeout(() => {
			isMultiLineClamp = contentRef.clientHeight < contentRef.scrollHeight
		}, 10)
	}

	function handleResize() {
		if ($isDescriptionExpanded) {
			return
		}
		computedIsMultiLineClamp()
	}
	useRootResizeObserver(vodPlayer, handleResize)

	onMount(() => {
		computedIsMultiLineClamp()
	})
</script>

{#if isSeoPage}
	<div
		class="kwplayer-video-description kwplayer-video-description--seo kwplayer-control__top-item"
		bind:this={descriptionRef}
		role="button"
		tabindex="0"
		on:keydown={(e) => {
			if (e.key === 'Enter' || e.key === ' ') {
				e.preventDefault()
				callbackClick()
			}
		}}
	>
		{#if $showDescription || $isDescriptionExpanded}
			<div class="kwplayer-video-description__seo-content">
				{@html convertNewlinesToBr($description)}
			</div>
		{/if}
		{#if $showMore && $moreBtnPosition === 'after-description'}
			<VideoMore inline={true} {vodPlayer} {plugin} on:click={callbackClick} />
		{/if}
	</div>
{:else}
	<div
		class="kwplayer-video-description kwplayer-control__top-item"
		class:kwplayer-video-description--mobile={renderIsMobile}
		class:kwplayer-video-description--expand={$isDescriptionExpanded}
		class:kwplayer-video-description--multi-line={isMultiLineClamp}
		bind:this={descriptionRef}
		role="button"
		tabindex="0"
		on:keydown={(e) => {
			if (e.key === 'Enter' || e.key === ' ') {
				e.preventDefault()
				callbackClick()
			}
		}}
	>
		<div class="kwplayer-video-description__content" bind:this={contentRef}>
			{#if $showDescription || $isDescriptionExpanded}
				{@html $isDescriptionExpanded ? convertNewlinesToBr($description) : $description}
			{/if}
			{#if $showMore && $isDescriptionExpanded}
				<VideoMore inline={true} {vodPlayer} {plugin} on:click={callbackClick} />
			{/if}
		</div>
		{#if $showMore && $moreBtnPosition === 'after-description' && !$isDescriptionExpanded}
			<VideoMore inline={true} {vodPlayer} {plugin} on:click={callbackClick} />
		{/if}
	</div>
{/if}

<style lang="scss">
	.kwplayer-video-description {
		line-height: 22px;
		font-size: 14px;
		text-shadow: 0.5px 0.5px 1px rgba(0, 0, 0, 0.7);
		color: #fff;
		display: flex;
		order: 200;
	}

	.kwplayer-video-description__content {
		flex: 1;
		word-break: break-word;
		@include multiline-text(1);
	}

	.kwplayer-video-description--expand {
		display: block;
		.kwplayer-video-description__content {
			-webkit-line-clamp: initial !important;
			line-clamp: initial !important;
		}
	}

	.kwplayer-video-description.kwplayer-video-description--mobile {
		margin-bottom: 0;
		font-size: 14px;
	}

	.kwplayer-video-description--seo {
		display: flex;

		.kwplayer-video-description__seo-content {
			margin-right: 4px;
			@include multiline-text(1);
		}
	}
</style>
