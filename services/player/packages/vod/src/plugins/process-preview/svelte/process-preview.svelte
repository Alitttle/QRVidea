<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import type { ProcessPreviewPlugin } from '../process-preview'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'
	import { formatSeconds, objectToStyle } from '@/common/utils/utils'

  export let vodPlayer: VodPlayerCore;
  export let plugin: ProcessPreviewPlugin;

  const { progressHoverValue } = vodPlayer.store;
  const { previewConfig } = plugin.store;
  const { layoutIsMobile } = vodPlayer.store;
  $: renderIsMobile = $layoutIsMobile;

  const { appendProgressFollow } = useAppendPlayer(vodPlayer);

  let wrapRef: HTMLDivElement;

  $: if (wrapRef) {
    appendProgressFollow(wrapRef);
  }

  $: thumbnailWrapWidth = (() => {
    const config = $previewConfig;
    if (!config) {
      return 0;
    }
    const { width, height } = config;
    return width >= height ? 160 : 90;
  })();

  $: thumbnailWrapStyle = (() => {
    const config = $previewConfig;
    if (!config) {
      return {};
    }
    const { width, height } = config;
    const styles: Record<string, string> = {
      'aspect-ratio': `${width} / ${height}`,
      width: `${thumbnailWrapWidth}px`,
    };
    return styles;
  })();

  $: thumbnailInnerStyle = (() => {
    const config = $previewConfig;
    if (!config) {
      return {};
    }
    const { width, height, duration, count, rowCount, url } = config;
    const styles: Record<string, string> = {
      'aspect-ratio': `${width} / ${height}`,
      width: `${width}px`,
      'background-image': `url(${url})`,
      transform: `scale(${thumbnailWrapWidth / width})`,
    };

    const secondPreFrame = duration / count;
		const frameNum = Math.floor($progressHoverValue / secondPreFrame);
		const rowNum = Math.floor(frameNum / rowCount);
		const columnNum = Math.floor(frameNum % rowCount);
		const x = Math.floor(columnNum * width);
		const y = Math.floor(rowNum * height);

    styles['background-position'] = `-${x}px -${y}px`;

    return styles;
  })();
</script>

{#if $previewConfig}
  <div
    class="kwplayer-process-preview"
    class:kwplayer-process-preview--mobile={renderIsMobile}
    bind:this={wrapRef}
  >
    <div
      class="kwplayer-process-preview__thumbnail"
      style={objectToStyle(thumbnailWrapStyle)}
    >
      <div class="kwplayer-process-preview__thumbnail__inner" style={objectToStyle(thumbnailInnerStyle)}></div>
    </div>
    <div class="kwplayer-process-preview__time">
      <span>{formatSeconds($progressHoverValue)}</span>
      <span class="kwplayer-process-preview__divider">/</span>
      <span class="kwplayer-process-preview__duration">{formatSeconds($previewConfig.duration)}</span>
    </div>
  </div>
{/if}

<style global lang="scss">
.kwplayer-process-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.kwplayer-process-preview--mobile {
  transform: translateY(14px);
}
.kwplayer-process-preview__thumbnail {
  flex-shrink: 0;
  border-radius: 8px;
  border: 1px solid #fff;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  margin-bottom: 4px;
  background: #fff;
}
.kwplayer-process-preview__time {
  font-size: 12px;
  color: #fff;
  white-space: nowrap;
}
.kwplayer-process-preview__divider {
  padding: 1px;
  color: rgba(#fff, 0.6);
}
.kwplayer-process-preview__duration {
  color: rgba(#fff, 0.6);
}
.kwplayer-process-preview__thumbnail__inner {
  flex-shrink: 0;
}
</style>
