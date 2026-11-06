import {
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { SessionType } from '../../common/type';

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
      throw new HttpException('图片验证码不能为空', HttpStatus.BAD_REQUEST);
    }

    const kaptchaValue = session?.captcha;
    if (
      typeof kaptchaValue !== 'string' ||
      kaptchaValue.toLowerCase() !== code.toLowerCase()
    ) {
      throw new HttpException('图片验证码错误', HttpStatus.BAD_REQUEST);
    }
    return true;
  }
}
