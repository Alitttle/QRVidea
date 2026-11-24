import { portResult } from '../common/common';

export const CAPTCHA_MESSAGES = {
  CAPTCHA_REQUIRED: 'Introduce el código de verificación.',
  CAPTCHA_INVALID: 'Código de verificación incorrecto.',
  CAPTCHA_EXPIRED: 'El código de verificación ha caducado.',
  CAPTCHA_TOO_MANY_REQUESTS: 'Demasiados intentos. Inténtalo más tarde.',
  CAPTCHA_SEND_FAILED: 'No se pudo enviar el código. Inténtalo de nuevo.',
} as const;

export type CaptchaErrorCode = keyof typeof CAPTCHA_MESSAGES;

/** Preserve existing numeric business statuses; expose a stable localization key. */
export function captchaError(code: CaptchaErrorCode, statusCode = 400) {
  return { ...portResult.fail<never>(CAPTCHA_MESSAGES[code]), statusCode, code };
}
