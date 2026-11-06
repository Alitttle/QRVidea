<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import type { WhatsAppPlugin } from '../whats-app'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'
	import DrawerLayer from '@/components/player-layer/drawer-layer.svelte'
	import type { WhatsAppPhoneItem } from '../types'

	export let vodPlayer: VodPlayerCore
	export let plugin: WhatsAppPlugin

	const { appendBottomRightPendant } = useAppendPlayer(vodPlayer)
	const rootElem = vodPlayer.getRootElement()

	const { isOpen, color, phones } = plugin.store

	let triggerButtonRef: HTMLDivElement
	$: if ($isOpen && triggerButtonRef) {
		appendBottomRightPendant(triggerButtonRef)
		rootElem.setAttribute('data-whatsapp', 'true')
	} else {
		rootElem.removeAttribute('data-whatsapp')
	}

	let visible = false

	export function open() {
		visible = true
	}

	export function close() {
		visible = false
	}

	function onClickTrigger() {
		visible = true
		vodPlayer.reportData('whatsapp')
	}

	/**
	 * 获取链接
	 */
	function getLink(item: WhatsAppPhoneItem) {
		// return `https://api.whatsapp.com/send?phone=${item.countryCallingCode}${item.phoneNumber}`

		// Hi there,

		// Need more info about the video content on this page:
		// [嵌入了Kingsway视频的URL]

		// Looking for your quick reply.
		const textArr = [
			'Hi there,',
			'',
			'Need more info about the video content on this page:',
			window.location.href,
			'',
			'Looking for your quick reply.'
		]
		return `https://wa.me/${item.countryCallingCode}${item.phoneNumber}?text=${encodeURIComponent(textArr.join('\n'))}`
	}
</script>

{#if $isOpen}
	<div
		class="kwplayer-whats-app-trigger-button"
		style="background-color: {$color}"
		bind:this={triggerButtonRef}
		on:click|stopPropagation={onClickTrigger}
	>
		<div
			class="kdplayer-whats-app-div kplayer__icon kplayer__phone-icon kwplayer-whats-app-trigger-button__icon"
		></div>
	</div>
{/if}

<DrawerLayer {vodPlayer} bind:visible>
	<div class="kwplayer-whats-app-layer__title">Start a Conversation</div>
	<div class="kwplayer-whats-app-layer__desc">
		Hi! Click one of our member below to chat on WhatsApp.
	</div>
	{#each $phones as item}
		<a
			class="kwplayer-whats-app-layer__item"
			href={getLink(item)}
			target="_blank"
			style="color: {$color};"
			on:click={close}
		>
			<span class="kplayer__icon kplayer__phone-icon kwplayer-whats-app-layer__item__icon"></span>
			{item.customerServiceName || 'Name'}
		</a>
	{/each}
	<div class="kwplayer-whats-app-layer__tips">The team typically replies in a few minutes.</div>
</DrawerLayer>

<style global lang="scss">
	@include set-control-padding-right('data-whatsapp');

	.kdplayer-whats-app-div {
		display: block !important;
	}

	.kwplayer-whats-app-trigger-button {
		width: 40px;
		height: 40px;
		border-radius: 50%;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		order: 300;
	}

	.kwplayer-whats-app-trigger-button__icon {
		font-size: 18px !important;
		color: #fff;
		display: flex;
	}

	.kwplayer-whats-app-layer__title {
		font-size: 20px;
		margin-bottom: 8px;
		color: #fff;
	}

	.kwplayer-whats-app-layer__desc {
		font-size: 14px;
		color: rgba(#fff, 0.75);
		margin-bottom: 12px;
	}

	.kwplayer-whats-app-layer__item {
		height: 34px;
		line-height: 34px;
		background: #fff;
		cursor: pointer;
		align-items: center;
		padding: 0 12px;
		font-size: 14px;
		overflow: hidden;
		border-radius: 4px;
		flex-shrink: 0;
		text-decoration: none;

		text-overflow: ellipsis;
		white-space: nowrap;
		overflow: hidden;

		& + & {
			margin-top: 12px;
		}
	}
	.kwplayer-whats-app-layer__item__icon {
		margin-right: 8px;
		font-size: 16px;
	}

	.kwplayer-whats-app-layer__tips {
		font-size: 12px;
		margin-top: 12px;
		color: rgba(#fff, 0.75);
		white-space: nowrap;
	}
</style>
