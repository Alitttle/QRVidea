import { Redis } from 'ioredis';
import { outputLogger } from './initLogger';
import { delay } from './utils';
import apollo from '../config/runtime-settings';
import stringify from 'json-stable-stringify';
import type { RedisConnectionConfig } from '../config/data-source.types';
import { buildIoredisOptions } from '../config/data-source';

export class RedisManager {
  private static instance: RedisManager;
  private client: Redis | null = null;
  private options: RedisConnectionConfig = {
    port: 0,
    host: '',
    password: '',
  };

  private constructor() {}

  static getInstance(): RedisManager {
    if (!RedisManager.instance) {
      RedisManager.instance = new RedisManager();
    }
    return RedisManager.instance;
  }

  init(options: RedisConnectionConfig): Redis {
    if (this.client) {
      return this.client;
    }
    this.options = options;
    this.client = new Redis(buildIoredisOptions(options));
    return this.client;
  }

  getClient(): Redis | null {
    return this.client;
  }

  async updateConfig() {
    const newOptions = apollo.getRedisSetting();
    if (stringify(this.options) === stringify(newOptions)) {
      return;
    }
    // 断开现有连接
    if (this.client) {
      await this.client.quit();
      this.client = null;
    }
    // 使用新配置创建连接
    return this.init(newOptions);
  }

  reset(): void {
    if (this.client) {
      this.client.disconnect();
      this.client = null;
    }
  }
}

export default async function initRedis() {
  const redisConfig = await apollo.getRedisSettingWaitUpdated();
  return RedisManager.getInstance().init(redisConfig);
}

/**
 * 检查redis启动状态
 * @param options
 * @returns
 */
export function checkRedisStatus() {
  const redisManager = RedisManager.getInstance();
  const client = redisManager.getClient();

  if (!client) {
    throw new Error('Redis client not initialized');
  }

  const check = async () => {
    const loggerInfo: { [key: string]: string } = { type: 'redisStatus' };
    let totalStatus = true;

    loggerInfo['client'] = client.status;
    totalStatus = totalStatus && client.status === 'ready';

    if (!totalStatus) {
      outputLogger.info(loggerInfo);
      await delay(500);
      await check();
    }
  };
  return check();
}

const checkStatus = async (redis: Redis) => {
  const loggerInfo: { [key: string]: string } = { type: 'redisStatus' };
  let totalStatus = true;

  loggerInfo['client'] = redis.status;
  totalStatus = totalStatus && redis.status === 'ready';

  if (!totalStatus) {
    outputLogger.info(loggerInfo);
    await delay(500);
    await checkStatus(redis);
  }
};

let vodRedis: Redis | null = null;
export const initVodRedis = async () => {
  if (vodRedis) {
    return vodRedis;
  }
  vodRedis = new Redis(buildIoredisOptions(apollo.getVodRedisSetting()));
  await checkStatus(vodRedis);

  return vodRedis;
};

let vodRedisV2: Redis | null = null;
export const initVodRedisV2 = async () => {
  if (vodRedisV2) {
    return vodRedisV2;
  }
  vodRedisV2 = new Redis(buildIoredisOptions(apollo.getVodRedisSettingV2()));
  await checkStatus(vodRedisV2);
  return vodRedisV2;
};
