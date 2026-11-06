<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core';
	import type { InquiryFormPlugin } from '../inquiry-form';
  import PlayerButton from '@/components/Button.svelte';
	import { createEventDispatcher, tick, type ComponentEvents } from 'svelte'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'
	import { get } from 'svelte/store'
	import { getTopRightButtonBasicStyle } from '@/hooks/use-player/use-style'
	import { useRootResizeObserver } from '@/hooks/use-player/use-resize-observer'

  export let vodPlayer: VodPlayerCore;
  export let plugin: InquiryFormPlugin;

  const emit = createEventDispatcher<{
    'click-button': void
  }>();

  const { isClickShow, clickText, clickButtonColor, clickButtonTextColor } = plugin.store;

  const { appendTopRightPendant } = useAppendPlayer(vodPlayer);
  function onTriggerButtonMounted(data: ComponentEvents<PlayerButton>['mounted']) {
    appendTopRightPendant(data.detail);
  }

  /** 触发按钮样式 */
  let triggerButtonStyle: Record<string, string> = {};
  async function getTriggerButtonStyle(background = get(clickButtonColor), color = get(clickButtonTextColor)) {
    await tick();
    const basicStyle = getTopRightButtonBasicStyle(vodPlayer);
    const triggerButtonTheme = {
      background,
      color,
    };
    triggerButtonStyle = Object.assign(basicStyle, triggerButtonTheme);
  }
  $: getTriggerButtonStyle($clickButtonColor, $clickButtonTextColor);

  useRootResizeObserver(vodPlayer, () => {
    getTriggerButtonStyle();
  });

  function onClickTriggerButton() {
    emit('click-button');
  }
</script>

{#if $isClickShow}
  <PlayerButton
    class="kwplayer-inquiry-form-button"
    style={triggerButtonStyle}
    on:click={onClickTriggerButton}
    on:mounted={onTriggerButtonMounted}
  >
    <span>{$clickText}</span>
  </PlayerButton>
{/if}

<style global lang="scss">
.kwplayer-inquiry-form-button {
  height: auto;
  line-height: 1;
  order: 2;
}
</style>
