import { HttpException, HttpStatus } from '@nestjs/common';

/** 观众端表单校验错误码（与 cuplayer-watch `vf*` i18n 键对应） */
export const ViewerFormValidationCode = {
  FIELD_REQUIRED: 'VIEWER_FORM_FIELD_REQUIRED',
  TEXT_MAX_LENGTH: 'VIEWER_FORM_TEXT_MAX_LENGTH',
  PHONE_INVALID: 'VIEWER_FORM_PHONE_INVALID',
  EMAIL_INVALID: 'VIEWER_FORM_EMAIL_INVALID',
  RADIO_OUT_OF_RANGE: 'VIEWER_FORM_RADIO_OUT_OF_RANGE',
  CHECKBOX_ILLEGAL_OPTION: 'VIEWER_FORM_CHECKBOX_ILLEGAL_OPTION',
  REGION_OUT_OF_RANGE: 'VIEWER_FORM_REGION_OUT_OF_RANGE',
  IMAGE_INVALID_URL: 'VIEWER_FORM_IMAGE_INVALID_URL',
} as const;

export type ViewerFormValidationCodeType =
  (typeof ViewerFormValidationCode)[keyof typeof ViewerFormValidationCode];

export type ViewerFormValidationParams = Record<string, string | number>;

/**
 * 抛出 400，body 含稳定 `code` + `params` 供前端多语言；`message` 为中文兜底文案（旧客户端/内嵌页）。
 */
export function throwViewerFormValidationError(
  code: ViewerFormValidationCodeType,
  params: ViewerFormValidationParams,
  fallbackMessageZh: string,
): never {
  throw new HttpException(
    {
      statusCode: HttpStatus.BAD_REQUEST,
      message: fallbackMessageZh,
      code,
      params,
    },
    HttpStatus.BAD_REQUEST,
  );
}
