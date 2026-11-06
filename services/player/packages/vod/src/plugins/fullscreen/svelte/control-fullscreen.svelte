<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core';
  import ControlButton from '@/control/common/control-button.svelte';
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'
	import { useControlElem } from '@/control/hooks/use-control-elem'
  import { ControlElement } from '@/control/types';

  export let vodPlayer: VodPlayerCore;

  const { isFullscreen } = vodPlayer.player!.store;

  const { appendControlSuffix } = useAppendPlayer(vodPlayer);

  const { canRenderElem } = useControlElem(vodPlayer);

  let controlButtonRef: ControlButton;

  $: if (controlButtonRef) {
    appendControlSuffix(controlButtonRef);
  }

  import { exitWebPageFullscreen, toggleWebPageFullscreen } from '@/plugins/anti-record/webpage-fullscreen'

  function setFullscreen(value: boolean) {
    vodPlayer.player!.store.isFullscreen.set(value)
  }

  function onClickButton() {
    const root = vodPlayer.getRootElement()
    if (vodPlayer.playerOptions?.webPageFullScreen) {
      toggleWebPageFullscreen(root, setFullscreen)
      return
    }
    vodPlayer.player!.toggleFullScreenCommand();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !vodPlayer.playerOptions?.webPageFullScreen) {
      return
    }
    exitWebPageFullscreen(vodPlayer.getRootElement(), setFullscreen)
  }
</script>

<svelte:window on:keydown={onKeyDown} />

{#if canRenderElem(ControlElement.Fullscreen) || $isFullscreen}
  <ControlButton
    buttonClass="kwplayer-control-fullscreen"
    icon={$isFullscreen ? 'compress' : 'expend'}
    bind:this={controlButtonRef}
    on:click-button={onClickButton}
  />
{/if}

<style global lang="scss">
.kwplayer-control-fullscreen {
  order: 100;
}

:global(.kwplayer-webpage-fullscreen) {
  position: fixed !important;
  inset: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  z-index: 2147483000 !important;
  background: #000;
}
</style>
