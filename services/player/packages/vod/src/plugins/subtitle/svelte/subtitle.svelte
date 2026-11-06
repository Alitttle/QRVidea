<script lang="ts">
  import type VodPlayerCore from '@/core/vod-player-core';
  import type { SubtitlePlugin } from '../subtitle';
  import SubtitleSwitch from './subtitle-switch.svelte';
  import SubtitleText from './subtitle-text.svelte';

  export let vodPlayer: VodPlayerCore;
  export let plugin: SubtitlePlugin;
</script>

<!-- 字幕开关 -->
<SubtitleSwitch vodPlayer={vodPlayer} plugin={plugin} />

<!-- 字幕文字 -->
<SubtitleText vodPlayer={vodPlayer} plugin={plugin} />
