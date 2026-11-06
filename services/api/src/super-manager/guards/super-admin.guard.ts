import {
  ExecutionContext,
  Injectable,
  CanActivate,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import config from '../../config';
import { SuperAdminTokenPayload } from '../auth/dto/auth.dto';
import express from 'express';
import { SUPER_ADMIN_TOKEN_PREFIX } from '../../common/redisStaticVal';

export interface RequestWithSuperAdmin extends express.Request {
  superAdmin: SuperAdminTokenPayload;
  token: string;
}

@Injectable()
export class SuperAdminGuard implements CanActivate {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req: RequestWithSuperAdmin = context.switchToHttp().getRequest();
    const token = req.headers['x-auth-token'];

    if (typeof token !== 'string' || token.length === 0) {
      throw new UnauthorizedException('未提供认证令牌');
    }

    const payload = await this.validateToken(token);
    if (!payload) {
      throw new UnauthorizedException('认证令牌无效或已过期');
    }

    // 刷新token过期时间
    await this.redis.expire(
      `${SUPER_ADMIN_TOKEN_PREFIX}${token}`,
      config.jwtConfig.expireTime,
    );

    req.token = token;
    req.superAdmin = payload;

    return true;
  }

  private async validateToken(
    token: string,
  ): Promise<SuperAdminTokenPayload | null> {
    const payloadStr = await this.redis.get(
      `${SUPER_ADMIN_TOKEN_PREFIX}${token}`,
    );
    if (!payloadStr) {
      return null;
    }

    try {
      const payload = JSON.parse(payloadStr) as SuperAdminTokenPayload;
      if (payload.jwtType === 'superAdmin' && payload.isSuperAdmin) {
        return payload;
      }
      return null;
    } catch {
      return null;
    }
  }
}
