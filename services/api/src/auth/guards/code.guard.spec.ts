import { ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import { CodeAuthGuard } from './code.guard';
import { captchaError } from '../captcha-error';

describe('CodeAuthGuard', () => {
  let guard: CodeAuthGuard;
  let mockContext: ExecutionContext;

  beforeEach(() => {
    guard = new CodeAuthGuard();
    mockContext = {
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn(),
      }),
    } as any;
  });

  describe('canActivate', () => {
    it('should return true when code matches session captcha', () => {
      const mockRequest = {
        body: { code: 'ABCD' },
        session: { captcha: 'abcd' },
      };

      (mockContext.switchToHttp().getRequest as jest.Mock).mockReturnValue(mockRequest);

      const result = guard.canActivate(mockContext);

      expect(result).toBe(true);
    });

    it('should return true when code matches session captcha (case insensitive)', () => {
      const mockRequest = {
        body: { code: 'AbCd' },
        session: { captcha: 'ABCD' },
      };

      (mockContext.switchToHttp().getRequest as jest.Mock).mockReturnValue(mockRequest);

      const result = guard.canActivate(mockContext);

      expect(result).toBe(true);
    });

    it('should throw HttpException when code is missing', () => {
      const mockRequest = {
        body: {},
        session: { captcha: 'abcd' },
      };

      (mockContext.switchToHttp().getRequest as jest.Mock).mockReturnValue(mockRequest);

      expect(() => guard.canActivate(mockContext)).toThrow(
        new HttpException(captchaError('CAPTCHA_REQUIRED'), HttpStatus.BAD_REQUEST),
      );
    });

    it('should throw HttpException when code is empty string', () => {
      const mockRequest = {
        body: { code: '' },
        session: { captcha: 'abcd' },
      };

      (mockContext.switchToHttp().getRequest as jest.Mock).mockReturnValue(mockRequest);

      expect(() => guard.canActivate(mockContext)).toThrow(
        new HttpException(captchaError('CAPTCHA_REQUIRED'), HttpStatus.BAD_REQUEST),
      );
    });

    it('should throw HttpException when code is whitespace only', () => {
      const mockRequest = {
        body: { code: '   ' },
        session: { captcha: 'abcd' },
      };

      (mockContext.switchToHttp().getRequest as jest.Mock).mockReturnValue(mockRequest);

      expect(() => guard.canActivate(mockContext)).toThrow(
        new HttpException(captchaError('CAPTCHA_REQUIRED'), HttpStatus.BAD_REQUEST),
      );
    });

    it('should throw HttpException when code is not a string', () => {
      const mockRequest = {
        body: { code: 123 },
        session: { captcha: 'abcd' },
      };

      (mockContext.switchToHttp().getRequest as jest.Mock).mockReturnValue(mockRequest);

      expect(() => guard.canActivate(mockContext)).toThrow(
        new HttpException(captchaError('CAPTCHA_REQUIRED'), HttpStatus.BAD_REQUEST),
      );
    });

    it('should throw HttpException when session captcha is missing', () => {
      const mockRequest = {
        body: { code: 'ABCD' },
        session: {},
      };

      (mockContext.switchToHttp().getRequest as jest.Mock).mockReturnValue(mockRequest);

      expect(() => guard.canActivate(mockContext)).toThrow(
        new HttpException(captchaError('CAPTCHA_EXPIRED'), HttpStatus.BAD_REQUEST),
      );
    });

    it('should throw HttpException when session captcha is not a string', () => {
      const mockRequest = {
        body: { code: 'ABCD' },
        session: { captcha: 123 },
      };

      (mockContext.switchToHttp().getRequest as jest.Mock).mockReturnValue(mockRequest);

      expect(() => guard.canActivate(mockContext)).toThrow(
        new HttpException(captchaError('CAPTCHA_EXPIRED'), HttpStatus.BAD_REQUEST),
      );
    });

    it('should throw HttpException when code does not match captcha', () => {
      const mockRequest = {
        body: { code: 'ABCD' },
        session: { captcha: 'EFGH' },
      };

      (mockContext.switchToHttp().getRequest as jest.Mock).mockReturnValue(mockRequest);

      expect(() => guard.canActivate(mockContext)).toThrow(
        new HttpException(captchaError('CAPTCHA_INVALID'), HttpStatus.BAD_REQUEST),
      );
    });

    it('should throw HttpException when session is missing', () => {
      const mockRequest = {
        body: { code: 'ABCD' },
      };

      (mockContext.switchToHttp().getRequest as jest.Mock).mockReturnValue(mockRequest);

      expect(() => guard.canActivate(mockContext)).toThrow(
        new HttpException(captchaError('CAPTCHA_EXPIRED'), HttpStatus.BAD_REQUEST),
      );
    });

    it('should throw HttpException when body is missing', () => {
      const mockRequest = {
        session: { captcha: 'abcd' },
      };

      (mockContext.switchToHttp().getRequest as jest.Mock).mockReturnValue(mockRequest);

      expect(() => guard.canActivate(mockContext)).toThrow(
        new HttpException(captchaError('CAPTCHA_REQUIRED'), HttpStatus.BAD_REQUEST),
      );
    });
  });
});