<script lang="ts">
  import type VodPlayerCore from '@/core/vod-player-core';
	import type { VideoInfoPlugin } from '../video-info'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'

  export let vodPlayer: VodPlayerCore;
  export let plugin: VideoInfoPlugin;

  const { showBrandLogo, brandLogo, showCta, ctaInfo } = plugin.store;
  $: canShowBrandLogo = $showBrandLogo && !!$brandLogo;
  $: canShowCta = $showCta && !!$ctaInfo;

  let wrapRef: HTMLDivElement;

  const { appendControlTopSection } = useAppendPlayer(vodPlayer);

  $: if ((canShowBrandLogo || canShowCta) && wrapRef) {
    appendControlTopSection(wrapRef);
  }

  function onClickCta() {
    if ($ctaInfo) {
      location.href = $ctaInfo.ctaButtonLink;
    }
  }
</script>

{#if canShowBrandLogo || canShowCta}
  <div
    class="kwplayer-brand-info kwplayer-control__top-item"
    bind:this={wrapRef}
  >
    {#if canShowBrandLogo}
      <img
        class="kwplayer-brand-info__logo"
        src={$brandLogo}
        alt=""
      />
    {/if}

    {#if canShowCta && $ctaInfo}
      <div
        class="kwplayer-brand-info__cta"
        style="background: {$ctaInfo.ctaButtonColor};color: {$ctaInfo.ctaButtonTextColor}"
        on:click={onClickCta}
      >
        {$ctaInfo.ctaButtonText}
      </div>
    {/if}
  </div>
{/if}

<style global lang="scss">
.kwplayer-brand-info {
  order: 400;
  display: flex;
  align-items: center;
}

.kwplayer-brand-info__logo {
  height: 24px;
  margin-right: 12px;
}

.kwplayer-brand-info__cta {
  min-width: 61px;
  height: 24px;
  line-height: 24px;
  border-radius: 12px;
  text-align: center;
  font-size: 14px;
  padding: 0 8px;
  box-sizing: border-box;
}
</style>
