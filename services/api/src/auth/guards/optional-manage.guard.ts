import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Optional,
} from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { parseJson } from '../../common/utils';
import { RequestWithUser, UserForToken } from '../../types/request';

/**
 * 可选管理端鉴权（不拦截）：带合法 manage token 时填充 req.user，否则放行且 req.user 缺省。
 *
 * 用途：`GET /video-column/:rid` 管理端与公开观看端同路由（§2.2 / §2.3）——
 * 管理端（带 token）回显完整 antiRecord 对象；公开观看端只下发 { enabled, contentType }。
 * 判定逻辑与 ManageAuthGuard 一致（redis token → jwtType=manage），但永不 reject。
 *
 * redis 为可选依赖（@Optional）：未提供 redis 的宿主模块/测试模块里按「公开观看端」处理，
 * 不因缺 token provider 而让整个 controller 无法实例化（与 MarqueeService 对
 * ColumnAntiRecordContextService 的 @Optional 处理同一思路）。生产由 VideoColumnModule 注入。
 */
@Injectable()
export class OptionalManageAuthGuard implements CanActivate {
  constructor(
    @Optional()
    @InjectRedis()
    protected readonly redis?: Redis,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req: RequestWithUser = context.switchToHttp().getRequest();
    const token = req.headers['x-auth-token'];
    if (this.redis && typeof token === 'string' && token.length > 0) {
      const user = parseJson(
        await this.redis.get(token),
      ) as UserForToken | null;
      if (user && user.jwtType === 'manage' && user.userid && user.ccUserId) {
        req.token = token;
        req.user = user;
      }
    }
    return true;
  }
}
