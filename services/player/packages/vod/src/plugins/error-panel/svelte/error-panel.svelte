<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import { onDestroy } from 'svelte'
	import { get } from 'svelte/store'

	export let vodPlayer: VodPlayerCore

	const { layoutIsMobile } = vodPlayer.store
	$: renderIsMobile = $layoutIsMobile

	const { errorCode, errorData } = vodPlayer.store
	const redirectUrl = 'https://cn.kingswayvideo.com'

	let errorText: string
	let showRedirectButton = false

	const unsubscribe = errorCode.subscribe((val) => {
		const errorDataValue = get(errorData)
		showRedirectButton = false
		switch (val) {
			case 400:
				// 视频不存在
				errorText = 'The video does not exist'
				break
			case 4001:
				// 流量带宽额度已用完
				errorText = 'Sorry, the video playback is temporarily unavailable.'
				if (
					errorDataValue &&
					errorDataValue.vipInfo &&
					Object.prototype.toString.call(errorDataValue.vipInfo) === '[object Object]'
				) {
					if (!errorDataValue.vipInfo.isVip || errorDataValue.vipInfo.type === 'Free') {
						showRedirectButton = true
					}
				}
				break
			case 4002:
				// 账号会员套餐过期
				errorText = 'This video is not available now.'
				break
			case 4006:
				// 视频已归档
				errorText = 'This video is not available now.'
				showRedirectButton = true
				break
			default:
				errorText = 'This video is not available now.'
				break
		}
	})

	function onClickRedirect() {
		window.open(redirectUrl, '_blank')
	}

	function onClickErrorPanel(event: MouseEvent | KeyboardEvent) {
		event.stopPropagation()
		if (showRedirectButton) {
			onClickRedirect()
		}
	}

	function onClickRedirectButton(event: MouseEvent) {
		event.stopPropagation()
		onClickRedirect()
	}

	function onKeydownErrorPanel(event: KeyboardEvent) {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault()
			onClickErrorPanel(event)
		}
	}

	onDestroy(() => {
		unsubscribe()
	})
</script>

{#if $errorCode}
	<div
		class="kwplayer-error-panel"
		class:kwplayer-error-panel--mobile={renderIsMobile}
		role="button"
		tabindex="0"
		on:click={onClickErrorPanel}
		on:keydown={onKeydownErrorPanel}
	>
		<div class="kwplayer-error-panel__img">
			{#if showRedirectButton}
				<button
					on:click={onClickRedirectButton}
					class="kplayer-popover-placeholder__icon kplayer__play-icon"
				/>
			{/if}
		</div>
		<span class="kwplayer-error-panel__text">{errorText}</span>
	</div>
{/if}

<style global lang="scss">
	.kwplayer-error-panel {
		position: absolute;
		width: 100%;
		height: 100%;
		top: 0;
		left: 0;
		z-index: 200;
		background: rgb(43, 48, 69);
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
	}

	.kwplayer-error-panel__img {
		position: relative;
		width: 42%;
		aspect-ratio: 1080 / 852;
		background-image: url(../images/placeholder.png);
		background-size: 100% 100%;
	}

	.kwplayer-error-panel__text {
		color: #e4e4e4;
		font-size: 18px;
		margin-top: -5%;
		text-align: center;
		padding: 0 8px;
	}

	.kwplayer-error-panel--mobile {
		.kwplayer-error-panel__img {
			width: 60%;
		}
	}
</style>
