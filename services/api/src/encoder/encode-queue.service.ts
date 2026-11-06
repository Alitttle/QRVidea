import { Injectable } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';

/** Redis list：待编码任务队列 */
export const ENCODE_QUEUE_KEY = 'cuplayer:encode:queue';
/** Redis set：已派发、仍在运行的 Job 名 */
export const ENCODE_RUNNING_KEY = 'cuplayer:encode:running';

export interface EncodeQueueItem {
  sourceUrl: string;
  /** Job / sourceName，如 cuplayer-encoder-{id}-{w}-{h} */
  name: string;
  accountId: string;
  id: string;
  failCount: number;
  index: number;
  codecName: string;
  vedioBitrate: number;
  audioBitrate: number;
  width: number;
  height: number;
  br: number;
  token: string;
  duration: number;
  generateSprite: 'Y' | 'N';
  onlyGenerateSprite?: 'Y' | 'N';
  startProgress?: string;
  platform?: string;
  toEncode?: string;
}

@Injectable()
export class EncodeQueueService {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  async enqueue(task: EncodeQueueItem): Promise<void> {
    await this.redis.rpush(ENCODE_QUEUE_KEY, JSON.stringify(task));
  }

  async dequeue(): Promise<EncodeQueueItem | null> {
    const raw = await this.redis.lpop(ENCODE_QUEUE_KEY);
    if (!raw) {
      return null;
    }
    return this.parseItem(raw);
  }

  async peek(): Promise<EncodeQueueItem | null> {
    const raw = await this.redis.lindex(ENCODE_QUEUE_KEY, 0);
    if (!raw) {
      return null;
    }
    return this.parseItem(raw);
  }

  async queueLength(): Promise<number> {
    return this.redis.llen(ENCODE_QUEUE_KEY);
  }

  async addRunning(jobName: string): Promise<void> {
    await this.redis.sadd(ENCODE_RUNNING_KEY, jobName);
  }

  async removeRunning(jobName: string): Promise<void> {
    await this.redis.srem(ENCODE_RUNNING_KEY, jobName);
  }

  async getRunningCount(): Promise<number> {
    return this.redis.scard(ENCODE_RUNNING_KEY);
  }

  async isRunning(jobName: string): Promise<boolean> {
    return (await this.redis.sismember(ENCODE_RUNNING_KEY, jobName)) === 1;
  }

  private parseItem(raw: string): EncodeQueueItem | null {
    try {
      return JSON.parse(raw) as EncodeQueueItem;
    } catch {
      return null;
    }
  }
}
