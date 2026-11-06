<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core';
	import type { SocialSharePlugin } from '../social-share';
  import SocialSharePc from './social-share-pc.svelte';
  import SocialShareMobile from './social-share-mobile.svelte';

  export let vodPlayer: VodPlayerCore;
  export let plugin: SocialSharePlugin;

  const { layoutIsMobile } = vodPlayer.store;
  $: renderIsMobile = $layoutIsMobile;
</script>

{#if renderIsMobile}
  <SocialShareMobile vodPlayer={vodPlayer} plugin={plugin} />
{/if}

{#if !renderIsMobile}
  <SocialSharePc vodPlayer={vodPlayer} plugin={plugin} />
{/if}
