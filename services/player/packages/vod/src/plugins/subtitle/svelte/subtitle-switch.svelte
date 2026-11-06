<script lang="ts">
  import type VodPlayerCore from '@/core/vod-player-core';
  import type { SubtitlePlugin } from '../subtitle'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player';
  import ControlButton from '@/control/common/control-button.svelte';
	import { usePlayerSize } from '@/hooks/use-player/use-player-size';
  import { useWritableSubscribe } from '@/hooks/use-svelte';
  import { SubtitleOpenSvg, SubtitleCloseSvg } from '../images';
  import { onMount } from 'svelte';

  export let vodPlayer: VodPlayerCore;
  export let plugin: SubtitlePlugin;

  const { subtitleEnabled, subtitleOpened } = plugin.store;
  const { languageTracks, isEmbed } = vodPlayer.store;
  const { layoutIsMobile } = vodPlayer.store;
  $: renderIsMobile = $layoutIsMobile;

  const { isMobileMini } = usePlayerSize(vodPlayer);
  const { appendBottomRightPendant, appendControlSuffix } = useAppendPlayer(vodPlayer);

  // localStorage key for subtitle switch state (player-wide, not video-specific)
  const STORAGE_KEY = 'kingsway-player-subtitle-opened';

  // 从 localStorage 读取字幕开关状态
  function getSubtitleOpenedFromStorage(): boolean | null {
    if (typeof window === 'undefined') return null;
    try {
      const stored = window.localStorage?.getItem(STORAGE_KEY);
      if (stored === null) return null;
      return stored === 'true';
    } catch {
      return null;
    }
  }

  // 保存字幕开关状态到 localStorage
  function saveSubtitleOpenedToStorage(opened: boolean): void {
    if (typeof window === 'undefined') {
      return;
    }
    window.localStorage.setItem(STORAGE_KEY, String(opened));
  }

  function syncSubtitleOpenedState() {
    if (!$subtitleEnabled || $languageTracks.length === 0) {
      subtitleOpened.set(false);
      return;
    }

    const storedValue = getSubtitleOpenedFromStorage();
    subtitleOpened.set(storedValue ?? true);
  }

  onMount(syncSubtitleOpenedState);
  useWritableSubscribe(languageTracks, syncSubtitleOpenedState);
  useWritableSubscribe(subtitleEnabled, syncSubtitleOpenedState);

  let switchRef: HTMLDivElement | ControlButton;
  const rootElem = vodPlayer.getRootElement();
  $: if (switchRef) {
    appendBottomRightPendant(switchRef);
    rootElem.setAttribute('data-subtitle-switch', 'true');
  } else {
    rootElem.removeAttribute('data-subtitle-switch');
  }

  // 控制栏区
  let controlButtonRef: ControlButton;
  $: if (controlButtonRef) {
    appendControlSuffix(controlButtonRef);
  }

  function toggleSwitch() {
    const nextOpened = !$subtitleOpened;
    subtitleOpened.set(nextOpened);
    vodPlayer.emit('subtitle-switch', nextOpened);
    saveSubtitleOpenedToStorage(nextOpened);
  }
</script>

{#if $languageTracks.length && $subtitleEnabled}
  {#if !renderIsMobile || $isMobileMini || $isEmbed}
    <ControlButton
      buttonClass="kwplayer-subtitle-switch {!$subtitleOpened ? 'is-closed' : ''}"
      buttonTips={renderIsMobile ? '' : 'Subtitles'}
      bind:this={controlButtonRef}
      on:click-button={toggleSwitch}
    >
      {@html $subtitleOpened ? SubtitleOpenSvg : SubtitleCloseSvg}
    </ControlButton>
  {:else}
    <div
      class="kwplayer-subtitle-switch kwplayer-subtitle-switch--mobile"
      class:kwplayer-subtitle-switch--mobile={renderIsMobile}
      class:is-closed={!$subtitleOpened}
      bind:this={switchRef}
      on:click={toggleSwitch}
    >
      {@html $subtitleOpened ? SubtitleOpenSvg : SubtitleCloseSvg}
      <span class="kwplayer-subtitle-switch__text">Subtitles</span>
    </div>
  {/if}
{/if}

<style global lang="scss">
@include set-control-padding-right('data-subtitle-switch');

.kwplayer-subtitle-switch {
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;
  order: 400;

  svg {
    width: 1em;
    height: 1em;
    font-size: 24px;
  }
}

.kwplayer-subtitle-switch--mobile {
  width: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  color: #fff;
  cursor: default;
  order: 500;

  svg {
    width: 1em;
    height: 1em;
    font-size: 32px;
  }
}
.kwplayer-subtitle-switch__text {
  font-size: 10px;
  margin-top: 8px;
}
</style>
