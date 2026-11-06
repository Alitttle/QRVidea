<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core';
  import ControlFullscreen from './control-fullscreen.svelte';
  import VideoFullscreen from './video-fullscreen.svelte';

  export let vodPlayer: VodPlayerCore;
</script>

<!-- 控制栏的全屏 -->
<ControlFullscreen vodPlayer={vodPlayer} />

<!-- 播放器下的全屏 -->
<VideoFullscreen vodPlayer={vodPlayer} />
