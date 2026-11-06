<script lang="ts">
	import { randomStr } from '@/common/utils/utils'
	import { smoothInputIntoView } from './hooks/use-form-smooth'

	/** 选项 */
	export let options: any[] = []
	/** 绑定值 */
	export let value: any = undefined

	const name = randomStr()

	function onFocus() {
		smoothInputIntoView()
	}
</script>

<div class="kwplayer-radio-group">
	{#each options as option, index (index)}
		<label class="kwplayer-radio-label" class:kwplayer-radio-label--checked={value === option}>
			<div class="kwplayer-radio-label__input">
				<input
					type="radio"
					class="kwplayer-radio-label__native"
					{name}
					value={option}
					bind:group={value}
					on:focus={onFocus}
				/>
			</div>
			<div class="kwplayer-radio-label__text">{option}</div>
		</label>
	{/each}
</div>

<style global lang="scss">
	.kwplayer-radio-label {
		display: flex;
		cursor: pointer;
		margin-bottom: 12px;
		align-items: center;

		&:last-of-type {
			margin-bottom: 0 !important;
		}
	}
	.kwplayer-radio-label__input {
		width: 16px;
		height: 16px;
		border-radius: 50%;
		box-sizing: border-box;
		border: 1px solid #fff;
		margin-right: 12px;
		overflow: hidden;
	}
	.kwplayer-radio-label__native {
		position: absolute;
		z-index: -1;
		width: 0;
		height: 0;
		margin: 0;
		outline: none;
		opacity: 0;
	}

	.kwplayer-radio-label--checked {
		.kwplayer-radio-label__input {
			border-color: var(--kw-primary-color);
			background-color: var(--kw-primary-color);
		}
	}

	.kwplayer-radio-label__text {
		flex: 1;
		color: #fff;
		font-size: 14px;
		word-break: break-word;
	}

	.kwplayer-player-layer--size-small,
	.kwplayer-player-layer--size-middle {
		.kwplayer-radio-label {
			margin-bottom: 8px;
		}
		.kwplayer-radio-label__input {
			width: 12px;
			height: 12px;
			margin-right: 10px;
		}
		.kwplayer-radio-label__text {
			font-size: 12px;
		}
	}

	.kwplayer-player-layer--size-large,
	.kwplayer-player-layer--mobile {
		.kwplayer-radio-label__input {
			width: 16px;
			height: 16px;
		}
	}
</style>
