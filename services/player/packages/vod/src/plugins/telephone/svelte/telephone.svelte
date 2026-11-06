<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import type { TelephonePlugin } from '../telephone'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'

  export let vodPlayer: VodPlayerCore;
  export let plugin: TelephonePlugin;

  const { appendBottomRightPendant } = useAppendPlayer(vodPlayer);
  const rootElem = vodPlayer.getRootElement();

  const { isOpenPhone, phone, phoneAreaCode, buttonColor } = plugin.store;

  let triggerButtonRef: HTMLDivElement;

  $: if ($isOpenPhone && $phone && triggerButtonRef) {
    appendBottomRightPendant(triggerButtonRef);
    rootElem.setAttribute('data-telephone', 'true');
  } else {
    rootElem.removeAttribute('data-telephone');
  }

  function onClickButton() {
    if (!$phoneAreaCode || !$phone) {
      return;
    }

    vodPlayer.reportData('phone');

    const url = `tel:+${$phoneAreaCode}${$phone}`;
    if (vodPlayer.renderIsMobile) {
      vodPlayer.pause();
      location.href = url;
    } else {
      window.open(url, '_blank');
    }
  }
</script>

{#if $isOpenPhone}
  <div
    class="kwplayer-telephone"
    bind:this={triggerButtonRef}
    on:click={onClickButton}
    style="background-color: {$buttonColor}"
  >
    <div class="kplayer__icon kplayer__telephone-icon kwplayer-telephone__icon"></div>
  </div>
{/if}

<style global lang="scss">
@include set-control-padding-right('data-telephone');

.kwplayer-telephone {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  order: 100;
}

.kwplayer-telephone__icon {
  display: block !important;
  font-size: 18px !important;
  color: #fff;
  display: flex;
}
</style>
