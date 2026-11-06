<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import type { SocialSharePlugin } from '../social-share'
	import {
		copyShare,
		openFacebookShare,
		openLinkedinShare,
		openTwitterShare,
		openWhatsAppShare
	} from '../utils'

	export let vodPlayer: VodPlayerCore
	export let plugin: SocialSharePlugin

	const { sharePlatform, shareUrl } = plugin.store

	function onClickLink() {
		copyShare($shareUrl)
		vodPlayer.player?.showToast({
			content: 'Copied'
		})
		reportShare()
	}

	function reportShare() {
		vodPlayer.reportData('share')
	}
</script>

{#if $sharePlatform.includes('whatsapp')}
	<div
		class="kwplayer-social-share__link kwplayer-social-share__link--whatsapp"
		on:click={() => {
			reportShare()
			openWhatsAppShare($shareUrl)
		}}
	>
		<span>WhatsApp</span>
	</div>
{/if}

{#if $sharePlatform.includes('linkedIn')}
	<div
		class="kwplayer-social-share__link kwplayer-social-share__link--in"
		on:click={() => {
			reportShare()
			openLinkedinShare($shareUrl)
		}}
	>
		<span>LinkedIn</span>
	</div>
{/if}

{#if $sharePlatform.includes('x')}
	<div
		class="kwplayer-social-share__link kwplayer-social-share__link--tuite"
		on:click={() => {
			reportShare()
			openTwitterShare($shareUrl)
		}}
	>
		<span>X</span>
	</div>
{/if}

{#if $sharePlatform.includes('facebook')}
	<div
		class="kwplayer-social-share__link kwplayer-social-share__link--facebook"
		on:click={() => {
			reportShare()
			openFacebookShare($shareUrl)
		}}
	>
		<span>Facebook</span>
	</div>
{/if}

{#if $sharePlatform.includes('copyLink')}
	<div
		class="kwplayer-social-share__link kwplayer-social-share__link--link"
		on:click={() => onClickLink()}
	>
		<span>Copy link</span>
	</div>
{/if}

<style global lang="scss">
	.kwplayer-social-share__link {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		font-size: 10px;
		cursor: pointer;

		&::before {
			content: '';
			width: 25px;
			height: 25px;
			background-size: contain;
			flex-shrink: 0;
			margin-bottom: 6px;
		}

		span {
			color: #333;
		}
	}

	.kwplayer-social-share__link--whatsapp::before {
		background-image: url(../images/whatsapp.svg);
	}
	.kwplayer-social-share__link--in::before {
		background-image: url(../images/in.svg);
	}
	.kwplayer-social-share__link--tuite::before {
		background-image: url(../images/tuite.svg);
	}
	.kwplayer-social-share__link--facebook::before {
		background-image: url(../images/facebook.svg);
	}
	.kwplayer-social-share__link--link::before {
		background-image: url(../images/link.svg);
	}
</style>
