<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core';
	import type { SocialSharePlugin } from '../social-share';
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player';
  import { usePlayerSize } from '@/hooks/use-player/use-player-size';
  import MobilePopup from '@/components/player-popup/mobile-popup.svelte';
  import SocialShareLink from './social-share-link.svelte';
  import PlayerIcon from '@/components/icon/player-icon.svelte';
  import ControlButton from '@/control/common/control-button.svelte';

  export let vodPlayer: VodPlayerCore;
  export let plugin: SocialSharePlugin;

  const { shareEnabled, sharePlatform } = plugin.store;
  const { isEmbed } = vodPlayer.store;
  
  const { isMobileMini } = usePlayerSize(vodPlayer);
  const { appendBottomRightPendant, appendControlSuffix } = useAppendPlayer(vodPlayer);

  // 挂件区
  let buttonRef: HTMLDivElement;
  const rootElem = vodPlayer.getRootElement();
  $: if ($shareEnabled && $sharePlatform.length && buttonRef) {
    appendBottomRightPendant(buttonRef);
    rootElem.setAttribute('data-social-share', 'true');
  } else {
    rootElem.removeAttribute('data-social-share');
  }

  // 控制栏区
  let controlButtonRef: ControlButton;
  $: if ($shareEnabled && $sharePlatform.length && controlButtonRef) {
    appendControlSuffix(controlButtonRef);
  }

  let popupVisible = false;

  function onClickButton() {
    popupVisible = true;
  }
</script>

{#if $shareEnabled && $sharePlatform.length}
  {#if $isMobileMini || $isEmbed}
    <!-- 控制栏 -->
    <ControlButton
      buttonClass="kwplayer-control-social-share"
      icon="share"
      bind:this={controlButtonRef}
      on:click-button={onClickButton}
    />
  {:else}
    <!-- 挂件区 -->
    <div
      class="kwplayer-social-share-mobile"
      bind:this={buttonRef}
      on:click={onClickButton}
    >
      <PlayerIcon icon="share" iconClass="kwplayer-social-share-mobile__icon" />
      <span class="kwplayer-social-share-mobile__text">Share</span>
    </div>
  {/if}

  <MobilePopup
    vodPlayer={vodPlayer}
    bind:visible={popupVisible}
    title="Share"
  >
    <div class="kwplayer-social-share-mobile-popup">
      <SocialShareLink
        vodPlayer={vodPlayer}
        plugin={plugin}
      />
    </div>
  </MobilePopup>
{/if}

<style global lang="scss">
@include set-control-padding-right('data-social-share');

.kwplayer-control-social-share {
  order: 200;
}

.kwplayer-social-share-mobile {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  font-size: 28px;
  color: #fff;
  order: 600;

  .kwplayer-social-share-mobile__icon {
    font-size: 32px;
  }
  .kwplayer-social-share-mobile__text {
    font-size: 10px;
    margin-top: 8px;
  }
}

.kwplayer-social-share-mobile-popup {
  display: flex;

  .kwplayer-social-share__link {
    flex: 1;
    height: 70px;
    font-size: 12px;
  }
}
</style>
