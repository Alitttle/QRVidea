import { InjectRedis } from '@nestjs-modules/ioredis';
import {
  BadRequestException,
  HttpException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import Redis from 'ioredis';
import config from '../config';
import { createRustfsPostPolicy } from '../storage/rustfs-post-policy';
import { RustfsProvider } from '../storage/rustfs.provider';
import { StorageProviderFactory } from '../storage/storage-provider.factory';

const MAX_BYTES = 512 * 1024 ** 2;
const DAILY_BYTES = 32 * 1024 ** 3;
const DAILY_SHARES = 2000;
const SHARE_SECONDS = 7 * 24 * 60 * 60;
const PREFIX = 'qrveo:{overview-video-share}:';
const CLEANUP = PREFIX + 'cleanup';
const VIDEO_TYPES = new Set([
  'video/mp4', 'video/webm', 'video/ogg', 'video/quicktime', 'video/x-m4v',
  'video/mpeg', 'video/3gpp', 'video/3gpp2', 'video/x-msvideo', 'video/x-matroska',
]);
/** Images share the same short-lived, server-side path: the phone only ever sees /source. */
const IMAGE_TYPES = new Set([
  'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif',
]);
const SHARE_TYPES = new Set([...VIDEO_TYPES, ...IMAGE_TYPES,
  'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm', 'audio/flac',
  'application/pdf', 'text/plain', 'text/csv', 'application/zip', 'application/octet-stream',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);
const RESERVE_SHARE = [
  "local bytes = tonumber(redis.call('HGET', KEYS[1], 'bytes') or '0')",
  "local count = tonumber(redis.call('HGET', KEYS[1], 'count') or '0')",
  'if bytes + tonumber(ARGV[1]) > tonumber(ARGV[2]) or count >= tonumber(ARGV[3]) then return 0 end',
  "redis.call('HINCRBY', KEYS[1], 'bytes', ARGV[1])",
  "redis.call('HINCRBY', KEYS[1], 'count', 1)",
  "redis.call('EXPIRE', KEYS[1], 86400)",
  "redis.call('SET', KEYS[2], ARGV[4], 'EX', ARGV[5])",
  "redis.call('ZADD', KEYS[3], ARGV[6], ARGV[7])",
  'return 1',
].join('\n');

type SharedMedia = { name: string; mime: string; size: number };

@Injectable()
export class OverviewVideoShareService {
  constructor(
    @InjectRedis() private readonly redis: Redis,
    private readonly storage: StorageProviderFactory,
  ) {}

  private getStorage(): RustfsProvider {
    const provider = this.storage.getProvider();
    if (!(provider instanceof RustfsProvider) || !config.rustfsConfig) {
      throw new ServiceUnavailableException();
    }
    return provider;
  }

  private objectKey(id: string) {
    return 'overview-video-share/' + id;
  }

  async prepare(input: Partial<SharedMedia> | undefined) {
    const { name, mime, size } = input || {};
    if (
      typeof name !== 'string' || !name.trim() || name.length > 255 ||
      typeof mime !== 'string' || !SHARE_TYPES.has(mime) ||
      typeof size !== 'number' || !Number.isSafeInteger(size) || size < 1 || size > MAX_BYTES
    ) throw new BadRequestException();
    this.getStorage();
    const storage = config.rustfsConfig!;
    const id = 'v-' + randomUUID().replace(/-/g, '');
    const key = this.objectKey(id);
    const now = Date.now();
    const upload = createRustfsPostPolicy({
      endpoint: storage.publicEndpoint,
      bucket: storage.buckets.video,
      region: storage.region || 'us-east-1',
      accessKey: storage.accessKey,
      secretKey: storage.secretKey,
      dir: 'overview-video-share/',
      exactKey: key,
      contentType: mime,
      minBytes: size,
      maxBytes: size,
      expiresIn: 900,
    });
    const reserved = await this.redis.eval(
      RESERVE_SHARE, 3, PREFIX + new Date(now).toISOString().slice(0, 10),
      PREFIX + id, CLEANUP, size, DAILY_BYTES, DAILY_SHARES,
      JSON.stringify({ name, mime, size }), SHARE_SECONDS, now + SHARE_SECONDS * 1000, id,
    );
    if (reserved !== 1) throw new HttpException('Video share capacity reached', 429);
    this.scheduleCleanup();
    return { id, upload };
  }

  async describe(id: string): Promise<SharedMedia> {
    const record = await this.find(id);
    const size = await this.getStorage().headObjectSize('video', this.objectKey(id));
    if (size !== record.size) throw new NotFoundException();
    return record;
  }

  async source(id: string) {
    const record = await this.find(id);
    const url = await this.getStorage().presignGet({
      bucket: 'video', key: this.objectKey(id), expiresIn: 60,
    });
    return { mime: record.mime, url };
  }

  private async find(id: string): Promise<SharedMedia> {
    if (!/^v-[a-f0-9]{32}$/.test(id)) throw new NotFoundException();
    const value = await this.redis.get(PREFIX + id);
    if (!value) throw new NotFoundException();
    return JSON.parse(value) as SharedMedia;
  }

  private lastCleanup = Date.now();

  /**
   * 清理按需触发而不是用 @Cron：API 进程没有注册 ScheduleModule，
   * 定时装饰器在这里既不会执行，又会给 api 进程引入额外的运行时依赖。
   */
  private scheduleCleanup() {
    const now = Date.now();
    if (now - this.lastCleanup < 10 * 60 * 1000) return;
    this.lastCleanup = now;
    void this.cleanupExpired().catch(() => undefined);
  }

  async cleanupExpired() {
    if (!config.rustfsConfig) return;
    const ids = await this.redis.zrangebyscore(CLEANUP, 0, Date.now(), 'LIMIT', 0, 100);
    for (const id of ids) {
      if (await this.getStorage().deleteObject({ bucket: 'video', key: this.objectKey(id) })) {
        await this.redis.zrem(CLEANUP, id);
      }
    }
  }
}
