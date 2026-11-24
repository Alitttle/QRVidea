import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { parseJson } from '../../common/utils';
import Redis from 'ioredis';
import { InjectRedis } from '@nestjs-modules/ioredis';
import config from '../../config';
import { RequestWithUser, UserForToken } from '../../types/request';

@Injectable()
export class ManageAuthGuard extends AuthGuard('manage') {
  constructor(@InjectRedis() protected readonly redis: Redis) {
    super();
  }
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req: RequestWithUser = context.switchToHttp().getRequest();
    const token = req.headers['x-auth-token'];
    if (typeof token !== 'string' || token.length === 0) {
      return false;
    }
    const user = await this.getUser(token);
    if (user) {
      // Business expiry is checked against persistent state by TrialWriteInterceptor.
      // Keep read/upgrade access available when the trial itself expires.
      await this.redis.expire(token, config.jwtConfig.expireTime);
      req.token = token;
      req.user = user;
      return true;
    }
    return false;
  }

  protected async getUser(token: string) {
    const user = parseJson(await this.redis.get(token)) as UserForToken | null;
    if (user && user.jwtType === 'manage' && user.userid) {
      return user;
    }
    return null;
  }
}
