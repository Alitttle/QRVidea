<script lang="ts">
	import PlayerIcon from '@/components/icon/player-icon.svelte'
	import type { SuperActionPlugin } from '../super-action'
	import type VodPlayerCore from '@/core/vod-player-core'
	import { useAppendPlayer } from '@/hooks/use-player/use-append-player'
	import { tick, type ComponentEvents } from 'svelte'
	import PlayerButton from '@/components/Button.svelte'
	import { getTopRightButtonBasicStyle } from '@/hooks/use-player/use-style'
	import { useRootResizeObserver } from '@/hooks/use-player/use-resize-observer'
	import { useInteractiveTrigger } from '@/hooks/use-player/use-player-trigger'
	import PlayerCardLayer from '@/components/player-layer/card-layer.svelte'
	import { TriggerMethod } from '@/interface'
	import defaultShoppableImage from '../images/default-shoppable.png'

	export let vodPlayer: VodPlayerCore
	export let plugin: SuperActionPlugin

	const { isOpen, shoppable } = plugin.store
	const {
		name,
		description,
		image,
		link,
		country,
		currencySymbol,
		price,
		productButtonText,
		buttonColor,
		buttonTextColor,
		triggerText,
		isClickShow,
		isAutoShow,
		autoShowTime,
		isLoopShow,
		loopShowTime
	} = $shoppable || ({} as { [key: string]: undefined })

	// 挂件区
	const { appendTopRightPendant } = useAppendPlayer(vodPlayer)
	function onTriggerButtonMounted(data: ComponentEvents<PlayerButton>['mounted']) {
		appendTopRightPendant(data.detail)
	}

	// 卡片区
	const { appendToBottomLeftCard } = useAppendPlayer(vodPlayer)
	function onCardLayerMounted(data: ComponentEvents<PlayerCardLayer>['mounted']) {
		appendToBottomLeftCard(data.detail)
	}

	/** 触发按钮样式 */
	let triggerButtonTheme: Record<string, string> = {}
	let triggerButtonStyle: Record<string, string> = {}
	async function getButtonStyle(bg: string | undefined, color: string | undefined) {
		await tick()
		const basicStyle = getTopRightButtonBasicStyle(vodPlayer)
		if (!bg || !color) {
			triggerButtonStyle = basicStyle
			return
		}
		triggerButtonTheme = {
			background: bg,
			color: color
		}
		triggerButtonStyle = Object.assign(basicStyle, triggerButtonTheme)
	}

	$: getButtonStyle($buttonColor, $buttonTextColor)

	useRootResizeObserver(vodPlayer, () => {
		getButtonStyle($buttonColor, $buttonTextColor)
	})

	// 触发
	const { showLayer, openLayer, closeLayer } = useInteractiveTrigger({
		vodPlayer,
		isAutoShow,
		autoShowTime,
		isLoopShow,
		loopShowTime,
		layerIsIndependent: true
	})

	// 打开卡片
	function openCardLayer() {
		openLayer(TriggerMethod.Click)
	}

	// 关闭卡片
	function closeCardLayer() {
		closeLayer()
	}
</script>

