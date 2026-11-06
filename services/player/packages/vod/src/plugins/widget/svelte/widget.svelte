<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import type { WidgetPlugin } from '../widget';
  import PlayerIcon from '@/components/icon/player-icon.svelte';
	import { formatUrl } from '@/common/utils/utils'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'
	import { useRootResizeObserver } from '@/hooks/use-player/use-resize-observer'
	import { useAppendBody } from '@/hooks/use-player/use-append-body'

  export let vodPlayer: VodPlayerCore;
  export let plugin: WidgetPlugin;

  const { layoutIsMobile } = vodPlayer.store;
  $: renderIsMobile = $layoutIsMobile;
  $: forceMobile = vodPlayer.playerOptions?.forceMobile ?? false;

  const { isOpen, type, title, qrCodeUrl, linkUrl } = plugin.store;

  let visible = false;

  export function open() {
    visible = true;
    computedScale();
  }

  export function close() {
    visible = false;
  }

  function openLink() {
    window.open(formatUrl($linkUrl), '_blank');
    vodPlayer.reportData('widget');
  }

  function copyLink() {
    navigator.clipboard.writeText($linkUrl);
    vodPlayer.player?.showToast({
      content: 'Copied',
    });
  }

  const { appendBottomRightPendant } = useAppendPlayer(vodPlayer);
  const rootElem = vodPlayer.getRootElement();

  let triggerButtonRef: HTMLDivElement;
  $: if ($isOpen && triggerButtonRef) {
    appendBottomRightPendant(triggerButtonRef);
    rootElem.setAttribute('data-widget', 'true');
  } else {
    rootElem.removeAttribute('data-widget');
  }

  let popupWrapRef: HTMLDivElement;
  let popupRef: HTMLDivElement;
  let scale = 1;

  function computedScale() {
    if (!popupWrapRef || !popupRef) {
      return;
    }
    const wrapHeight = popupWrapRef.clientHeight;
    const popupHeight = popupRef.clientHeight + 40;
    if (popupHeight > wrapHeight) {
      scale = wrapHeight / popupHeight;
    } else {
      scale = 1;
    }
  }
  useRootResizeObserver(vodPlayer, computedScale);

  const { appendToBody } = useAppendBody(vodPlayer);
  $: if (popupWrapRef) {
    appendToBody(popupWrapRef);
  }
</script>

{#if $isOpen}
  <div
    class="kwplayer-widget__pendant kwplayer-widget__pendant--{$type}"
    bind:this={triggerButtonRef}
    on:click={open}
  ></div>
{/if}

<div
  bind:this={popupWrapRef}
  class="kwplayer-widget"
  class:kwplayer-widget--visible={visible}
  class:kwplayer-widget--fixed={renderIsMobile && !forceMobile}
  on:click={close}
>
  <div
    bind:this={popupRef}
    class="kwplayer-widget__content"
    style="transform: scale({scale});"
    on:click|stopPropagation
  >
    <div class="kwplayer-widget__title">{$title}</div>
    {#if $qrCodeUrl}
      <img src="{$qrCodeUrl}" alt="二维码" class="kwplayer-widget__qr-code" />
    {/if}
    {#if $linkUrl}
      <div
        class="kwplayer-widget__link"
        on:click={openLink}
      >
        <div class="kwplayer-widget__link-text kwplayer-single-text">{$linkUrl}</div>
        <div class="kwplayer-widget__link-icon-wrap" on:click|stopPropagation={copyLink}>
          <PlayerIcon icon="copy" iconClass="kwplayer-widget__link-icon" />
        </div>
      </div>
    {/if}
  </div>
</div>

<style lang="scss" global>
@include set-control-padding-right('data-widget');

.kwplayer-widget__pendant {
  display: block !important;
  width: 40px;
  height: 40px;
  cursor: pointer;
  border-radius: 8px;

  &::after {
    content: '';
    display: block;
    width: 100%;
    height: 100%;
    background-size: contain;
  }
}
.kwplayer-widget__pendant--WeChat::after {
  background-image: url(../images/wechat.png);
}
.kwplayer-widget__pendant--Instagram::after {
  background-image: url(../images/instagram.png);
}
.kwplayer-widget__pendant--facebook::after {
  background-image: url(../images/facebook.png);
}
.kwplayer-widget__pendant--telegram::after {
  background-image: url(../images/telegram.png);
}
.kwplayer-widget__pendant--linkedIn::after {
  background-image: url(../images/linkedin.png);
}
.kwplayer-widget__pendant--x::after {
  background-image: url(../images/x.png);
}
.kwplayer-widget__pendant--line::after {
  background-image: url(../images/line.png);
}

.kwplayer-widget {
  width: 100%;
  height: 100%;
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1000000001;
  opacity: 0;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;

  &.kwplayer-widget--fixed {
    position: fixed;
  }
}
.kwplayer-widget--visible {
  opacity: 1;
  pointer-events: initial;
}

.kwplayer-widget__content {
  background: #fff;
  border-radius: 8px;
  padding: 24px;
  box-shadow: 0 0 28px rgb(0 0 0 / 15%);
}

.kwplayer-widget__title {
  text-align: center;
  font-size: 16px;
  font-weight: bold;
  color: #100146;
  line-height: 22px;
}

.kwplayer-widget__qr-code {
  width: 172px;
  height: 172px;
  object-fit: contain;
  display: block;
  margin: 16px auto 0;
}

.kwplayer-widget__link {
  display: flex;
  width: 284px;
  box-sizing: border-box;
  height: 40px;
  align-items: center;
  background: rgba(#100146, 0.02);
  border-radius: 8px;
  margin-top: 16px;
  padding: 0 16px;
  font-size: 14px;
  color: #100146;
  cursor: pointer;
}
.kwplayer-widget__link-text {
  flex: 1;
}
.kwplayer-widget__link-icon {
  color: rgba(#100146, 0.6);
}
</style>
