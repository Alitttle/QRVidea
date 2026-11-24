const FALLBACK_COPY: Record<string, string> = {
  es_ES: 'No se pudo completar la solicitud.',
  en_US: 'Could not complete the request.',
  zh_CN: '请求未能完成，请重试。',
  zh_TW: '請求未能完成，請重試。',
  ja_JP: 'リクエストを完了できませんでした。もう一度お試しください。',
  ko_KR: '요청을 완료하지 못했습니다. 다시 시도하세요.'
};

const CAPTCHA_COPY: Record<string, string[]> = {
  es_ES: ['Introduce el código de verificación.', 'Código de verificación incorrecto.', 'El código de verificación ha caducado.', 'Demasiados intentos. Inténtalo más tarde.', 'No se pudo enviar el código. Inténtalo de nuevo.'],
  en_US: ['Enter the verification code.', 'Incorrect verification code.', 'The verification code has expired.', 'Too many attempts. Try again later.', 'Could not send the code. Try again.'],
  zh_CN: ['请输入验证码。', '验证码不正确。', '验证码已过期。', '尝试次数过多，请稍后重试。', '验证码发送失败，请重试。'],
  zh_TW: ['請輸入驗證碼。', '驗證碼不正確。', '驗證碼已過期。', '嘗試次數過多，請稍後重試。', '驗證碼傳送失敗，請重試。'],
  ja_JP: ['認証コードを入力してください。', '認証コードが正しくありません。', '認証コードの有効期限が切れました。', '試行回数が多すぎます。後でもう一度お試しください。', 'コードを送信できませんでした。もう一度お試しください。'],
  ko_KR: ['인증 코드를 입력하세요.', '인증 코드가 올바르지 않습니다.', '인증 코드가 만료되었습니다.', '시도 횟수가 너무 많습니다. 나중에 다시 시도하세요.', '코드를 전송하지 못했습니다. 다시 시도하세요.']
};
const CAPTCHA_CODES = ['CAPTCHA_REQUIRED', 'CAPTCHA_INVALID', 'CAPTCHA_EXPIRED', 'CAPTCHA_TOO_MANY_REQUESTS', 'CAPTCHA_SEND_FAILED'];

function currentLocale(): string {
  try { return globalThis.localStorage?.getItem('cuplayer-admin-language') || 'es_ES'; }
  catch { return 'es_ES'; }
}

function stringifyMessage(raw: unknown): string | undefined {
  if (typeof raw === 'string') {
    const text = raw.trim();
    return text || undefined;
  }
  if (Array.isArray(raw)) {
    const joined = raw
      .flat()
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean)
      .join('；');
    return joined || undefined;
  }
  return undefined;
}

function isTechnicalMessage(message: string): boolean {
  return /^Request failed with status code \d{3}$/i.test(message) || [
    'status-code-plugin error',
    'result.data is undefined',
    'Failed to fetch',
    'Network Error',
    'ECONNREFUSED',
    'Ajax has been destroyed'
  ].some((fragment) => message.includes(fragment));
}

/**
 * Nest ValidationPipe 400 的 message 是 string[]，直接丢给 Toast 会只剩标题「提示」。
 */
export function formatRequestErrorMessage(
  error: unknown,
  fallback?: string,
  locale = currentLocale()
): string {
  const language = Object.prototype.hasOwnProperty.call(FALLBACK_COPY, locale) ? locale : 'es_ES';
  fallback ??= FALLBACK_COPY[language];
  if (error == null) {
    return fallback;
  }
  if (typeof error === 'string' || Array.isArray(error)) {
    const message = stringifyMessage(error);
    return message && !isTechnicalMessage(message) ? message : fallback;
  }
  if (typeof error !== 'object') {
    return fallback;
  }

  const source = error as Record<string, unknown>;
  const responseData =
    source.response && typeof source.response === 'object'
      ? (source.response as Record<string, unknown>).data
      : undefined;
  const nestedData =
    source.data && typeof source.data === 'object' ? source.data : undefined;

  for (const body of [source, responseData, nestedData]) {
    if (!body || typeof body !== 'object') continue;
    const index = CAPTCHA_CODES.indexOf(String((body as Record<string, unknown>).code || ''));
    if (index >= 0) return CAPTCHA_COPY[language][index];
  }

  const message =
    stringifyMessage(
      responseData && typeof responseData === 'object'
        ? (responseData as Record<string, unknown>).message
        : undefined
    ) ||
    stringifyMessage(
      nestedData && typeof nestedData === 'object'
        ? (nestedData as Record<string, unknown>).message
        : undefined
    ) ||
    stringifyMessage(source.msg) ||
    stringifyMessage(source.message) ||
    stringifyMessage(responseData) ||
    fallback;
  return isTechnicalMessage(message) ? fallback : message;
}
