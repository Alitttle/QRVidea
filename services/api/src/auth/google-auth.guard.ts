import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import config from '../config';

/** Google OAuth is available whenever complete deployment credentials exist. */
@Injectable()
export class GoogleAuthGuard
  extends AuthGuard('google')
  implements CanActivate
{
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const google = config.googleConfig;
    if (!google?.clientId || !google.clientSecret || !google.redirectUri) {
      throw new NotFoundException('Google 登录未配置');
    }
    return (await super.canActivate(context)) as boolean;
  }
}
