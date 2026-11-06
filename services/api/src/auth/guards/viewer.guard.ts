import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { parseJson } from '../../common/utils';
import Redis from 'ioredis';
import { InjectRedis } from '@nestjs-modules/ioredis';
import config from '../../config';
import { ViewerForToken } from '../../types/request';
import { Viewer } from '../../viewer/entity/viewer.entity';
import { ViewerService } from '../../viewer/viewer.service';
import { VIEWER_BLOCKED_MESSAGE } from '../../viewer/is-viewer-blocked';

@Injectable()
export class ViewerAuthGuard extends AuthGuard('viewer') {
  constructor(
    @InjectRedis() protected readonly redis: Redis,
    private viewerService: ViewerService,
  ) {
    super();
  }
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req: ViewerForToken = context.switchToHttp().getRequest();
    const token = req.headers['x-auth-token'];
    if (typeof token !== 'string' || token.length === 0) {
      throw new UnauthorizedException('缺少认证token');
    }
    const user = await this.getUser(token);
    if (!user) {
      throw new UnauthorizedException('认证失败或token已过期');
    }
    // 检查是否被拉黑（订阅/表单可能带手机号，需按同号限制拦截）
    const rid = req.params?.rid as string | undefined;
    if (rid) {
      const body = req.body as { phone?: unknown } | undefined;
      const bodyPhone = typeof body?.phone === 'string' ? body.phone : '';
      const isBlocked = await this.viewerService.checkIfBlocked({
        rid,
        viewerId: user.id,
        phone: bodyPhone || user.phone,
      });
      if (isBlocked) {
        throw new ForbiddenException(VIEWER_BLOCKED_MESSAGE);
      }
    }

    this.redis.expire(token, config.jwtConfig.expireTime);
    req.token = token;
    req.user = user;
    return true;
  }

  protected async getUser(token: string) {
    const user = parseJson(await this.redis.get(token)) as
      | (Viewer & { jwtType: 'viewer' })
      | null;
    if (user && user.jwtType === 'viewer' && user.id) {
      return user;
    }
    return null;
  }
}
