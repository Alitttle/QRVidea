import type { Lang } from '../composables/detectAppLang'
import { formatAppI18nMessage } from '../composables/useAppI18n'

/** 与 polyv-cuplayer-node `ViewerFormValidationCode` 一致 */
export const VIEWER_FORM_VALIDATION_CODE_TO_I18N_KEY: Record<string, string> = {
  VIEWER_FORM_FIELD_REQUIRED: 'vfFieldRequired',
  VIEWER_FORM_TEXT_MAX_LENGTH: 'vfTextMaxLength',
  VIEWER_FORM_PHONE_INVALID: 'vfPhoneInvalid',
  VIEWER_FORM_EMAIL_INVALID: 'vfEmailInvalid',
  VIEWER_FORM_RADIO_OUT_OF_RANGE: 'vfRadioOutOfRange',
  VIEWER_FORM_CHECKBOX_ILLEGAL_OPTION: 'vfCheckboxIllegalOption',
  VIEWER_FORM_REGION_OUT_OF_RANGE: 'vfRegionOutOfRange',
  VIEWER_FORM_IMAGE_INVALID_URL: 'vfImageInvalidUrl',
}

export type ViewerFormValidationErrorBody = {
  statusCode?: number
  message?: string
  code?: string
  params?: Record<string, string | number>
}

function pickFetchErrorData(error: unknown): ViewerFormValidationErrorBody | null {
  const e = error as {
    data?: ViewerFormValidationErrorBody
    response?: { _data?: ViewerFormValidationErrorBody }
  }
  if (e?.data && typeof e.data === 'object') return e.data as ViewerFormValidationErrorBody
  const nested = e?.response?._data
  if (nested && typeof nested === 'object') return nested as ViewerFormValidationErrorBody
  return null
}

function normalizeParams(
  params: Record<string, string | number> | undefined
): Record<string, string | number> | undefined {
  if (!params) return undefined
  const out: Record<string, string | number> = {}
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue
    out[k] = typeof v === 'number' ? v : String(v)
  }
  return Object.keys(out).length ? out : undefined
}

/**
 * 将专栏/独立表单提交接口返回的校验错误转为当前语言的提示文案。
 * 无 `code` 时回退到 `message`（多为服务端中文兜底）。
 */
export function viewerFormSubmitErrorMessage(
  error: unknown,
  lang: Lang,
): string {
  const data = pickFetchErrorData(error)
  const code = data?.code
  const params = normalizeParams(data?.params)
  if (code && typeof code === 'string') {
    const i18nKey = VIEWER_FORM_VALIDATION_CODE_TO_I18N_KEY[code]
    if (i18nKey) {
      const localized = formatAppI18nMessage(lang, i18nKey, params)
      if (localized !== i18nKey) return localized
    }
  }
  const fallback = data?.message
  if (typeof fallback === 'string' && fallback.trim()) return fallback
  const errMsg = (error as Error)?.message
  if (typeof errMsg === 'string' && errMsg.trim()) return errMsg
  return formatAppI18nMessage(lang, 'vfSubmitGeneric')
}
