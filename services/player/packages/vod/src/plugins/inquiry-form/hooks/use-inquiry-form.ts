import { get, writable, type Writable } from 'svelte/store'
import { InquiryFormFieldType, type InquiryFormField } from '../types'
import { type Rules } from 'async-validator'
import { useWritableSubscribe } from '@/hooks/use-svelte'

export const FULL_NAME_KEY = 'First Name and Last Name'
export const EMAIL_KEY = 'Email'
export const WHATSAPP_KEY = 'WhatsApp'

// 表单数据存储的key前缀
export const FORM_DATA_STORAGE_KEY_PREFIX = 'VOD_FORM_DATA_'

/**
 * 表单数据存储 hook
 */
export const useFormDataStorage = () => {
	/**
	 * 获取表单数据的存储key
	 */
	function getFormDataStorageKey(formId: number): string {
		return `${FORM_DATA_STORAGE_KEY_PREFIX}${formId}`
	}

	/**
	 * 保存表单数据到sessionStorage
	 */
	function saveFormDataToStorage(formId: number, data: Record<string, any>) {
		try {
			if (formId && Object.keys(data).length > 0) {
				sessionStorage.setItem(getFormDataStorageKey(formId), JSON.stringify(data))
			}
		} catch (error) {
			console.error('Failed to save form data to sessionStorage:', error)
		}
	}

	/**
	 * 从sessionStorage获取表单数据
	 */
	function getFormDataFromStorage(formId: number): Record<string, any> | null {
		try {
			if (!formId) return null

			const storedData = sessionStorage.getItem(getFormDataStorageKey(formId))
			if (storedData) {
				return JSON.parse(storedData)
			}
		} catch (error) {
			console.error('Failed to get form data from sessionStorage:', error)
		}
		return null
	}

	/**
	 * 清除表单数据的存储
	 */
	function clearFormDataStorage(formId: number) {
		try {
			if (formId) {
				sessionStorage.removeItem(getFormDataStorageKey(formId))
			}
		} catch (error) {
			console.error('Failed to clear form data from sessionStorage:', error)
		}
	}

	return {
		saveFormDataToStorage,
		getFormDataFromStorage,
		clearFormDataStorage
	}
}

/**
 * 表单数据 hook
 */
export const useInquiryFormData = (options: { formFields: Writable<InquiryFormField[]> }) => {
	const { formFields } = options
	const formData = writable<Record<string, any>>({})
	const { saveFormDataToStorage, getFormDataFromStorage, clearFormDataStorage } =
		useFormDataStorage()

	/**
	 * 初始化表单数据
	 */
	function initFormData(formId?: number) {
		const data: Record<string, any> = {}

		get(formFields).forEach((fieldItem) => {
			const { fieldId, fieldType, fieldName } = fieldItem

			if (fieldName === FULL_NAME_KEY) {
				data[`${fieldId}-1`] = ''
				data[`${fieldId}-2`] = ''
				return
			}

			switch (fieldType) {
				case InquiryFormFieldType.Text:
				case InquiryFormFieldType.Textarea:
				case InquiryFormFieldType.Radio:
					data[fieldId] = ''
					break
				case InquiryFormFieldType.Checkbox:
					data[fieldId] = []
					break
			}
		})

		// 如果有存储的数据，则使用存储的数据
		if (formId) {
			const storedData = getFormDataFromStorage(formId)
			if (storedData) {
				// 合并存储的数据和默认数据，确保所有字段都有值
				Object.keys(storedData).forEach((key) => {
					if (key in data) {
						data[key] = storedData[key]
					}
				})
			}
		}

		formData.set(data)
	}

	useWritableSubscribe(formFields, () => initFormData())

	/**
	 * 保存当前表单数据到存储
	 */
	function saveCurrentFormData(formId: number) {
		if (formId) {
			saveFormDataToStorage(formId, get(formData))
		}
	}

	/**
	 * 获取提交的数据
	 */
	function getSubmitData() {
		type DataItem = {
			fieldId: number
			content?: string
			options?: string[]
		}
		const formDataVal = get(formData)

		const submitData: DataItem[] = []
		get(formFields).forEach(({ fieldId, fieldName, fieldType, options }) => {
			const data: DataItem = {
				fieldId
			}

			if (fieldName === FULL_NAME_KEY) {
				data.content = JSON.stringify({
					firstName: formDataVal[`${fieldId}-1`],
					lastName: formDataVal[`${fieldId}-2`]
				})
			} else {
				switch (fieldType) {
					case InquiryFormFieldType.Text:
					case InquiryFormFieldType.Textarea:
						data.content = formDataVal[fieldId]
						break
					case InquiryFormFieldType.Radio:
						if (formDataVal[fieldId] === '') {
							return
						}
						data.options = [formDataVal[fieldId]]
						break
					case InquiryFormFieldType.Checkbox:
						if (!formDataVal[fieldId] || formDataVal[fieldId].length === 0) {
							return
						}
						if (options) {
							data.options = formDataVal[fieldId].map((index: number) => {
								return options[index]
							})
						}
						break
				}
			}

			submitData.push(data)
		})

		return submitData
	}

	return {
		formData,
		initFormData,
		getSubmitData,
		saveFormDataToStorage: saveCurrentFormData,
		clearFormDataStorage
	}
}

/**
 * 表单验证规则 hook
 */
export const useInquiryFormRules = (options: { formFields: Writable<InquiryFormField[]> }) => {
	const { formFields } = options

	const formRules: Writable<Rules> = writable({})

	/**
	 * 生成表单验证
	 */
	function generateRules() {
		const rules: Rules = {}

		get(formFields).forEach((fieldItem) => {
			const { fieldId, fieldType, fieldName, isRequire, isUpdatable } = fieldItem

			// 名称字段
			if (fieldName === FULL_NAME_KEY) {
				rules[`${fieldId}-1`] = [
					{ required: isRequire, whitespace: true, message: `Please input first name` }
				]
				rules[`${fieldId}-2`] = [
					{ required: isRequire, whitespace: true, message: `Please input last name` }
				]
				return
			}

			// 邮箱字段
			if (fieldName === EMAIL_KEY) {
				rules[fieldId] = [
					{ type: 'string', message: `Please input ${fieldName}`, required: isRequire },
					{ type: 'email', message: 'Please enter a valid email address' }
				]
				return
			}

			// WhatsApp字段
			if (fieldName === WHATSAPP_KEY && !isUpdatable) {
				rules[fieldId] = [
					{ type: 'number', message: `Numbers only`, required: isRequire }
				]
				return
			}

			// 根据字段类型
			switch (fieldType) {
				case InquiryFormFieldType.Text:
					rules[fieldId] = [
						{ type: 'string', message: `Please input ${fieldName}`, required: isRequire }
					]
					break
				case InquiryFormFieldType.Textarea:
					rules[fieldId] = [
						{ type: 'string', message: `Please input ${fieldName}`, required: isRequire },
						{ max: 500, message: 'The content cannot exceed 500 characters' }
					]
					break
				case InquiryFormFieldType.Radio:
					rules[fieldId] = [
						{ type: 'string', message: `Please select ${fieldName}`, required: isRequire }
					]
					break
				case InquiryFormFieldType.Checkbox:
					rules[fieldId] = [
						{ type: 'array', message: `Please select ${fieldName}`, required: isRequire }
					]
					break
			}
		})

		formRules.set(rules)
	}

	useWritableSubscribe(formFields, generateRules)

	return {
		formRules,
		generateRules
	}
}
