import { isObject } from './utils';

function safeToString(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return '';
}

/**
 * 客户端断开、fetch 被 abort 等良性网络错误，不应触发钉钉告警。
 */
export function isBenignNetworkError(error: unknown): boolean {
  if (typeof error === 'string') {
    const str = error.toLowerCase();
    return (
      str.includes('request aborted') ||
      str.includes('econnaborted') ||
      str.includes('request.aborted') ||
      str.includes('terminated') ||
      str.includes('fetch.onaborted')
    );
  }

  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    const name = error.name.toLowerCase();
    const stack = (error.stack ?? '').toLowerCase();
    return (
      message.includes('request aborted') ||
      message.includes('terminated') ||
      message === 'aborted' ||
      name === 'aborterror' ||
      stack.includes('fetch.onaborted')
    );
  }

  if (isObject(error)) {
    const obj = error as Record<string, unknown>;
    const message = safeToString(obj.message).toLowerCase();
    const code = safeToString(obj.code).toUpperCase();
    const type = safeToString(obj.type).toLowerCase();

    return (
      message.includes('request aborted') ||
      message.includes('terminated') ||
      code === 'ECONNABORTED' ||
      type === 'request.aborted' ||
      type === 'fetch.onaborted'
    );
  }

  return false;
}

/** ali-oss 未配置 STS 自动刷新时写入 stderr 的提示，配置后不应再出现 */
export function isBenignStderrMessage(handlerString: unknown): boolean {
  if (typeof handlerString === 'string') {
    const str = handlerString.toLowerCase();
    return (
      str.includes('refreshststoken') || str.includes('refreshststokeninterval')
    );
  }
  return isBenignNetworkError(handlerString);
}
