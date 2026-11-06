import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { parseJson } from '../../common/utils';

@Injectable()
export class InternalAuthGuard implements CanActivate {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      headers: { authorization?: string };
      user?: { jwtType?: string; userId?: string };
    }>();
    const authorization = request.headers.authorization;
    if (typeof authorization !== 'string') {
      return false;
    }
    const token = authorization.split(' ')[1];
    if (!token) {
      return false;
    }
    const user = parseJson(await this.redis.get(token)) as {
      jwtType?: string;
      userId?: string;
    } | null;
    if (user && user.jwtType === 'internal') {
      request.user = user;
      return true;
    }
    return false;
  }
}
