<script lang="ts">
	import PlayerButton from '@/components/Button.svelte'
	import FormCheckboxGroup from '@/components/player-form/form-checkbox-group.svelte'
	import FormInput from '@/components/player-form/form-input.svelte'
	import FormItem from '@/components/player-form/form-item.svelte'
	import FormRadioGroup from '@/components/player-form/form-radio-group.svelte'
	import FormTextarea from '@/components/player-form/form-textarea.svelte'
	import FormWrap from '@/components/player-form/form-wrap.svelte'
	import PlayerLayer from '@/components/player-layer/player-layer.svelte'
	import type VodPlayerCore from '@/core/vod-player-core'
	import type { TriggerMethod } from '@/interface'
	import request from '@packages/utils/js/request'
	import { tick, onMount } from 'svelte'
	import { get, type Writable } from 'svelte/store'
	import {
		FULL_NAME_KEY,
		useInquiryFormData,
		useInquiryFormRules,
		WHATSAPP_KEY
	} from '../hooks/use-inquiry-form'
	import type { InquiryFormPlugin } from '../inquiry-form'
	import { InquiryFormFieldType, InquiryFormTemplate } from '../types'
	import { useWritableSubscribe } from '@/hooks/use-svelte'

	export let vodPlayer: VodPlayerCore
	export let plugin: InquiryFormPlugin
	export let showLayer: Writable<boolean>
	export let currentTriggerMethod: TriggerMethod

	const { preview, token } = vodPlayer.store
	const {
		formId,
		title,
		formFields,
		buttonText,
		submitButtonColor,
		submitButtonTextColor,
		privacyText,
		avatarUrl,
		introduction,
		template
	} = plugin.store

	const { formData, initFormData, getSubmitData, saveFormDataToStorage, clearFormDataStorage } =
		useInquiryFormData({ formFields })
	const { formRules } = useInquiryFormRules({ formFields })

	/**
	 * 初始化表单数据，优先从本地存储恢复
	 */
	function initFormDataWithStorage() {
		const id = get(formId)
		if (id) {
			initFormData(id)
		} else {
			initFormData()
		}
	}

	// 设置表单数据操作方法到插件
	onMount(() => {
		plugin.setFormDataMethods(saveFormDataToStorage, clearFormDataStorage, initFormData)
	})

	// 监听表单ID变化，初始化表单数据
	useWritableSubscribe(formId, (id) => {
		if (id) {
			initFormData(id)
		}
	})

	// 监听表单数据变化，自动保存到本地存储
	useWritableSubscribe(formData, () => {
		const id = get(formId)
		if (id) {
			saveFormDataToStorage(id)
		}
	})

	// 监听表单显示状态，初始化表单数据
	useWritableSubscribe(showLayer, (visible) => {
		if (visible) {
			initFormDataWithStorage()
		}
	})

	function getPlaceholder(fieldName: string, isRequire: boolean) {
		return `${fieldName}${isRequire ? '*' : ''}`
	}

	/** 触发按钮样式 */
	let submitButtonStyle: Record<string, string> = {}
	async function getSubmitButtonStyle(
		background = get(submitButtonColor),
		color = get(submitButtonTextColor)
	) {
		await tick()
		submitButtonStyle = {
			background,
			color
		}
	}
	$: getSubmitButtonStyle($submitButtonColor, $submitButtonTextColor)

	let formRef: FormWrap

	async function onClickSubmit() {
		formRef.callbackSubmit()
		await tick()
		// 检查是否有验证错误（假设错误字段有 'kwplayer-form-item--error' 类）
		const errorElements = document.querySelectorAll('.kwplayer-form-input--error')
		if (errorElements.length > 0) {
			// 滚动到第一个错误元素
			errorElements[0].scrollIntoView({
				behavior: 'smooth',
				block: 'center'
			})
		}
	}

	let submiting = false
	async function submitForm() {
		try {
			const submitData = getSubmitData()

			if (!$preview) {
				await request.post(
					`${vodPlayer.getApiDomain()}/vod/user-form-list/submit-form`,
					{
						formId: $formId,
						formFields: submitData,
						submitMethod: currentTriggerMethod,
						referer: location.href
					},
					{
						headers: {
							Authorization: `Bearer ${$token}`
						}
					}
				)

				plugin.setComputedId($formId)
				vodPlayer.player?.showToast({
					content: 'Submitted successfully'
				})
			}

			vodPlayer.reportData('submission')
			showLayer.set(false)
			vodPlayer.play()
		} catch (error: any) {
			console.error(error)
			vodPlayer.player?.showToast({
				content: error?.response.data.message
			})
			vodPlayer.sendQos({
				message: `submit form error: ${error?.response.data.message}`
			})
		}
	}
