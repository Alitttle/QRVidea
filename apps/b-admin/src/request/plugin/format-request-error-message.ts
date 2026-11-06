const FALLBACK = '请求失败';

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
  return [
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
  fallback = FALLBACK
): string {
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

  const message =
    stringifyMessage(source.msg) ||
    stringifyMessage(source.message) ||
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
    stringifyMessage(responseData) ||
    fallback;
  return isTechnicalMessage(message) ? fallback : message;
}
