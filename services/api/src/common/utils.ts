import crypto, { createHash } from 'crypto';
import { outputLogger } from './initLogger';

export function parseJson(content: unknown): { [key: string]: unknown } | null {
  try {
    const result = JSON.parse(String(content)) as unknown;
    if (isObject(result)) {
      return result;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * 判断是否为对象
 * @param {Object} obj
 */
export function isObject(obj: unknown): obj is { [key: string]: unknown } {
  return obj !== null && obj instanceof Object;
}

/** 将 unknown 转为可展示字符串；对象/数组/symbol 等回退 fallback，避免 `[object Object]` */
export function unknownToString(value: unknown, fallback = ''): string {
  if (typeof value === 'string') {
    return value;
  }
  if (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint'
  ) {
    return String(value);
  }
  return fallback;
}

export function delay(time: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, time));
}

/**
 * 生成指定长度的数字验证码
 * @param length 验证码长度，默认为6位
 * @returns 数字验证码字符串
 */
export function generateCode(length: number = 6): string {
  const min = Math.pow(10, length - 1);
  const max = Math.pow(10, length) - 1;
  const code = Math.floor(Math.random() * (max - min + 1)) + min;
  return code.toString();
}

export function getMD5String(str: string) {
  return createHash('md5').update(str).digest('hex');
}

export function sha1(str: string): string {
  return crypto.createHash('sha1').update(str).digest('hex');
}

export function getLittleSHA1(str: string): string {
  return sha1(str).toUpperCase().substring(0, 20);
}

/**
 * 生成指定长度的随机字符串
 * @param length 字符串长度
 * @returns 随机字符串
 */
export function getRandStr(length: number): string {
  if (length <= 0) {
    return '';
  }

  const value =
    'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890'.split('');
  let result = '';

  for (let i = 0; i < length; i++) {
    const tmp = Math.floor(Math.random() * (value.length - 1));
    result += value[tmp];
  }

  return result;
}

export function getUUID(size: number): string {
  if (size <= 0) {
    size = 32;
  }
  return crypto.randomUUID().replace(/-/g, '').substring(0, size);
}

/**
 * 随机创建长度为8位的字符串
 * @returns 8位随机字符串
 */
export function generateRandomKey(): string {
  const uuid = crypto.randomUUID().toString();
  return uuid.substring(0, 8);
}

/**
 * 判断是否为数字
 * @param value 任意值
 */
export function isNumber(value: unknown): value is number | string {
  const type = typeof value;
  return (
    type === 'number' ||
    (type === 'string' &&
      !isNaN(Number(value)) &&
      (value as string).length > 0 &&
      /(^0$)|(^0\.\d+$)|(^[^0]\d*(\.\d*)?$)/.test(value as string))
  );
}

/**
 * 获取时间戳
 */
export function getTimestamp(options?: {
  year?: number;
  month?: number;
  day?: number;
  hour?: number;
  minute?: number;
  second?: number;
}) {
  const now = new Date();
  const {
    year = 0,
    month = 0,
    day = 0,
    hour = 0,
    minute = 0,
    second = 0,
  } = options || {};
  now.setFullYear(now.getFullYear() + year);
  now.setMonth(now.getMonth() + month);
  now.setDate(now.getDate() + day);
  now.setHours(now.getHours() + hour);
  now.setMinutes(now.getMinutes() + minute);
  now.setSeconds(now.getSeconds() + second);
  return now.getTime();
}

export const ONE_DAY = 24 * 60 * 60;
export const ONE_DAY_MS = ONE_DAY * 1000;

export function allValsNotUndefined<T extends { [key: string]: unknown }>(
  obj: T,
): obj is { [K in keyof T]: Exclude<T[K], undefined> } {
  return Object.values(obj).every((val) => val !== undefined);
}

export function replaceHtmlStr(value: string): string | null {
  if (!value || value.trim() === '') {
    return null;
  }
  let result = value;
  result = result.replace(/&/g, '&amp;');
  result = result.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  result = result.replace(/\(/g, '&#40;').replace(/\)/g, '&#41;');
  result = result.replace(/eval\((.*)\)/gi, '');
  result = result.replace(/["']\s*javascript:(.*)["']/gi, '""');
  result = result.replace(/script/gi, '');
  result = result.replace(/"/g, '&quot;');
  result = result.replace(/'/g, '&#x27;');
  result = result.replace(/\//g, '&#x2F;');
  return result;
}

/**
 * AES 解密（从十六进制字符串解密）
 * 对应 Java 的 AESEncryptionUtil.decryptFromHex 方法
 * @param hexString 十六进制加密字符串
 * @param key 密钥（字符串，会转换为字节数组）
 * @returns 解密后的字符串
 */
export function decryptFromHex(hexString: string, key: string): string {
  if (!hexString || !key) {
    return '';
  }

  try {
    // 使用密钥的 MD5 哈希作为实际密钥（这是 Java AES 加密的常见做法）
    const actualKey = Buffer.from(key);

    const iv = Buffer.from(
      Buffer.from([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]).toString(
        'hex',
      ),
      'hex',
    );
    const encryptedText = Buffer.from(hexString, 'hex');

    // 创建解密器（AES-128-CBC，使用 MD5 哈希后的 16 字节密钥）
    const decipher = crypto.createDecipheriv('aes-128-cbc', actualKey, iv);

    // 解密
    let decrypted = decipher.update(encryptedText);
    decrypted = Buffer.concat([decrypted, decipher.final()]);

    return decrypted.toString('utf8');
  } catch (error) {
    // 如果解密失败，返回空字符串
    console.log(error);
    return '';
  }
}

/**
 * 格式化字符串模板（类似 Java 的 StrUtil.format）
 * @param template 模板字符串，使用 {key} 作为占位符
 * @param params 参数对象
 * @returns 格式化后的字符串
 */
export function formatTemplate(
  template: string,
  params: Record<string, string | number | undefined>,
): string {
  let result = template;
  for (const [key, value] of Object.entries(params)) {
    const placeholder = `{${key}}`;
    const replacement =
      value !== undefined && value !== null ? String(value) : '';
    result = result.replace(
      new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g'),
      replacement,
    );
  }
  return result;
}

// 格式化时间
export function formatDateTime(dateStr?: string | Date): string {
  if (!dateStr) {
    return '';
  }
  try {
    const date = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  } catch (error) {
    outputLogger.info({
      type: 'formatDateTime',
      error: error as Error,
      dateStr,
    });
    return '';
  }
}

/**
 * 对传入的数组去重，保留原顺序
 * @param arr 需要去重的数组
 * @returns 去重后的新数组
 */
export function uniqueArray<T>(arr: T[]): T[] {
  if (!Array.isArray(arr)) return [];
  return Array.from(new Set<T>(arr));
}

/**
 * 按固定大小把数组切成若干批（保留原顺序），用于「外部接口有单批上限」的批量调用。
 * @param arr 需要切分的数组
 * @param size 每批最大元素个数，必须为正整数；非法值时整份数据当一批返回
 * @returns 切分后的新数组（元素是原数组的浅拷贝切片）
 */
export function chunkArray<T>(arr: T[], size: number): T[][] {
  if (!Array.isArray(arr) || arr.length === 0) return [];
  const chunkSize =
    Number.isFinite(size) && size > 0 ? Math.floor(size) : arr.length;
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i += chunkSize) {
    result.push(arr.slice(i, i + chunkSize));
  }
  return result;
}

/**
 * 受限并发地对数组逐项执行异步任务，返回与输入等长、顺序一致的结果数组。
 * 用于「批量场景需逐项调用外部接口」时，既避免串行 O(N×latency) 拖死导入，
 * 又避免无限并发打爆上游。
 * @param items 输入数组
 * @param limit 并发上限；非法/非正值按 1（串行）处理
 * @param worker 单项处理函数 (item, index)
 */
export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (!Array.isArray(items) || items.length === 0) {
    return [];
  }
  const concurrency =
    Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 1;
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  const run = async (): Promise<void> => {
    while (true) {
      const current = nextIndex;
      nextIndex += 1;
      if (current >= items.length) {
        return;
      }
      results[current] = await worker(items[current], current);
    }
  };

  const runnerCount = Math.min(concurrency, items.length);
  await Promise.all(Array.from({ length: runnerCount }, () => run()));
  return results;
}

/** 保留 BMP 可打印字符（0x20–0xFFFF），去掉 emoji 等 supplementary 字符及控制字符 */
function filterBmpPrintableChars(text: string): string {
  let sanitized = '';
  for (let i = 0; i < text.length; ) {
    const cp = text.codePointAt(i);
    if (cp === undefined) {
      break;
    }
    if (cp <= 0xffff && cp >= 0x20) {
      sanitized += String.fromCodePoint(cp);
    }
    i += cp > 0xffff ? 2 : 1;
  }
  return sanitized;
}

/**
 * 清洗写入 utf8 库表的文本（如 title、intro），去掉 MySQL utf8 不支持的 4 字节字符。
 */
export function sanitizeDbText(text: string): string {
  if (!text) {
    return text;
  }
  return filterBmpPrintableChars(text).trim();
}

/**
 * 移除文件名中 OSS/存储不支持的字符（如 emoji，码点 > 0xFFFF），保留中文及常见符号。
 */
export function sanitizeFilename(filename: string): string {
  if (!filename) {
    return filename;
  }

  const lastDot = filename.lastIndexOf('.');
  const hasExt = lastDot > 0;
  const base = hasExt ? filename.slice(0, lastDot) : filename;
  const ext = hasExt ? filename.slice(lastDot) : '';

  let sanitized = filterBmpPrintableChars(base).trim();
  if (!sanitized) {
    sanitized = 'file';
  }

  const sanitizedExt = hasExt ? filterBmpPrintableChars(ext) : '';
  return sanitized + (sanitizedExt || (hasExt ? '.bin' : ''));
}
