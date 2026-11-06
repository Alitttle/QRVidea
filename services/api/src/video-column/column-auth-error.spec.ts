import {
  ColumnAuthErrorCode,
  formatColumnAuthMessage,
  resolveColumnAuthNoPermissionCode,
  throwColumnAuthError,
} from './column-auth-error';
import { AccessPermissionType } from './enums/access-permission-type.enum';
import { HttpException, HttpStatus } from '@nestjs/common';

describe('column-auth-error', () => {
  describe('resolveColumnAuthNoPermissionCode', () => {
    it('prefers phone over viewer_id and tag', () => {
      expect(
        resolveColumnAuthNoPermissionCode([
          AccessPermissionType.TAG,
          AccessPermissionType.VIEWER_ID,
          AccessPermissionType.PHONE,
        ]),
      ).toBe(ColumnAuthErrorCode.Z002);
    });

    it('prefers viewer_id over tag', () => {
      expect(
        resolveColumnAuthNoPermissionCode([
          AccessPermissionType.TAG,
          AccessPermissionType.VIEWER_ID,
        ]),
      ).toBe(ColumnAuthErrorCode.Z001);
    });

    it('returns tag code when only tag configured', () => {
      expect(
        resolveColumnAuthNoPermissionCode([AccessPermissionType.TAG]),
      ).toBe(ColumnAuthErrorCode.Z003);
    });

    it('returns fallback when no known types configured', () => {
      expect(resolveColumnAuthNoPermissionCode([])).toBe(
        ColumnAuthErrorCode.Z005,
      );
    });
  });

  describe('formatColumnAuthMessage', () => {
    it('includes chinese reason and code', () => {
      expect(formatColumnAuthMessage(ColumnAuthErrorCode.Z002)).toBe(
        '您没有订阅该专栏的权限（手机号未在白名单） #z002',
      );
    });
  });

  describe('throwColumnAuthError', () => {
    it('throws HttpException with code and message', () => {
      try {
        throwColumnAuthError(ColumnAuthErrorCode.Z001);
        fail('should throw');
      } catch (e) {
        expect(e).toBeInstanceOf(HttpException);
        const ex = e as HttpException;
        expect(ex.getStatus()).toBe(HttpStatus.FORBIDDEN);
        expect(ex.getResponse()).toEqual({
          statusCode: HttpStatus.FORBIDDEN,
          message: '您没有订阅该专栏的权限（观众ID未在白名单） #z001',
          code: '#z001',
        });
      }
    });

    it('throws phone bind errors with BAD_REQUEST and code', () => {
      try {
        throwColumnAuthError(ColumnAuthErrorCode.Z008, HttpStatus.BAD_REQUEST);
        fail('should throw');
      } catch (e) {
        const ex = e as HttpException;
        expect(ex.getStatus()).toBe(HttpStatus.BAD_REQUEST);
        expect(ex.getResponse()).toEqual({
          statusCode: HttpStatus.BAD_REQUEST,
          message: '您已经绑定了手机号码，无法重复绑定 #z008',
          code: '#z008',
        });
      }
    });
  });
});
