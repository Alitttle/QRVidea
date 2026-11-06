import { Injectable } from '@nestjs/common';
import { vidFromVideoPoolId } from '../common/tools';
import {
  FIRST_IMAGE_KEY,
  PROGRESS_IMG_KEY_PREFIX,
  VIDEO_JSON_PREFIX,
} from '../common/redisStaticVal';
import { Redis } from 'ioredis';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { initVodRedisV2 } from '../common/initRedis';
import { outputLogger } from '../common/initLogger';
import { env } from '../config';
import { ResourceCodeConst } from '../resource-check/resource.types';

export type CachedResourceItemState = Record<string, unknown>;

export type ResourceItemStateData = {
  total: number;
  displayTotalAvailable: number;
  isHandleDailyChange: number;
};

@Injectable()
export class CacheManagerService {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  /**
   * Cleans video-related caches.
   * @param videoPoolId The ID of the video pool.
   */
  async cleanVideoCache(videoPoolId: string): Promise<void> {
    const vid = vidFromVideoPoolId(videoPoolId);
    const cacheKey = VIDEO_JSON_PREFIX + vid;
    await this.redis.del(cacheKey);
  }

  async cleanFirstImageCache(videoPoolId: string): Promise<void> {
    const vid = vidFromVideoPoolId(videoPoolId);
    const cacheImageKeyPrefix = `${FIRST_IMAGE_KEY}${vid}`;

    const smallImageKey = `${cacheImageKeyPrefix}0`;
    const bigImageKey = `${cacheImageKeyPrefix}1`;
    const progressImgKey = `${PROGRESS_IMG_KEY_PREFIX}${vid}`;

    const vodRedisV2 = await initVodRedisV2();

    if (vid === '5eee4fc00abc35cc8f2c4742904b9164_5') {
      outputLogger.error(`'
        【cleanFirstImageCache】打印测试'
        【smallImageKey】: ${smallImageKey},
        【bigImageKey】: ${bigImageKey},
        【progressImgKey】: ${progressImgKey},
        【vodRedisV2.status】 :${vodRedisV2.status},
        【await vodRedisV2.get(smallImageKey)】:${await vodRedisV2.get(smallImageKey)},
        【await vodRedisV2.get(bigImageKey)】:${await vodRedisV2.get(bigImageKey)},
        【await this.redis.get(progressImgKey)】:${await vodRedisV2.get(progressImgKey)},
      );`);
    }
    await vodRedisV2.del(smallImageKey, bigImageKey);

    await this.redis.del(progressImgKey);
  }

  // 获取资源状态缓存
  async getResourceItemStateCache(
    userId: string,
    resourceCode: ResourceCodeConst,
  ): Promise<CachedResourceItemState | null> {
    const key = this.getKey(userId, resourceCode);
    const cached = await this.redis.get(key);
    if (!cached) {
      return null;
    }
    try {
      return JSON.parse(cached) as CachedResourceItemState;
    } catch {
      return null;
    }
  }

  // 设置资源状态缓存
  async setResourceItemStateCache(
    userId: string,
    resourceCode: ResourceCodeConst,
    itemState: CachedResourceItemState,
  ): Promise<void> {
    const key = this.getKey(userId, resourceCode);
    await this.redis.setex(key, 600, JSON.stringify(itemState)); // 10分钟过期
  }

  private getKey(userId: string, resourceCode: ResourceCodeConst) {
    const key = `pcs_item_state:${userId}${resourceCode}`;
    if (env === 'development') {
      return `test:${key}`;
    }
    return key;
  }

  // 清理资源状态缓存
  async clearResourceItemStateCache(
    userId: string,
    resourceCode: ResourceCodeConst,
  ): Promise<void> {
    const key = this.getKey(userId, resourceCode);
    await this.redis.del(key);
  }
}
