import { Request, Response } from 'express';
import { CookieUtil } from '../../src/common/cookie.util';

describe('CookieUtil', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;

  beforeEach(() => {
    mockRequest = {
      cookies: {},
    };

    mockResponse = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    };
  });

  describe('getCookieValue', () => {
    it('should return cookie value when cookie exists', () => {
      const cookieName = 'testCookie';
      const cookieValue = 'testValue';
      mockRequest.cookies = { [cookieName]: cookieValue };

      const result = CookieUtil.getCookieValue(mockRequest as Request, cookieName);
      expect(result).toBe(cookieValue);
    });

    it('should return undefined when cookie does not exist', () => {
      const cookieName = 'nonExistentCookie';
      const result = CookieUtil.getCookieValue(mockRequest as Request, cookieName);
      expect(result).toBeUndefined();
    });
  });

  describe('setCookie', () => {
    it('should set cookie with basic options', () => {
      const cookieName = 'testCookie';
      const cookieValue = 'testValue';

      CookieUtil.setCookie(mockResponse as Response, cookieName, cookieValue);

      expect(mockResponse.cookie).toHaveBeenCalledWith(cookieName, cookieValue, {});
    });

    it('should set cookie with all options', () => {
      const cookieName = 'testCookie';
      const cookieValue = 'testValue';
      const options = {
        maxAge: 3600,
        expires: new Date(),
        httpOnly: true,
        path: '/',
        domain: 'example.com',
        secure: true,
        sameSite: 'strict' as const,
      };

      CookieUtil.setCookie(mockResponse as Response, cookieName, cookieValue, options);

      expect(mockResponse.cookie).toHaveBeenCalledWith(cookieName, cookieValue, options);
    });
  });

  describe('removeCookie', () => {
    it('should remove cookie with basic options', () => {
      const cookieName = 'testCookie';

      CookieUtil.removeCookie(mockResponse as Response, cookieName);

      expect(mockResponse.clearCookie).toHaveBeenCalledWith(cookieName, {});
    });

    it('should remove cookie with path and domain options', () => {
      const cookieName = 'testCookie';
      const options = {
        path: '/',
        domain: 'example.com',
      };

      CookieUtil.removeCookie(mockResponse as Response, cookieName, options);

      expect(mockResponse.clearCookie).toHaveBeenCalledWith(cookieName, options);
    });
  });
}); 