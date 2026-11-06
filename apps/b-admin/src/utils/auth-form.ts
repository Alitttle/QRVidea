/**
 * 账号表单的通用校验：登录/注册共用，不依赖任何框架。
 */
const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;

export const isValidEmail = (value: string): boolean =>
  EMAIL_RE.test(String(value || '').trim());
