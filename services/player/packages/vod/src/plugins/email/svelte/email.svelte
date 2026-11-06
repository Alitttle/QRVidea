<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import type { EmailPlugin } from '../email'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'

	export let vodPlayer: VodPlayerCore
	export let plugin: EmailPlugin

	const { appendBottomRightPendant } = useAppendPlayer(vodPlayer)
	const rootElem = vodPlayer.getRootElement()

	const { isOpenEmail, email, buttonColor } = plugin.store

	let triggerButtonRef: HTMLDivElement

	$: if ($isOpenEmail && $email && triggerButtonRef) {
		appendBottomRightPendant(triggerButtonRef)
		rootElem.setAttribute('data-email', 'true')
	} else {
		rootElem.removeAttribute('data-email')
	}

	function onClickButton() {
		if (!$email) {
			return
		}

		vodPlayer.reportData('email')

		const subject = 'More info needed about your video'
		const textArr = [
			'Hi there,',
			'',
			'Need more info about the video content on this page:',
			window.location.href,
			'',
			'Looking for your quick reply.'
		]

		const url = `mailto:${$email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(textArr.join('\n'))}`
		if (vodPlayer.renderIsMobile) {
			vodPlayer.pause()
			location.href = url
		} else {
			window.open(url, '_blank')
		}
	}
</script>

{#if $isOpenEmail}
	<div
		class="kwplayer-email"
		bind:this={triggerButtonRef}
		on:click={onClickButton}
		style="background-color: {$buttonColor}"
	>
		<div class="kplayer__icon kplayer__email-icon kwplayer-email__icon"></div>
	</div>
{/if}

<style global lang="scss">
	@include set-control-padding-right('data-email');

	.kwplayer-email {
		width: 40px;
		height: 40px;
		border-radius: 50%;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		order: 200;
	}

	.kwplayer-email__icon {
		display: block !important;
		font-size: 22px !important;
		color: #fff;
		display: flex;
	}
</style>
