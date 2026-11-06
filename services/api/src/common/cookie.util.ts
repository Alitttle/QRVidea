import { Request, Response } from 'express';

export class CookieUtil {
  /**
   * 获取cookie值
   * @param req Request对象
   * @param cookieName cookie名称
   * @returns cookie值，如果不存在则返回undefined
   */
  static getCookieValue(req: Request, cookieName: string): string | undefined {
    return (req.cookies as Record<string, string>)?.[cookieName];
  }

  /**
   * 设置cookie
   * @param res Response对象
   * @param cookieName cookie名称
   * @param value cookie值
   * @param options cookie选项
   */
  static setCookie(
    res: Response,
    cookieName: string,
    value: string,
    options: {
      maxAge?: number;
      expires?: Date;
      httpOnly?: boolean;
      path?: string;
      domain?: string;
      secure?: boolean;
      sameSite?: 'strict' | 'lax' | 'none';
    } = {},
  ): void {
    res.cookie(cookieName, value, options);
  }

  /**
   * 删除cookie
   * @param res Response对象
   * @param cookieName cookie名称
   * @param options cookie选项
   */
  static removeCookie(
    res: Response,
    cookieName: string,
    options: {
      path?: string;
      domain?: string;
    } = {},
  ): void {
    res.clearCookie(cookieName, options);
  }
}
