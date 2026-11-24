import {
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { SessionType } from '../../common/type';
import { captchaError } from '../captcha-error';

@Injectable()
export class CodeAuthGuard extends AuthGuard('code') {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      body?: { [key: string]: unknown };
      session: SessionType;
    }>();
    const { body, session } = request;
    const code = body?.code;
    if (typeof code !== 'string' || code.trim().length === 0) {
      throw new HttpException(captchaError('CAPTCHA_REQUIRED'), HttpStatus.BAD_REQUEST);
    }

    const kaptchaValue = session?.captcha;
    if (typeof kaptchaValue !== 'string' || !kaptchaValue) {
      throw new HttpException(captchaError('CAPTCHA_EXPIRED'), HttpStatus.BAD_REQUEST);
    }
    if (
      kaptchaValue.toLowerCase() !== code.toLowerCase()
    ) {
      throw new HttpException(captchaError('CAPTCHA_INVALID'), HttpStatus.BAD_REQUEST);
    }
    return true;
  }
}