</script>

<PlayerLayer
	{vodPlayer}
	bind:visible={$showLayer}
	bind:triggerMethod={currentTriggerMethod}
	showSkip={vodPlayer.renderIsMobile || !!vodPlayer.playerOptions?.forceMobile}
	useWhiteBg={true}
	showRightContent={!!($avatarUrl || $introduction) &&
		$template === InquiryFormTemplate.RightPerson}
>
	<div class="kwplayer-inquiry-form-panel__title">{$title}</div>
	<FormWrap
		bind:this={formRef}
		{formData}
		{formRules}
		bind:isSubmiting={submiting}
		submitAction={submitForm}
	>
		{#each $formFields as item (item.fieldId)}
			{#if item.fieldName === FULL_NAME_KEY}
				<!-- 姓名 -->
				<div class="kwplayer-inquiry-form-panel__full-name">
					<FormItem formField={`${item.fieldId}-1`}>
						<FormInput
							placeholder={getPlaceholder('First name', item.isRequire)}
							bind:value={$formData[`${item.fieldId}-1`]}
						/>
					</FormItem>
					<FormItem formField={`${item.fieldId}-2`}>
						<FormInput
							placeholder={getPlaceholder('Last name', item.isRequire)}
							bind:value={$formData[`${item.fieldId}-2`]}
						/>
					</FormItem>
				</div>
			{:else if item.fieldType === InquiryFormFieldType.Text}
				<!-- 文本 -->
				<FormItem
					formField={item.fieldId}
					isConvertToNumber={item.fieldName === WHATSAPP_KEY && !item.isUpdatable}
				>
					<FormInput
						placeholder={getPlaceholder(item.fieldName, item.isRequire)}
						bind:value={$formData[item.fieldId]}
					/>
				</FormItem>
			{:else if item.fieldType === InquiryFormFieldType.Textarea}
				<!-- 多行文本 -->
				<FormItem formField={item.fieldId}>
					<FormTextarea
						placeholder={getPlaceholder(item.fieldName, item.isRequire)}
						maxlength={500}
						bind:value={$formData[item.fieldId]}
					/>
				</FormItem>
			{:else if item.fieldType === InquiryFormFieldType.Radio}
				<!-- 单选 -->
				<FormItem formField={item.fieldId} label={getPlaceholder(item.fieldName, item.isRequire)}>
					<FormRadioGroup options={item.options} bind:value={$formData[item.fieldId]} />
				</FormItem>
			{:else if item.fieldType === InquiryFormFieldType.Checkbox}
				<!-- 多选 -->
				<FormItem formField={item.fieldId} label={getPlaceholder(item.fieldName, item.isRequire)}>
					<FormCheckboxGroup options={item.options} bind:value={$formData[item.fieldId]} />
				</FormItem>
			{/if}
		{/each}
	</FormWrap>

	<div slot="right-content" class="kwplayer-inquiry-form-panel__right">
		{#if $avatarUrl}
			<img src={$avatarUrl} alt="" class="kwplayer-inquiry-form-panel__right__avatar" />
		{/if}
		{#if $introduction}
			<div class="kwplayer-inquiry-form-panel__right__text">{$introduction}</div>
		{/if}
	</div>

	<div slot="body-bottom" class="kwplayer-inquiry-form-panel__bottom">
		{#if $privacyText}
			<div class="kwplayer-inquiry-form-panel__privacy">{$privacyText}</div>
		{/if}

		<PlayerButton
			class="kwplayer-inquiry-form-panel__submit"
			style={submitButtonStyle}
			block
			loading={submiting}
			on:click={onClickSubmit}
		>
			{$buttonText}
		</PlayerButton>
	</div>
</PlayerLayer>

<style global lang="scss">
	.kwplayer-inquiry-form-panel__title {
		font-size: 14px;
		line-height: 1.4;
		color: #100146;
		text-align: center;
	}

	.kwplayer-inquiry-form-panel__full-name {
		display: flex;
		gap: 14px;

		.kwplayer-form-item-new {
			flex: 1;
		}
	}

	.kwplayer-inquiry-form-panel__bottom {
		margin-top: 14px;
	}

	.kwplayer-inquiry-form-panel__privacy {
		font-size: 16px;
		color: #100146;
		margin-bottom: 5px;
		text-align: center;
		word-break: break-word;
	}

	.kwplayer-inquiry-form-panel__right__avatar {
		object-fit: cover;
		border-radius: 50%;
	}
	.kwplayer-inquiry-form-panel__right__text {
		color: #100146;
		word-break: break-word;
	}

	.kwplayer-player-layer--size-small {
		.kwplayer-inquiry-form-panel__title {
			margin-bottom: 12px;
		}
		.kwplayer-inquiry-form-panel__title {
			font-size: 13px;
		}
		.kwplayer-inquiry-form-panel__submit {
			height: 26px;
			line-height: 26px;
			font-size: 12px;
		}
		.kwplayer-inquiry-form-panel__bottom {
			margin-top: 12px;
		}
		.kwplayer-inquiry-form-panel__privacy {
			font-size: 12px;
		}
	}

	.kwplayer-player-layer--size-middle {
		.kwplayer-inquiry-form-panel__title {
			margin-bottom: 14px;
		}
		.kwplayer-inquiry-form-panel__title {
			font-size: 17px;
		}
		.kwplayer-inquiry-form-panel__submit {
			height: 36px;
			line-height: 36px;
			font-size: 12px;
		}
		.kwplayer-inquiry-form-panel__bottom {
			margin-top: 14px;
		}
		.kwplayer-inquiry-form-panel__privacy {
			font-size: 12px;
		}
		.kwplayer-inquiry-form-panel__right__avatar {
			width: 120px;
			height: 120px;
			margin-bottom: 14px;
		}
		.kwplayer-inquiry-form-panel__right__text {
			font-size: 14px;
			line-height: 21px;
			width: 120px;
		}
	}

	.kwplayer-player-layer--size-large {
		.kwplayer-inquiry-form-panel__right__avatar {
			width: 208px;
			height: 208px;
			margin-bottom: 20px;
		}
		.kwplayer-inquiry-form-panel__right__text {
			font-size: 16px;
			line-height: 24px;
			width: 208px;
		}
	}

	.kwplayer-player-layer--mobile {
		.kwplayer-inquiry-form-panel__right {
			background: #fff;
			border-radius: 8px;
			display: flex;
			flex-direction: column;
			justify-content: center;
			align-items: center;
			padding: 24px;
		}
		.kwplayer-inquiry-form-panel__right__avatar {
			width: 280px;
			height: 280px;
		}
		.kwplayer-inquiry-form-panel__right__text {
			font-size: 16px;
			line-height: 24px;
		}
		.kwplayer-inquiry-form-panel__right__avatar + .kwplayer-inquiry-form-panel__right__text {
			margin-top: 24px;
		}
	}

	.kwplayer-player-layer--size-large,
	.kwplayer-player-layer--mobile {
		.kwplayer-inquiry-form-panel__title {
			margin-bottom: 24px;
		}
		.kwplayer-inquiry-form-panel__title {
			font-size: 30px;
		}

		.kwplayer-inquiry-form-panel__submit {
			height: 66px;
			line-height: 66px;
			font-size: 16px;
			border-radius: 33px;
		}
		.kwplayer-inquiry-form-panel__bottom {
			margin-top: 24px;
		}
	}
</style>
