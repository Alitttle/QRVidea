<script lang="ts">
	import ControlButton from '@/control/common/control-button.svelte'
	import type VodPlayerCore from '@/core/vod-player-core'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'
	import type { SocialSharePlugin } from '../social-share'
	import SocialShareLink from './social-share-link.svelte'

  export let vodPlayer: VodPlayerCore;
  export let plugin: SocialSharePlugin;

  const { shareEnabled, sharePlatform } = plugin.store;

  const { appendControlSuffix } = useAppendPlayer(vodPlayer);

  let controlButtonRef: ControlButton;

  $: if ($shareEnabled && $sharePlatform.length && controlButtonRef) {
    appendControlSuffix(controlButtonRef);
  }
</script>

{#if $shareEnabled && $sharePlatform.length}
  <ControlButton
    icon="share"
    buttonClass="kwplayer-social-share-pc"
    bind:this={controlButtonRef}
  >
    <div class="kwplayer-social-share-pc__popover">
      <div class="kwplayer-social-share-pc__popover__body">
        <SocialShareLink vodPlayer={vodPlayer} plugin={plugin} />
      </div>
    </div>
  </ControlButton>
{/if}

<style global lang="scss">
.kwplayer-social-share-pc {
  order: 300;
  display: flex;
  align-items: center;
  justify-content: center;
}

.kwplayer-social-share-pc__popover {
  position: absolute;
  bottom: 100%;
  right: -55px;
  display: none;

  &::after {
    content: '';
    position: absolute;
    height: 0;
    border-width: 10px;
    border-style: solid;
    border-color: #fff transparent transparent transparent;
    bottom: -19px;
    right: 63px;
  }
}
.kwplayer-social-share-pc__popover__body {
  background: #fff;
  border-radius: 8px;
  height: 70px;
  display: flex;

  .kwplayer-social-share__link {
    width: 60px;
  }
}

.kwplayer-social-share-pc:hover {
  .kwplayer-social-share-pc__popover {
    display: block;
  }
}
</style>
