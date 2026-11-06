<script lang="ts">
	import type { Optional } from '@/types'
	import { getFormItemInjectData } from './hooks/use-form-provide'
	import { smoothInputIntoView } from './hooks/use-form-smooth'

	/** 绑定值 */
	export let value: any = ''
	/** 输入框描述 */
	export let placeholder: Optional<string> = undefined
	/** 是否禁用 */
	export let disabled = false

	const formItemInject = getFormItemInjectData()
	const { formItemIsError } = formItemInject

	function onFocus() {
		formItemInject?.removeErrorMessage()

		// 实现聚焦时向上滚动，露出后面的表单项
		smoothInputIntoView()
	}

	function onPointerDown(event: MouseEvent) {
		const target = event.currentTarget
		if (!(target instanceof HTMLInputElement)) return
		event.preventDefault()
		target.focus({ preventScroll: true })
	}

	function onBlur() {
		formItemInject?.validateFormItem()
	}
</script>

<div class="kwplayer-form-input" class:kwplayer-form-input--error={$formItemIsError}>
	<input
		class="kwplayer-form-input__native"
		{placeholder}
		{disabled}
		bind:value
		on:focus={onFocus}
		on:blur={onBlur}
		on:pointerdown={onPointerDown}
		on:keydown|stopPropagation
	/>
</div>

<style global lang="scss">
	.kwplayer-form-input__native {
		display: block;
		width: 100%;
		height: 40px;
		padding: 0 16px;
		outline: none;
		border-radius: 8px;
		border: 1px solid transparent;
		font-size: 16px;
		min-width: 0;
		color: #000000;
		outline: none !important;
		background-color: #fff;
		box-sizing: border-box;
		font-family: inherit;

		&::placeholder {
			color: rgb(16 1 70 / 40%);
		}
	}

	.kwplayer-form-input--error {
		.kwplayer-form-input__native {
			border-color: #f74c4c;
		}
	}

	.kwplayer-player-layer--size-small {
		.kwplayer-form-input__native {
			height: 24px;
			font-size: 12px;
			padding: 0 10px;
			border-radius: 3px;
		}
	}

	.kwplayer-player-layer--size-middle {
		.kwplayer-form-input__native {
			height: 32px;
			font-size: 12px;
			padding: 0 14px;
			border-radius: 4px;
		}
	}

	.kwplayer-player-layer--size-large,
	.kwplayer-player-layer--mobile {
		.kwplayer-form-input__native {
			height: 58px;
			font-size: 16px;
			padding: 0 24px;
			border-radius: 8px;
		}
	}
</style>
