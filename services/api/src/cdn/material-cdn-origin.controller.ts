import { Controller, Get, Req, Res } from '@nestjs/common';
import { Request, Response } from 'express';
import { MaterialCdnOriginService } from './material-cdn-origin.service';
import { outputLogger } from '../common/initLogger';
import { MATERIAL_REQUEST_USER_ID_SET } from '../common/redisStaticVal';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { Redis } from 'ioredis';

const MATERIAL_OSS_ORIGIN =
  'https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com';

/**
 * CDN 回源接口。
 * CDN 配置回源路径前缀为 /material-origin/，
 * 请求到达后先检查用户流量，流量为 0 返回 403，否则代理 OSS 资源。
 */
@Controller('material-origin')
export class MaterialCdnOriginController {
  constructor(
    private readonly materialCdnOriginService: MaterialCdnOriginService,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  @Get('*')
  async handleOrigin(@Req() req: Request, @Res() res: Response) {
    const resourcePath = this.extractResourcePath(req.originalUrl);
    if (!resourcePath) {
      res.status(400).send('Bad Request');
      return;
    }

    const userId = this.materialCdnOriginService.extractUserId(resourcePath);
    if (!userId) {
      res.status(400).send('Bad Request: invalid path');
      return;
    }

    try {
      if (userId !== 'system') {
        const isAvailable =
          await this.materialCdnOriginService.isFlowAvailable(userId);
        if (!isAvailable) {
          res
            .status(403)
            .send(
              `Forbidden: traffic exhausted.resourcePath:${resourcePath},userId:${userId}`,
            );
          return;
        }
        await this.redis.zadd(MATERIAL_REQUEST_USER_ID_SET, Date.now(), userId);
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      outputLogger.error({
        type: 'MaterialCdnOriginFlowCheck',
        errMsg,
        userId,
      });
    }

    await this.materialCdnOriginService.fetchFromOss(resourcePath);
    const cleanPath = resourcePath.replace(/^\//, '');
    const ossUrl = `${MATERIAL_OSS_ORIGIN}/${cleanPath}`;
    res.status(302).redirect(ossUrl);
  }

  /**
   * 从 originalUrl 中剥离 /material-origin/ 前缀，得到资源路径
   */
  private extractResourcePath(originalUrl: string): string {
    const prefix = '/material-origin/';
    const idx = originalUrl.indexOf(prefix);
    if (idx < 0) return '';
    return originalUrl.slice(idx + prefix.length);
  }
}
