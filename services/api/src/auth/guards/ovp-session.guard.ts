import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { RequestWithUser } from '../../types/request';
import { OvpSessionAuthService } from '../services/ovp-session-auth.service';

@Injectable()
export class OvpSessionGuard implements CanActivate {
  constructor(private readonly ovpSessionAuthService: OvpSessionAuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<RequestWithUser>();
    const sessionId = req.cookies?.['ovp-sessionid'] as string | undefined;

    if (typeof sessionId !== 'string' || sessionId.length === 0) {
      throw new UnauthorizedException('未登录或会话已失效');
    }

    const user =
      await this.ovpSessionAuthService.resolveUserFromSessionId(sessionId);
    if (!user) {
      throw new UnauthorizedException('未登录或会话已失效');
    }

    req.user = user;
    req.token = '';
    return true;
  }
}
