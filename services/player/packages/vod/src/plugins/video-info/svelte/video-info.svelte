<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import type { VideoInfoPlugin } from '../video-info'
	import VideoTitle from './video-title.svelte'
	import VideoDescription from './video-description.svelte'
	import BrandInfo from './brand-info.svelte'

	export let vodPlayer: VodPlayerCore
	export let plugin: VideoInfoPlugin
</script>

<!-- 品牌信息 -->
<BrandInfo {vodPlayer} {plugin} />

<!-- 视频标题 -->
<VideoTitle {vodPlayer} {plugin} />

<!-- 视频描述 -->
<VideoDescription {vodPlayer} {plugin} />
