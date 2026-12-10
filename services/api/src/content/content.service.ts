import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { createHash, randomUUID } from 'node:crypto';
import Redis from 'ioredis';
import { Like, Repository } from 'typeorm';
import { UserContent } from './content.entity';
import { OverviewVideoShareService } from '../media/overview-video-share.service';
import { StorageProviderFactory } from '../storage/storage-provider.factory';
import { RustfsProvider } from '../storage/rustfs.provider';
import { TrialService } from '../trial/trial.service';
import { TRIAL_LIMITS } from '../trial/trial-policy';
import ffmpeg from 'fluent-ffmpeg';

@Injectable()
export class ContentService {
  constructor(
    @InjectRepository(UserContent)
    private readonly records: Repository<UserContent>,
    private readonly shares: OverviewVideoShareService,
    private readonly storage: StorageProviderFactory,
    private readonly trial: TrialService,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  async prepare(
    userid: string,
    accountId: string,
    input: { name?: string; mime?: string; size?: number },
  ) {
    const id = 'c-' + randomUUID().replace(/-/g, '');
    // The existing share service validates MIME, size and the global daily upload allowance.
    const grant = await this.shares.prepare(input);
    // Account uploads use DB metadata; never expose a second anonymous URL for the same object.
    await this.redis.del('qrveo:{overview-video-share}:' + grant.id);
    if (await this.trial.isTrial(accountId)) {
      await this.trial.reserveUploads(accountId, [{ id, bytes: input.size! }]);
    }
    const mime = input.mime!;
    const type = mime.startsWith('video/')
      ? 'video'
      : mime.startsWith('image/')
        ? 'image'
        : mime.startsWith('audio/')
          ? 'audio'
          : 'file';
    try {
      await this.records.save({
        id,
        userid,
        accountId,
        type,
        name: input.name!,
        mime,
        size: input.size!,
        storageId: grant.id,
        url: null,
        status: 'pending',
        createdAt: Date.now(),
      });
    } catch (error) {
      await this.trial.releaseUpload(accountId, id);
      throw error;
    }
    return { id, upload: grant.upload };
  }

  async complete(userid: string, id: string) {
    const record = await this.owned(userid, id);
    if (!['pending', 'active'].includes(record.status) || !record.storageId)
      throw new NotFoundException();
    if (record.status === 'pending') {
      const bytes = await this.provider().headObjectSize(
        'video',
        'overview-video-share/' + record.storageId,
      );
      if (bytes !== Number(record.size)) throw new NotFoundException();
      if (await this.trial.isTrial(record.accountId)) {
        if (record.type === 'video') {
          const url = await this.provider().presignGet({
            bucket: 'video',
            key: 'overview-video-share/' + record.storageId,
          });
          const info = await new Promise<ffmpeg.FfprobeData>(
            (resolve, reject) => {
              ffmpeg.ffprobe(url, (error, data) =>
                error ? reject(error) : resolve(data),
              );
            },
          );
          const duration = Number(info.format?.duration);
          if (
            !Number.isFinite(duration) ||
            duration <= 0 ||
            duration > TRIAL_LIMITS.videoSeconds
          )
            throw new ForbiddenException({
              code: 'TRIAL_DURATION_LIMIT',
              message:
                'Este espacio de invitado admite videos de hasta 3 minutos.',
            });
        }
        await this.trial.registerQr(record.accountId, 'content:' + id);
      }
      record.status = 'active';
      await this.records.save(record);
    }
    // Keep completed account content beyond the anonymous share's seven-day cleanup.
    await this.redis.zrem(
      'qrveo:{overview-video-share}:cleanup',
      record.storageId,
    );
    // Only the account content URL remains public; the old anonymous endpoint must not bypass trash.
    await this.redis.del('qrveo:{overview-video-share}:' + record.storageId);
    return record;
  }

  async link(userid: string, accountId: string, input: { url?: string }) {
    let url: URL;
    try {
      url = new URL(input.url || '');
    } catch {
      throw new BadRequestException();
    }
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.href.length > 2048
    )
      throw new BadRequestException();
    const normalized = url.href;
    // Re-generating the same link does not create a new row or spend another QR allowance.
    const id =
      'c-' +
      createHash('sha256')
        .update(userid + '\0' + normalized)
        .digest('hex')
        .slice(0, 32);
    const old = await this.records.findOneBy({ id, userid });
    if (old?.status === 'active') return old;
    if (await this.trial.isTrial(accountId))
      await this.trial.registerQr(accountId, 'content:' + id);
    return this.records.save({
      id,
      userid,
      accountId,
      type: 'link',
      name: normalized.slice(0, 255),
      mime: '',
      size: 0,
      storageId: null,
      url: normalized,
      status: 'active',
      createdAt: Date.now(),
    });
  }

  async list(
    userid: string,
    input: { page?: string; keyword?: string; trash?: string },
  ) {
    const page = Math.max(1, Math.min(100000, Number(input.page) || 1));
    if (!Number.isInteger(page) || (input.keyword?.length || 0) > 255)
      throw new BadRequestException();
    const where = {
      userid,
      status: input.trash === '1' ? ('deleted' as const) : ('active' as const),
      ...(input.keyword ? { name: Like('%' + input.keyword + '%') } : {}),
    };
    const [list, total] = await this.records.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      take: 25,
      skip: (page - 1) * 25,
    });
    return { list, total };
  }

  async change(userid: string, id: string, action: string) {
    const record = await this.owned(userid, id);
    if (action === 'cancel' && record.status === 'pending') {
      await this.trial.releaseUpload(record.accountId, id);
      await this.records.delete({ id, userid, status: 'pending' });
      return;
    }
    if (action === 'delete' && record.status === 'active')
      record.status = 'deleted';
    else if (action === 'restore' && record.status === 'deleted')
      record.status = 'active';
    else if (action === 'purge' && record.status === 'deleted') {
      if (record.storageId) {
        const removed = await this.provider().deleteObject({
          bucket: 'video',
          key: 'overview-video-share/' + record.storageId,
        });
        if (!removed) throw new ServiceUnavailableException();
        await this.redis.del(
          'qrveo:{overview-video-share}:' + record.storageId,
        );
      }
      await this.trial.releaseUpload(record.accountId, id);
      await this.records.delete({ id, userid });
      return;
    } else throw new BadRequestException();
    await this.records.save(record);
  }

  private async owned(userid: string, id: string) {
    const record = await this.records.findOneBy({ id, userid });
    if (!record) throw new NotFoundException();
    return record;
  }

  async describe(id: string) {
    if (!/^c-[a-f0-9]{32}$/.test(id)) throw new NotFoundException();
    const record = await this.records.findOneBy({ id, status: 'active' });
    if (!record) throw new NotFoundException();
    await this.trial.assertPublic(record.accountId);
    return {
      name: record.name,
      mime: record.mime,
      type: record.type,
      size: Number(record.size),
      url: record.url,
    };
  }

  async source(id: string) {
    await this.describe(id);
    const record = await this.records.findOneBy({ id, status: 'active' });
    if (!record?.storageId) throw new NotFoundException();
    const url = await this.provider().presignGet({
      bucket: 'video',
      key: 'overview-video-share/' + record.storageId,
      expiresIn: 60,
    });
    return { mime: record.mime, url };
  }

  private provider(): RustfsProvider {
    const provider = this.storage.getProvider();
    if (!(provider instanceof RustfsProvider))
      throw new ServiceUnavailableException();
    return provider;
  }
}
