<script lang="ts">
	import { formatUrl } from '@/common/utils/utils'
	import PlayerButton from '@/components/Button.svelte'
	import PlayerLayer from '@/components/player-layer/player-layer.svelte'
	import type VodPlayerCore from '@/core/vod-player-core'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'
	import { useInteractiveTrigger } from '@/hooks/use-player/use-player-trigger'
	import { useRootResizeObserver } from '@/hooks/use-player/use-resize-observer'
	import { getTopRightButtonBasicStyle } from '@/hooks/use-player/use-style'
	import { TriggerMethod } from '@/interface'
	import { tick, type ComponentEvents } from 'svelte'
	import { get } from 'svelte/store'
	import type { SuperActionPlugin } from '../super-action'
	import { convertNewlinesToBr } from '@/common/utils/utils'

	export let vodPlayer: VodPlayerCore
	export let plugin: SuperActionPlugin

	const { appendTopRightPendant } = useAppendPlayer(vodPlayer)

	const {
		isOpen,
		isClickShow,
		buttonText,
		buttonColor,
		buttonTextColor,
		type,
		popupTitle,
		description,
		actionText,
		actionUrl,
		actionHtml
	} = plugin.store

	function onTriggerButtonMounted(data: ComponentEvents<PlayerButton>['mounted']) {
		appendTopRightPendant(data.detail)
	}

	/** 触发按钮样式 */
	let triggerButtonTheme: Record<string, string> = {}
	let triggerButtonStyle: Record<string, string> = {}
	async function getButtonStyle(bg = get(buttonColor), color = get(buttonTextColor)) {
		await tick()
		const basicStyle = getTopRightButtonBasicStyle(vodPlayer)
		triggerButtonTheme = {
			background: bg,
			color: color
		}
		triggerButtonStyle = Object.assign(basicStyle, triggerButtonTheme)
	}

	$: getButtonStyle($buttonColor, $buttonTextColor)

	useRootResizeObserver(vodPlayer, () => {
		getButtonStyle()
	})

	const { isPauseShow, isCompleteShow, isPopShow, popTime } = plugin.store
	const { showLayer, currentTriggerMethod, openLayer, closeLayer } = useInteractiveTrigger({
		vodPlayer,
		isPauseShow,
		isCompleteShow,
		isPopShow,
		popTime
	})

	// 点击时触发
	function onClickTriggerButton() {
		openLayer(TriggerMethod.Click)

		vodPlayer.reportData('super-action')
	}

	// 点击操作按钮
	function onClickActionButton() {
		if ($actionUrl) {
			window.open(formatUrl($actionUrl), '_blank')
		}
		vodPlayer.reportData('super-action')
	}

	export { openLayer, closeLayer }
</script>

<!-- 自定义 -->
{#if $isOpen && $isClickShow}
	<PlayerButton
		class="kwplayer-super-action-button"
		style={triggerButtonStyle}
		on:click={onClickTriggerButton}
		on:mounted={onTriggerButtonMounted}
	>
		<span>{$buttonText}</span>
	</PlayerButton>
{/if}
<PlayerLayer
	{vodPlayer}
	bind:visible={$showLayer}
	triggerMethod={$currentTriggerMethod}
	showSkip={true}
>
	{#if $type === 'text'}
		<div class="kwplayer-super-action-layer-text">
			<div class="kwplayer-super-action-layer__title">{$popupTitle}</div>
			<div class="kwplayer-super-action-layer__description">
				{@html convertNewlinesToBr($description)}
			</div>
			<PlayerButton
				class="kwplayer-super-action-layer__button"
				style={triggerButtonTheme}
				on:click={onClickActionButton}
			>
				{$actionText}
			</PlayerButton>
		</div>
	{/if}

	{#if $type === 'html'}
		<div class="kwplayer-super-action-layer-html">{@html $actionHtml}</div>
	{/if}
</PlayerLayer>

<style global lang="scss">
	.kwplayer-super-action-layer-text {
		text-align: center;
	}
	.kwplayer-super-action-button {
		height: auto;
		line-height: 1;
		order: 1;
	}

	.kwplayer-super-action-layer__title {
		font-size: 20px;
		color: #fff;
		margin-bottom: 16px;
		font-weight: bold;
	}

	.kwplayer-super-action-layer__description {
		min-height: 40px;
		font-size: 14px;
		color: #fff;
		margin-bottom: 16px;
		word-break: break-word;
	}

	.kwplayer-super-action-layer__button {
		width: 100%;
		max-width: 240px;
	}
</style>
