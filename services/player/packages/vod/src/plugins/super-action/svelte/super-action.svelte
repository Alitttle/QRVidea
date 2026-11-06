<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import type { SuperActionPlugin } from '../super-action'
	import Shoppable from './shoppable.svelte'
	import Customize from './customize.svelte'

	export let vodPlayer: VodPlayerCore
	export let plugin: SuperActionPlugin

	const { isOpen, superActionType, shoppable } = plugin.store
</script>

<!-- 自定义 -->
{#if $isOpen}
	{#if $superActionType === 'Customize'}
		<Customize {vodPlayer} {plugin} />
	{/if}
	{#if $superActionType === 'Shoppable' && $shoppable}
		<Shoppable {vodPlayer} {plugin} />
	{/if}
{/if}
