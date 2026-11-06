<script lang="ts">
	import type VodPlayerCore from '@/core/vod-player-core'
	import { useSubtitleAppend } from '../hooks/use-subtitle-append'
	import { useSubtitleFontSize } from '../hooks/use-subtitle-font-size'
	import { useSubtitleSrt } from '../hooks/use-subtitle-srt'
	import { useSubtitleText } from '../hooks/use-subtittle-text'
	import type { SubtitlePlugin } from '../subtitle'
	import { objectToStyle } from '@/common/utils/utils'

	export let vodPlayer: VodPlayerCore
	export let plugin: SubtitlePlugin

	const { layoutIsMobile } = vodPlayer.store
	$: renderIsMobile = $layoutIsMobile
	const { subtitleOpened, subtitleEnabled, subtitleStyle: customSubtitleStyle } = plugin.store

	// 字幕节点创建位置
	const { subtitleTextRef, subtitleStyle } = useSubtitleAppend(vodPlayer)

	// 字幕文件加载
	useSubtitleSrt(vodPlayer, plugin)

	// 字幕内容
	const { currentSubtitle } = useSubtitleText(vodPlayer, plugin)

	// 字幕字体大小
	const { fontSize } = useSubtitleFontSize(vodPlayer)

	function getSubtitleBaseWidth() {
		const rootElement = vodPlayer.getRootElement()
		const rootWidth = rootElement?.clientWidth || 0
		const rootHeight = rootElement?.clientHeight || 0
		if (rootHeight > rootWidth) {
			return 510
		}
		return 1280
	}

	function getScaledCustomFontSize(rawFontSize?: string, _responsiveFontSize?: number) {
		if (!rawFontSize) {
			return undefined
		}
		const parsedFontSize = Number.parseFloat(rawFontSize)
		if (!Number.isFinite(parsedFontSize)) {
			return rawFontSize
		}
		const currentWidth = vodPlayer.getRootElement().clientWidth
		const baseWidth = getSubtitleBaseWidth()
		if (!currentWidth || !baseWidth) {
			return `${parsedFontSize}px`
		}
		const scale = Math.min(currentWidth / baseWidth, 1)
		return `${Number((parsedFontSize * scale).toFixed(2))}px`
	}

	let subtitleTextCustomStyle: Record<string, string> = {}
	let subtitleBackgroundStyle: Record<string, string> = {}
	let subtitleContainerStyle: Record<string, string> = {}
	let subtitleInnerClassName = 'kwplayer-subtitle-text__inner kwplayer-subtitle-text__inner--center'
	let scaledCustomFontSize: string | undefined

	$: {
		const textAlign = $customSubtitleStyle.textAlign ?? 'center'
		subtitleContainerStyle = {
			'justify-content':
				textAlign === 'left' ? 'flex-start' : textAlign === 'right' ? 'flex-end' : 'center'
		}
		subtitleInnerClassName = `kwplayer-subtitle-text__inner kwplayer-subtitle-text__inner--${textAlign}`
	}

	$: scaledCustomFontSize = getScaledCustomFontSize($customSubtitleStyle.fontSize, $fontSize)

	$: subtitleTextCustomStyle = {
		...($customSubtitleStyle.fontFamily ? { 'font-family': $customSubtitleStyle.fontFamily } : {}),
		...(scaledCustomFontSize ? { 'font-size': scaledCustomFontSize } : {}),
		...($customSubtitleStyle.fontColor ? { color: $customSubtitleStyle.fontColor } : {}),
		'text-align': $customSubtitleStyle.textAlign ?? 'center',
		...($customSubtitleStyle.webkitTextStroke
			? { '-webkit-text-stroke': $customSubtitleStyle.webkitTextStroke }
			: {})
	}

	$: subtitleBackgroundStyle = {
		...($customSubtitleStyle.backgroundColor
			? { 'background-color': $customSubtitleStyle.backgroundColor }
			: {}),
		...($customSubtitleStyle.webkitBackgroundClip
			? { '-webkit-background-clip': $customSubtitleStyle.webkitBackgroundClip }
			: {})
	}
</script>

{#if $currentSubtitle && $subtitleOpened && $subtitleEnabled}
	<div
		class="kwplayer-subtitle-text"
		class:kwplayer-subtitle-text--mobile={renderIsMobile}
		style={objectToStyle({
			'font-size': `${$fontSize}px`,
			...$subtitleStyle,
			...subtitleContainerStyle,
			...subtitleTextCustomStyle
		})}
		bind:this={$subtitleTextRef}
	>
		<div class={subtitleInnerClassName}>
			<span style={objectToStyle(subtitleBackgroundStyle)}>{$currentSubtitle}</span>
		</div>
	</div>
{/if}

<style global lang="scss">
	.kwplayer-subtitle-text {
		position: absolute;
		left: 0;
		color: #fff;
		pointer-events: none;
		width: 100%;
		font-size: 26px;
		display: flex;
		justify-content: center;
		line-height: 1.4;
		box-sizing: border-box;
		word-break: break-word;
		letter-spacing: 1px;
		z-index: 60;
		padding: 0 24px;
	}

	.kwplayer-subtitle-text__inner {
		max-width: 80%;
		width: fit-content;

		span {
			display: block;
			white-space: pre-wrap;
			background: rgba(8, 8, 8, 0.75);
			padding: 0.08em 0.3em;
		}
	}

	.kwplayer-subtitle-text__inner--left {
		max-width: 100%;
		margin-right: auto;
	}

	.kwplayer-subtitle-text__inner--center {
		max-width: 80%;
		margin: 0 auto;
	}

	.kwplayer-subtitle-text__inner--right {
		max-width: 100%;
		margin-left: auto;
	}

	.kplayer-video-wrap {
		.kwplayer-subtitle-text {
			position: absolute;
			left: 0;
			transform: translateY(-100%);
			padding-bottom: 18px;
		}
	}
</style>
