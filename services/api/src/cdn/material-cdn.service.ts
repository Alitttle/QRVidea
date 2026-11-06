import { Injectable } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { Signer } from '@volcengine/openapi';
import config from '../config';
import { outputLogger } from '../common/initLogger';
import { MATERIAL_CDN_REFRESH_QUEUE } from '../common/redisStaticVal';

const VOD_HOST = 'https://vod.volcengineapi.com';
const ACTION = 'CreateCdnRefreshTask';
const VERSION = '2021-01-01';
const REFRESH_TYPE_FILE = 'refresh_file';
const REFRESH_TYPE_DIR = 'refresh_dir';

/** 每秒最多请求 20 次，每批最多 100 个 URL，每秒最多消费 2000 个 URL */
const BATCH_SIZE = 100;
const MAX_BATCHES_PER_SECOND = 20;
const MAX_URLS_PER_SECOND = MAX_BATCHES_PER_SECOND * BATCH_SIZE;

@Injectable()
export class MaterialCdnService {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  /**
   * 将需要刷新的 URL 加入队列（素材库 CDN 使用火山云，由 worker 每秒消费）
   */
  async enqueue(urls: string[]): Promise<void> {
    const valid = urls.filter(
      (u) => typeof u === 'string' && u.trim().length > 0,
    );
    if (valid.length === 0) return;
    await this.redis.rpush(MATERIAL_CDN_REFRESH_QUEUE, ...valid);
  }

  /**
   * 每秒由 worker 调用：从队列取出最多 2000 个 URL，按 100 一批、最多 20 批调用火山云 CreateCdnRefreshTask
   */
  async flush(): Promise<void> {
    const raw = await this.redis.lrange(
      MATERIAL_CDN_REFRESH_QUEUE,
      0,
      MAX_URLS_PER_SECOND - 1,
    );
    if (raw.length === 0) return;

    await this.redis.ltrim(MATERIAL_CDN_REFRESH_QUEUE, MAX_URLS_PER_SECOND, -1);

    const unique = Array.from(new Set(raw));
    const batches: string[][] = [];
    for (
      let i = 0;
      i < unique.length && batches.length < MAX_BATCHES_PER_SECOND;
      i += BATCH_SIZE
    ) {
      batches.push(unique.slice(i, i + BATCH_SIZE));
    }

    const { accessKey, secretKey, spaceName } = config.imageAliyunConfig;
    if (!spaceName || !accessKey || !secretKey) {
      outputLogger.info(
        'MaterialCdnService.flush: imageAliyunConfig missing spaceName/accessKey/secretKey, skip',
      );
      return;
    }

    for (const urls of batches) {
      try {
        await this.createCdnRefreshTask(spaceName, accessKey, secretKey, urls);
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        outputLogger.error({
          type: 'MaterialCdnRefreshTask',
          errMsg,
          urls: urls.length,
        });
      }
    }
  }

  /**
   * 刷新用户素材 CDN 目录缓存（refresh_dir），用于流量为 0 时主动清除缓存
   * CDN 回源到 material-origin 接口后会返回 403
   */
  async refreshUserDirectories(userIds: string[]): Promise<void> {
    if (userIds.length === 0) return;

    const { accessKey, secretKey, spaceName } = config.imageAliyunConfig;
    if (!spaceName || !accessKey || !secretKey) {
      outputLogger.info(
        'MaterialCdnService.refreshUserDirectories: config missing, skip',
      );
      return;
    }

    const dirUrls = userIds.map(
      (userId) => `https://${config.materialCdnDomain}/${userId}/`,
    );

    for (let i = 0; i < dirUrls.length; i += BATCH_SIZE) {
      const batch = dirUrls.slice(i, i + BATCH_SIZE);
      try {
        await this.createCdnRefreshTask(
          spaceName,
          accessKey,
          secretKey,
          batch,
          REFRESH_TYPE_DIR,
        );
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        outputLogger.error({
          type: 'MaterialCdnRefreshDirTask',
          errMsg,
          count: batch.length,
        });
      }
    }
  }

  /**
   * 调用火山云视频点播 CreateCdnRefreshTask（单批最多 100 个 URL）
   * @param type refresh_file = URL 刷新，refresh_dir = 目录刷新
   * @see https://www.volcengine.com/docs/4/106060
   */
  private async createCdnRefreshTask(
    spaceName: string,
    accessKey: string,
    secretKey: string,
    urls: string[],
    type: string = REFRESH_TYPE_FILE,
  ): Promise<void> {
    const params: Record<string, string> = {
      Action: ACTION,
      Version: VERSION,
      SpaceName: spaceName,
      Urls: urls.join('\n'),
      Type: type,
    };

    const request = {
      method: 'GET',
      region: 'cn-north-1',
      pathname: '/',
      params,
    };

    const signer = new Signer(request, 'vod');
    const signedQuery = signer.getSignUrl({
      accessKeyId: accessKey,
      secretKey,
    });

    const url = `${VOD_HOST}?${signedQuery}`;
    const res = await fetch(url);
    const result = (await res.json()) as {
      ResponseMetadata?: { Error?: { Code?: string; Message?: string } };
      Result?: unknown;
    };
    outputLogger.info({
      type: 'MaterialCdnRefreshTask',
      status: res.status,
      result,
      urls,
    });
    if (result.ResponseMetadata?.Error) {
      throw new Error(
        result.ResponseMetadata.Error.Message ||
          result.ResponseMetadata.Error.Code ||
          'CreateCdnRefreshTask failed',
      );
    }
  }
}
