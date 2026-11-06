<script lang="ts">
	import PlayerIcon from '../icon/player-icon.svelte'
	import { smoothInputIntoView } from './hooks/use-form-smooth'

	/** 选项 */
	export let options: any[] = []
	/** 绑定值 */
	export let value: any[] = []

	function onChange(event: Event) {
		const elem = event.target as HTMLInputElement
		const { checked } = event.target as HTMLInputElement
		const val = Number(elem.value)
		if (checked) {
			value = [...value, val]
		} else {
			value = value.filter((item: any) => item !== val)
		}
	}

	function onFocus() {
		smoothInputIntoView()
	}
</script>

<div class="kwplayer-checkbox-group">
	{#each options as option, index (index)}
		<label
			class="kwplayer-checkbox-label"
			class:kwplayer-checkbox-label--checked={value.includes(index)}
		>
			<div class="kwplayer-checkbox-label__input">
				<input
					type="checkbox"
					class="kwplayer-checkbox-label__native"
					value={index}
					on:change={onChange}
					on:focus={onFocus}
				/>
				<PlayerIcon icon="checked" iconClass="kwplayer-checkbox-label__input__icon" />
			</div>
			<div class="kwplayer-checkbox-label__text">{option}</div>
		</label>
	{/each}
</div>

<style global lang="scss">
	.kwplayer-checkbox-label {
		display: flex;
		cursor: pointer;
		margin-bottom: 12px;
		align-items: center;

		&:last-of-type {
			margin-bottom: 0 !important;
		}
	}
	.kwplayer-checkbox-label__input {
		width: 16px;
		height: 16px;
		border-radius: 2px;
		box-sizing: border-box;
		border: 1px solid #fff;
		margin-right: 12px;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.kwplayer-checkbox-label__input__icon {
		color: #fff;
		font-size: 12px;
		display: flex;
		line-height: 1;
		opacity: 0;
	}
	.kwplayer-checkbox-label__native {
		position: absolute;
		z-index: -1;
		width: 0;
		height: 0;
		margin: 0;
		outline: none;
		opacity: 0;
	}

	.kwplayer-checkbox-label--checked {
		.kwplayer-checkbox-label__input {
			border-color: var(--kw-primary-color);
			background-color: var(--kw-primary-color);
		}
		.kwplayer-checkbox-label__input__icon {
			opacity: 1;
		}
	}

	.kwplayer-checkbox-label__text {
		flex: 1;
		color: #fff;
		font-size: 14px;
		word-break: break-word;
	}

	.kwplayer-player-layer--size-small,
	.kwplayer-player-layer--size-middle {
		.kwplayer-checkbox-label {
			margin-bottom: 8px;
		}
		.kwplayer-checkbox-label__input {
			width: 12px;
			height: 12px;
			margin-right: 10px;
		}
		.kwplayer-checkbox-label__text {
			font-size: 12px;
		}
	}

	.kwplayer-player-layer--size-large,
	.kwplayer-player-layer--mobile {
		.kwplayer-checkbox-label__input {
			width: 16px;
			height: 16px;
		}
		.kwplayer-checkbox-label__input__icon {
			font-size: 16px;
		}
	}
</style>
