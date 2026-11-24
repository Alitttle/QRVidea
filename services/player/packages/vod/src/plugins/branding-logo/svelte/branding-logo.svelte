<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core';
	import type { BrandingLogoPlugin } from '../branding-logo'
	import { BrandingLogoType } from '../types'
	import { formatUrl } from '@/common/utils/utils'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player';
  import { resolveBrandLogoUrl } from '../brand-logo-url';

  export let vodPlayer: VodPlayerCore;
  export let plugin: BrandingLogoPlugin;

  const { layoutIsMobile } = vodPlayer.store;
  $: renderIsMobile = $layoutIsMobile;
  const { appendControlSuffix } = useAppendPlayer(vodPlayer);

  let logoRef: HTMLAnchorElement;
  $: if (logoRef && !renderIsMobile) {
    appendControlSuffix(logoRef);
  }

  const { logoType, logoImageUrl, logoJumpUrl } = plugin.store;
  let imageUrl = '';
  let jumpUrl = '';

  let emptyLink = 'javascript:void(0)';

  $: switch ($logoType) {
    case BrandingLogoType.None:
      imageUrl = '';
      jumpUrl = emptyLink;
      break;
    case BrandingLogoType.Kingsway:
      imageUrl = resolveBrandLogoUrl(window.__KINGSWAY_PLAYER_SCRIPT__, import.meta.url);
      jumpUrl = $logoJumpUrl ? formatUrl($logoJumpUrl) : '/';
      break;
    case BrandingLogoType.Custom:
      imageUrl = $logoImageUrl;
      jumpUrl = $logoJumpUrl ? formatUrl($logoJumpUrl) : emptyLink;
      break;
  }

  function onClick() {
    if ($logoType === BrandingLogoType.Kingsway) {
      return;
    }
    vodPlayer.reportData('logo');
  }
</script>

{#if imageUrl && !renderIsMobile}
  <a
    class="kwplayer-branding-logo"
    bind:this={logoRef}
    href={jumpUrl}
    target={jumpUrl === emptyLink ? '_self' : '_blank'}
    on:click={onClick}
  >
    <img src={imageUrl} alt={$logoType === BrandingLogoType.Kingsway ? 'QRVidea' : ''} />
  </a>
{/if}

<style global lang="scss">
.kwplayer-branding-logo {
  margin-left: 8px;
  margin-right: 8px;
  height: 100%;
  display: inline-flex;
  align-items: center;
  order: 600;

  img {
    max-height: 24px;
    max-width: 120px;
    object-fit: contain;
  }

  &[href='javascript:void(0)'] {
    cursor: default;
  }
}
</style>

