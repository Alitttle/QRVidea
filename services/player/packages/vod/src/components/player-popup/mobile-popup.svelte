<script lang="ts">
	import type VodPlayerCore from "@/core/vod-player-core"
	import { useCheckFullscreenRender } from "@/hooks/use-player/use-check-fullscreen-render"

  export let vodPlayer: VodPlayerCore;
  export let visible = false;
  export let title = '';

  const isForceMobile = vodPlayer.playerOptions?.forceMobile;

  let popupRef: HTMLDivElement;

  const { checkPopupPosition } = useCheckFullscreenRender(vodPlayer, () => popupRef);

  $: if (visible) {
    checkPopupPosition();
  }

  function hide() {
    visible = false;
  }
</script>

<div
  bind:this={popupRef}
  class="kwplayer-mobile-popup"
  class:kwplayer-mobile-popup--show={visible}
  class:kwplayer-mobile-popup--force-mobile={isForceMobile}
  on:click={hide}
>
  <div class="kwplayer-mobile-popup__body" on:click|stopPropagation>
    <div class="kwplayer-mobile-popup__title">{title}</div>
    <div class="kwplayer-mobile-popup__content">
      <slot />
    </div>
  </div>
</div>

<style lang="scss">
.kwplayer-mobile-popup {
  position: fixed;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 9999;
  pointer-events: none;
}

.kwplayer-mobile-popup__body {
  border-radius: 8px 8px 0 0;
  position: absolute;
  bottom: -100%;
  transition: 0.3s;
  left: 0;
  width: 100%;
  max-height: 80%;
  display: flex;
  flex-direction: column;
  
  background: #F7F8FA;
}

.kwplayer-mobile-popup--show {
  pointer-events: initial;
  .kwplayer-mobile-popup__body {
    bottom: 0;
  }
}

.kwplayer-mobile-popup--force-mobile {
  position: absolute !important;
}

.kwplayer-mobile-popup__title {
  color: #333;
  text-align: center;
  height: 50px;
  line-height: 50px;
  font-size: 18px;
  flex-shrink: 0;
}
.kwplayer-mobile-popup__content {
  flex: 1;
  overflow-x: hidden;
  overflow-y: auto;
}
</style>
