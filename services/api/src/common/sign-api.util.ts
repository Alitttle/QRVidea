import { getMD5String } from './utils';

export class SignApiUtil {
  /**
   * 获取直播通用参数
   * @param params 原始参数
   * @param secretKey 密钥
   * @returns 添加签名后的参数
   */
  public static getLiveCommonParams(
    params: Record<string, unknown>,
    secretKey: string,
  ): Record<string, unknown> {
    // 添加时间戳
    params.timestamp = Date.now().toString();

    // 添加签名
    params.sign = this.generateSign(params, secretKey);

    return params;
  }

  /**
   * 生成签名
   * @param params 参数
   * @param secretKey 密钥
   * @returns 签名字符串
   */
  private static generateSign(
    params: Record<string, unknown>,
    secretKey: string,
  ): string {
    // 1. 将参数按key排序，过滤掉null/undefined值和sign相关key
    const sortedKeys = Object.keys(params)
      .filter((key) => {
        const value = params[key];
        const lowerKey = key.toLowerCase();
        return value !== null && value !== undefined && lowerKey !== 'sign';
      })
      .sort();

    // 2. 拼接参数
    const keys = sortedKeys.sort();
    const signStr = keys.reduce((result, key) => {
      return result + key + String(params[key]);
    }, '');

    // 3. MD5加密
    return getMD5String(secretKey + signStr + secretKey).toUpperCase();
  }

  /**
   * 保利威聊天端口类接口签名（如 check-default-badword）：除 sign 外字段按 key 字典序拼接，
   * 对象类型 value 使用 JSON.stringify，再 MD5(appSecret + 拼接串 + appSecret) 大写 hex。
   * @see docs/check-default-badword.md
   */
  public static createPolyvPortSign(
    bodyWithoutSign: Record<string, unknown>,
    appSecret: string,
  ): string {
    const sortedKeys = Object.keys(bodyWithoutSign)
      .filter((key) => {
        const value = bodyWithoutSign[key];
        const lowerKey = key.toLowerCase();
        return value !== null && value !== undefined && lowerKey !== 'sign';
      })
      .sort();

    const signStr = sortedKeys.reduce((result, key) => {
      const value = bodyWithoutSign[key];
      const segment =
        value !== null && typeof value === 'object'
          ? JSON.stringify(value)
          : String(value);
      return result + key + segment;
    }, '');

    return getMD5String(appSecret + signStr + appSecret).toUpperCase();
  }
}
