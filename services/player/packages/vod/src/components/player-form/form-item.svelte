<script lang="ts">
	import { looseGet } from '@/common/utils/svelte'
	import Schema, { type RuleItem } from 'async-validator'
	import { onDestroy, onMount, setContext } from 'svelte'
	import { derived, writable } from 'svelte/store'
	import {
		FORM_ITEM_PROVIDE_KEY,
		getFormWrapInjectData,
		type FormItemInjectData
	} from './hooks/use-form-provide'
	import type { FormValidateOptions } from './types'
	import type { Optional } from '@/types'

	/** 该节点属于表单数据中的哪个字段 */
	export let formField: string | number = ''
	/** 节点名 */
	export let label: Optional<string> = undefined
	/** 是否需要转成number */
	export let isConvertToNumber = false

	const formWrapInject = getFormWrapInjectData()

	/** 表单节点异常信息 */
	const itemErrorMessage = writable<string | undefined>()

	/** 表单节点是否异常 */
	const formItemIsError = derived(itemErrorMessage, ($itemErrorMessage) => !!$itemErrorMessage)

	/** 设置异常提示 */
	function setErrorMessage(message: string | undefined): void {
		itemErrorMessage.set(message)
	}

	/** 移除异常提示 */
	function removeErrorMessage() {
		itemErrorMessage.set(undefined)
	}

	/**
	 * 验证当前节点
	 * @param validateOptions
	 */
	async function validateFormItem(validateOptions: FormValidateOptions = {}): Promise<void> {
		const showErrorMessage = validateOptions.showErrorMessage ?? true

		// 当前节点验证的字段名
		const validateField = formField
		const formDataVal = looseGet(formWrapInject?.formData)
		const formRulesVal = looseGet(formWrapInject?.formRules)

		// 当前验证规则
		let currentRules: RuleItem[] = []
		if (formRulesVal && validateField && formRulesVal[validateField]) {
			let ruleVal = formRulesVal[validateField]
			if (!Array.isArray(ruleVal)) {
				ruleVal = [ruleVal]
			}
			currentRules.push(...ruleVal)
		}

		// 当前验证数据
		let currentData: unknown
		if (formDataVal && validateField) {
			currentData = formDataVal[validateField]
			if (isConvertToNumber) {
				currentData = currentData ? Number(currentData) : currentData
			}
		}

		// 创建验证对象
		const descriptor = {
			field: currentRules
		}
		const validateVal = {
			field: currentData
		}
		const validator = new Schema(descriptor)

		// 执行验证
		let message: string | undefined
		validator.validate(validateVal, (errors) => {
			if (errors && errors.length) {
				message = errors[0].message
			}
		})

		// 验证失败则提示
		if (showErrorMessage) {
			setErrorMessage(message)
		}

		return new Promise((resolve, reject) => {
			if (typeof message === 'undefined') {
				resolve()
			} else {
				reject(new Error(message))
			}
		})
	}

	const injectData: FormItemInjectData = {
		itemErrorMessage,
		formItemIsError,
		setErrorMessage,
		removeErrorMessage,
		validateFormItem
	}
	setContext(FORM_ITEM_PROVIDE_KEY, injectData)

	onMount(() => {
		if (formWrapInject) {
			formWrapInject.addFormItem(injectData)
		}
	})

	onDestroy(() => {
		if (formWrapInject) {
			formWrapInject.removeFormItem(injectData)
		}
	})
</script>

<div class="kwplayer-form-item-new">
	{#if label}
		<div class="kwplayer-form-item-new__label">{label}</div>
	{/if}
	<slot />

	{#if $itemErrorMessage}
		<div class="kwplayer-form-item-new__error">{$itemErrorMessage}</div>
	{/if}
</div>

<style global lang="scss">
	.kwplayer-form-item-new {
		margin-bottom: 14px;
		position: relative;
	}

	.kwplayer-form-item-new__label {
		color: #fff;
		margin-bottom: 8px;
		font-size: 14px;
	}

	.kwplayer-form-item-new__error {
		position: absolute;
		top: calc(100% + 2px);
		left: 0;
		font-size: 12px;
		line-height: 1;
		color: #f74c4c;
	}

	.kwplayer-player-layer--size-small {
		.kwplayer-form-item-new {
			margin-bottom: 12px;
		}
		.kwplayer-form-item-new__label {
			font-size: 12px;
			margin-bottom: 2px;
		}
	}

	.kwplayer-player-layer--size-middle {
		.kwplayer-form-item-new {
			margin-bottom: 14px;
		}
		.kwplayer-form-item-new__label {
			font-size: 12px;
			margin-bottom: 4px;
		}
	}

	.kwplayer-player-layer--size-large,
	.kwplayer-player-layer--mobile {
		.kwplayer-form-item-new {
			margin-bottom: 24px;
		}
		.kwplayer-form-item-new__label {
			font-size: 20px;
			margin-bottom: 8px;
		}
	}
</style>
