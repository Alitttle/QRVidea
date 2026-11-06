/** 表单校验规则：与 @polyv/vue-components ValidatorRules 兼容 */
export interface ValidatorRuleItem {
  required?: boolean
  message?: string
  /** Human label for default required message when `message` is omitted */
  label?: string
  [key: string]: unknown
}
export type ValidatorRules = Record<string, ValidatorRuleItem[]>

export type FormSubmitAction = (formData: Record<string, unknown>) => Promise<void>
