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
	/** 最大长度 */
	export let maxlength: Optional<number> = undefined

	const formItemInject = getFormItemInjectData()
	const { formItemIsError } = formItemInject

	function onFocus() {
		formItemInject?.removeErrorMessage()
		smoothInputIntoView()
	}

	function onPointerDown(event: MouseEvent) {
		const target = event.currentTarget
		if (!(target instanceof HTMLTextAreaElement)) return
		event.preventDefault()
		target.focus({ preventScroll: true })
	}

	function onBlur() {
		formItemInject?.validateFormItem()
	}
</script>

<div class="kwplayer-form-textarea" class:kwplayer-form-textarea--error={$formItemIsError}>
	<textarea
		class="kwplayer-form-textarea__native"
		{placeholder}
		{disabled}
		bind:value
		on:focus={onFocus}
		on:blur={onBlur}
		on:pointerdown={onPointerDown}
		on:keydown|stopPropagation
	/>

	<div class="kwplayer-form-textarea__limit">{value.length}/{maxlength}</div>
</div>

<style global lang="scss">
	.kwplayer-form-textarea__native {
		display: block;
		width: 100%;
		padding: 0 16px;
		outline: none;
		border-radius: 8px;
		border: 1px solid transparent;
		font-size: 16px;
		resize: vertical;
		min-width: 0;
		background-color: #fff;
		box-sizing: border-box;
		font-family: inherit;
		color: #000000;
		outline: none !important;

		&::placeholder {
			color: rgb(16 1 70 / 40%);
		}
	}

	.kwplayer-form-textarea--error {
		.kwplayer-form-textarea__native {
			border-color: #f74c4c;
		}
	}

	.kwplayer-form-textarea__limit {
		position: absolute;
		font-size: 12px;
		bottom: -18px;
		color: #fff;
		right: 10px;
		pointer-events: none;
	}

	.kwplayer-player-layer--size-small {
		.kwplayer-form-textarea__native {
			padding: 8px 10px;
			font-size: 12px;
			border-radius: 3px;
		}
		.kwplayer-form-textarea__limit {
			font-size: 10px;
			right: 2px;
			bottom: -12px;
		}
	}

	.kwplayer-player-layer--size-middle {
		.kwplayer-form-textarea__native {
			padding: 8px 14px;
			font-size: 12px;
			border-radius: 4px;
		}
		.kwplayer-form-textarea__limit {
			font-size: 10px;
			right: 2px;
			bottom: -12px;
		}
	}

	.kwplayer-player-layer--size-large,
	.kwplayer-player-layer--mobile {
		.kwplayer-form-textarea__native {
			padding: 16px 24px;
			font-size: 16px;
			border-radius: 8px;
		}
		.kwplayer-form-textarea__limit {
			font-size: 14px;
			right: 10px;
			bottom: -20px;
		}
	}
</style>
