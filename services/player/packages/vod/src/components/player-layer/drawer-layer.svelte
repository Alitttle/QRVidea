<script lang="ts">
  import { fly } from 'svelte/transition';
  import { quintOut } from  'svelte/easing';
	import type VodPlayerCore from "@/core/vod-player-core"
	import { useRootResizeObserver } from "@/hooks/use-player/use-resize-observer"
	import { useAppendBody } from '@/hooks/use-player/use-append-body'

  export let visible = false;
  export let vodPlayer: VodPlayerCore;

  const { layoutIsMobile } = vodPlayer.store;
  $: renderIsMobile = $layoutIsMobile;
  $: forceMobile = vodPlayer.playerOptions?.forceMobile ?? false;

  function close() {
    visible = false;
  }

  let isVertical = false;
  useRootResizeObserver(vodPlayer, (data) => {
    isVertical = data.width < data.height;
  });

  let layerRef: HTMLDivElement;
  const { appendToBody } = useAppendBody(vodPlayer);

  $: if (layerRef && renderIsMobile && !forceMobile) {
    appendToBody(layerRef);
  }
</script>

{#if visible}
  <div
    transition:fly="{{
      x: isVertical ? undefined : 300,
      y: isVertical ? 300 : undefined,
      easing: quintOut,
    }}"
    class="kwplayer-drawer-layer"
    class:kwplayer-drawer-layer--vertical={isVertical}
    class:kwplayer-drawer-layer--mobile={renderIsMobile}
    class:kwplayer-drawer-layer--force-mobile={forceMobile}
    on:click={close}
    bind:this={layerRef}
  >
    <div class="kwplayer-drawer-layer__content">
      <slot />
    </div>
  </div>
{/if}

<style lang="scss">
.kwplayer-drawer-layer {
  position: absolute;
  width: 100%;
  height: 100%;
  top: 0;
  left: 0;
  z-index: 1000000001;
  overflow-y: auto;
  cursor: pointer;
}

.kwplayer-drawer-layer--mobile {
  &:not(.kwplayer-drawer-layer--force-mobile) {
    position: fixed;
  }
}

.kwplayer-drawer-layer__content {
  position: absolute;
  min-height: 100%;
  width: 100%;
  max-width: 300px;
  right: 0;
  transition: 0.3s ease-out;
  top: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 30px;
  box-sizing: border-box;
  cursor: default;
}

.kwplayer-drawer-layer--vertical {
  .kwplayer-drawer-layer__content {
    right: initial;
    bottom: 0;
    max-width: initial;
    min-height: initial;
  }
}
</style>
