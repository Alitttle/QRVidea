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

const GUEST_WORKSPACE_COPY: Record<string, Record<string, string>> = {
  zh_CN: {
    TRIAL_EXPIRED: '访客工作区已到期，已上传的文件仍保留。',
    TRIAL_NOT_STARTED: '请先生成第一个二维码，以启用公开访问。',
    TRIAL_QR_LIMIT: '访客工作区最多可生成 3 个二维码。',
    TRIAL_FILE_LIMIT: '文件大小须在 1 字节至 100 MB 之间。',
    TRIAL_STORAGE_LIMIT: '访客工作区的存储上限为 500 MB。',
    TRIAL_DURATION_LIMIT: '访客工作区支持时长不超过 3 分钟的视频。',
    TRIAL_TRANSCODE_LIMIT: '访客工作区最多可转码 6 个视频。',
    TRIAL_SCAN_LIMIT: '访客工作区已达到 1,000 次扫码上限。'
  },
  en_US: {
    TRIAL_EXPIRED: 'The guest workspace has expired. Uploaded files are still stored.',
    TRIAL_NOT_STARTED: 'Create your first QR code to enable public access.',
    TRIAL_QR_LIMIT: 'A guest workspace can have up to 3 QR codes.',
    TRIAL_FILE_LIMIT: 'The file must be between 1 byte and 100 MB.',
    TRIAL_STORAGE_LIMIT: 'A guest workspace has a storage limit of 500 MB.',
    TRIAL_DURATION_LIMIT: 'A guest workspace supports videos up to 3 minutes long.',
    TRIAL_TRANSCODE_LIMIT: 'A guest workspace can transcode up to 6 videos.',
    TRIAL_SCAN_LIMIT: 'The guest workspace has reached its limit of 1,000 scans.'
  },
  es_ES: {
    TRIAL_EXPIRED: 'El espacio de invitado ha caducado. Tus archivos se conservan.',
    TRIAL_NOT_STARTED: 'Crea tu primer código QR para activar el acceso público.',
    TRIAL_QR_LIMIT: 'Este espacio de invitado admite hasta 3 códigos QR.',
    TRIAL_FILE_LIMIT: 'El archivo debe tener entre 1 byte y 100 MB.',
    TRIAL_STORAGE_LIMIT: 'Este espacio de invitado admite hasta 500 MB de almacenamiento.',
    TRIAL_DURATION_LIMIT: 'Este espacio de invitado admite videos de hasta 3 minutos.',
    TRIAL_TRANSCODE_LIMIT: 'Este espacio de invitado admite hasta 6 conversiones de video.',
    TRIAL_SCAN_LIMIT: 'Este espacio de invitado alcanzó el límite de 1,000 escaneos.'
  }
};

function currentLocale(): string {
  try {
    const stored = globalThis.localStorage?.getItem('cuplayer-admin-language');
    if (stored) return stored;
  } catch {
    // The document language still works when browser storage is unavailable.
  }
  return globalThis.document?.documentElement.lang || 'en_US';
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
  const normalized = locale.replace('-', '_').replace(/^es_MX$/i, 'es_ES');
  const language = Object.prototype.hasOwnProperty.call(FALLBACK_COPY, normalized) ? normalized : 'en_US';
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
    const code = String((body as Record<string, unknown>).code || '');
    const index = CAPTCHA_CODES.indexOf(code);
    if (index >= 0) return CAPTCHA_COPY[language][index];
    if (code.startsWith('TRIAL_')) {
      return GUEST_WORKSPACE_COPY[language]?.[code] ?? GUEST_WORKSPACE_COPY.en_US[code] ?? fallback;
    }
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
