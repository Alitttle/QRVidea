<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import ControlBar from './control-bar.svelte'
	import { useControlInteract } from './hooks/use-control-interact'
	import './styles/common.scss'

	export let vodPlayer: VodPlayerCore

	useControlInteract(vodPlayer)
</script>

<ControlBar vodPlayer={vodPlayer} />