{#if isOpen && $shoppable}
	{#if $isOpen && $isClickShow}
		<PlayerButton
			class="kwplayer-super-action-button"
			style={triggerButtonStyle}
			on:mounted={onTriggerButtonMounted}
			on:click={openCardLayer}
		>
			<span>{$triggerText}</span>
		</PlayerButton>
	{/if}
	{#if $showLayer}
		<PlayerCardLayer
			{vodPlayer}
			on:mounted={onCardLayerMounted}
			calcClass=".kwplayer-subtitle-text"
		>
			<div class="kwplayer-super-action-shoppable-card">
				<div class="kwplayer-super-action-shoppable-card__img-box">
					<img src={$image || defaultShoppableImage} alt={$description} />
				</div>
				<div class="kwplayer-super-action-shoppable-card__info">
					<div class="kwplayer-super-action-shoppable-card__info-content">
						<div class="kwplayer-super-action-shoppable-card__name">{$name}</div>
						<div class="kwplayer-super-action-shoppable-card__desc">{$description}</div>
					</div>
					{#if $country && $currencySymbol && Number($price)}
						<div class="kwplayer-super-action-shoppable-card__price">
							<div class="kwplayer-super-action-shoppable-card__price-text">
								{$currencySymbol}{$price}
							</div>
						</div>
					{/if}
					<a
						href={$link}
						target="_blank"
						rel="noopener noreferrer"
						class="kwplayer-super-action-shoppable-card__button"
						style="background:{$buttonColor};color:{$buttonTextColor};"
					>
						{$productButtonText}
					</a>
				</div>
				<button class="kwplayer-super-action-shoppable-card__close" on:click={closeCardLayer}>
					<PlayerIcon icon="close" iconClass="kwplayer-super-action-shoppable-card__close__icon" />
				</button>
			</div>
		</PlayerCardLayer>
	{/if}
{/if}

<style lang="scss">
	button {
		padding: unset !important;
		margin: unset !important;
	}
	.kwplayer-super-action-shoppable-card {
		position: relative;
		width: 283px;
		height: 126px;
		border-radius: 8px;
		background: #ffffff;

		/* 自动布局 */
		display: flex;
		align-items: center;
		padding: 8px;

		box-sizing: border-box;
		box-shadow: 0px 0px 10px 0px rgba(0, 0, 0, 0.2);

		.kwplayer-super-action-shoppable-card__img-box {
			width: 41.2%;
			height: 110px;
			border-radius: 6px;
			overflow: hidden;

			img {
				width: 100%;
				height: 100%;
				border-radius: 6px;
				object-fit: cover;
			}
		}

		.kwplayer-super-action-shoppable-card__info {
			width: 58.8%;
			height: 100%;
			padding: 0 0 0 8px;
			display: flex;
			flex-direction: column;
			justify-content: space-around;

			.kwplayer-super-action-shoppable-card__info-content {
				height: 100%;
				height: 51px;

				.kwplayer-super-action-shoppable-card__name {
					width: 149px;
					height: 23px;

					font-size: 14px;
					font-weight: bold;
					line-height: 18px;
					letter-spacing: 0px;

					/* 黑紫 */
					color: #100146;

					/** 多行文本省略 */
					display: -webkit-box;
					-webkit-line-clamp: 1;
					-webkit-box-orient: vertical;
					overflow: hidden;
				}

				.kwplayer-super-action-shoppable-card__desc {
					width: 149px;

					font-size: 10px;
					line-height: 16px;
					font-weight: normal;
					letter-spacing: 0px;

					/* 黑紫 */
					color: #100146;

					/** 多行文本省略 */
					display: -webkit-box;
					-webkit-line-clamp: 2;
					-webkit-box-orient: vertical;
					overflow: hidden;
				}
			}

			.kwplayer-super-action-shoppable-card__price {
				width: 149px;
				height: 24.66%;
				display: flex;
				align-items: center;

				.kwplayer-super-action-shoppable-card__price-text {
					color: #f74c4c;
					font-size: 14px;
					display: -webkit-box;
					-webkit-line-clamp: 1;
					-webkit-box-orient: vertical;
					overflow: hidden;
				}
			}

			.kwplayer-super-action-shoppable-card__button {
				/* 自动布局子元素 */
				width: 112px;
				height: 30px;
				padding: 0 10px 0 10px;
				line-height: 30px;
				text-align: center;
				border-radius: 20px;

				/** 字体 */
				font-size: 14px;
				text-decoration: none;

				/** 多行省略 */
				display: -webkit-box;
				-webkit-line-clamp: 1;
				-webkit-box-orient: vertical;
				overflow: hidden;
			}
		}
	}
	.kwplayer-super-action-shoppable-card__close {
		border: none;
		position: absolute;
		left: calc(100% - 10px);
		top: -10px;
		width: 20px;
		height: 20px;
		border-radius: 10px;
		background: rgba(0, 0, 0, 0.7);
		color: #ffffff;

		/** svg 居中 */
		display: flex;
		justify-content: center;
		align-items: center;

		&:hover {
			cursor: pointer;
		}
	}
</style>
