<script lang="ts">
import { onDestroy, onMount } from 'svelte';
import request from '@packages/utils/js/request';
import { randomStr } from '@/common/utils/utils';
import { isMobile } from '@packages/utils/js';
	import type { CnameItem } from '@/types/video'
	import { getWatchDomain } from '@/core/utils/domain'

export let classifyId: string;
export let width: string;
export let height: string;

let thumbnailUrl: string;
let popoverRef: HTMLDivElement;
let popoverVisible = false;

const iframeId = randomStr();
let iframeUrl = '';
let iframeRef: HTMLIFrameElement;

interface RenderInfo {
  cname?: {
    list?: CnameItem[]
  };
  detail: {
    thumbnailUrl: string;
  },
}

/**
 * 获取基础数据
 */
async function getBasicData() {
  if (!classifyId) {
    return;
  }
  const result = await request.get(`${import.meta.env.VITE_API_DOMAIN}/vod/video/get-render-info`, {
    params: {
      classifyId
    },
  }) as any;

  if (result.statusCode !== 200) {
    return;
  }
  const data = result.data as RenderInfo;
  thumbnailUrl = data.detail.thumbnailUrl;

  const watchDomain = getWatchDomain({
    cname: data.cname,
  });
  iframeUrl = `${watchDomain}/videoslide/${classifyId}?embed=1&iframeId=${iframeId}`;
}

let pageInitedPromise: Promise<void> | undefined;

/**
 * 等待页面初始化完成
 */
function awaitPageInited() {
  if (!pageInitedPromise) {
    pageInitedPromise = new Promise<void>((resolve) => {
      const onMessage = (event: MessageEvent) => {
        const data = event.data as { event: string; iframeId: string; };

        if (data && data.iframeId === iframeId && data.event === 'page-inited') {
          resolve();
          window.removeEventListener('message', onMessage);
        }
      };
      window.addEventListener('message', onMessage);
    });
  }
  return pageInitedPromise;
}
awaitPageInited();

/**
 * 触发视频播放
 */
async function callbackIframePlay() {
  if (!iframeRef) {
    return;
  }
  await awaitPageInited();
  iframeRef.contentWindow?.postMessage({
    event: 'play-video',
    iframeId,
  }, '*');

  iframeRef.contentWindow?.focus();
}

/**
 * 触发视频暂停
 */
async function callbackIframePause() {
  if (!iframeRef) {
    return;
  }
  await awaitPageInited()
  iframeRef.contentWindow?.postMessage({
    event: 'pause-video',
    iframeId,
  }, '*');
}

/**
 * 处理点击缩略图
 */
function onClickThumbnail() {
  popoverVisible = true;
  callbackIframePlay();
}

/**
 * 处理点击关闭
 */
function onClickClose() {
  popoverVisible = false;
  callbackIframePause();
}

function handleKeydownEvent(event: KeyboardEvent) {
  if (event.code === 'Escape') {
    onClickClose();
  }
}

function handleEmbedMessage(event: MessageEvent) {
  const data = event.data as { event: string; iframeId: string; };

  if (data && data.iframeId === iframeId && data.event === 'keydown-escape') {
    onClickClose();
  }
}

window.addEventListener('message', handleEmbedMessage);

onMount(() => {
  getBasicData();

  if (popoverRef) {
    document.body.appendChild(popoverRef);
  }

  document.addEventListener('keydown', handleKeydownEvent);
});

onDestroy(() => {
  document.removeEventListener('keydown', handleKeydownEvent);
});
</script>

<!-- 封面节点 -->
<!-- svelte-ignore missing-declaration -->
<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<div
  class="kwplayer-video-slide-embed"
  style="width: {width};height: {height}"
  on:click={onClickThumbnail}
>
  {#if thumbnailUrl}
    <img class="kwplayer-video-slide-embed__image" src="{thumbnailUrl}" alt="" />
    <div class="kwplayer-video-slide-embed__play"></div>
  {/if}
</div>

<!-- 弹层节点 -->
{#if iframeUrl}
  <div
    class="kwplayer-video-slide-embed__popover"
    class:kwplayer-video-slide-embed__popover--show="{popoverVisible}"
    class:kwplayer-video-slide-embed__popover--mobile="{isMobile}"
    bind:this={popoverRef}
  >
    <iframe
      class="kwplayer-video-slide-embed__popover__iframe"
      src="{iframeUrl}"
      title=""
      allowfullscreen
      allow="autoplay"
      bind:this={iframeRef}
    ></iframe>

    <div class="kwplayer-video-slide-embed__popover__close" on:click={onClickClose}></div>
  </div>
{/if}

<style lang="scss">
.kwplayer-video-slide-embed {
  position: relative;
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
}
.kwplayer-video-slide-embed__image {
  width: 100%;
  vertical-align: middle;
}
.kwplayer-video-slide-embed__play {
  position: absolute;
  width: 100%;
  height: 100%;
  top: 0;
  left: 0;
  background: rgba(#000, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  &::before {
    content: '';
    width: 120px;
    height: 120px;
    background-image: url(./images/play.svg);
    background-size: 100% 100%;
    background-position: center;
  }
}

.kwplayer-video-slide-embed__popover {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 999999;
  overflow: hidden;
  background: #000;
  display: none;

  &.kwplayer-video-slide-embed__popover--show {
    display: block;
  }
}
.kwplayer-video-slide-embed__popover__iframe {
  border: none;
  outline: none;
  display: block;
  width: 100%;
  height: 100%;
}

.kwplayer-video-slide-embed__popover__close {
  position: absolute;
  width: 40px;
  height: 40px;
  top: 38px;
  right: 38px;
  background-image: url(./images/close.png);
  background-size: 100% 100%;
  cursor: pointer;
}

.kwplayer-video-slide-embed__popover--mobile {
  .kwplayer-video-slide-embed__popover__close {
    right: initial;
    left: 20px;
    top: 20px;
    width: 32px;
    height: 32px;
  }
}
</style>
