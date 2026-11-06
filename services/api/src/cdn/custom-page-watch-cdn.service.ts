import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CustomPage,
  CustomPageStatus,
} from '../custom-page/entity/custom-page.entity';
import { WatchCdnPurgeService } from './watch-cdn-purge.service';

@Injectable()
export class CustomPageWatchCdnService {
  constructor(
    @InjectRepository(CustomPage, 'polyv')
    private readonly customPageRepository: Repository<CustomPage>,
    private readonly watchCdnPurgeService: WatchCdnPurgeService,
  ) {}

  /** 清除指定账号下全部已发布自定义页在 cuplayer-watch 域名上的 CDN 缓存 */
  async purgeAllCustomPagesByUserId(userId: string): Promise<void> {
    const normalizedUserId = (userId || '').trim();
    if (!normalizedUserId) {
      return;
    }

    const pages = await this.customPageRepository.find({
      where: {
        userid: normalizedUserId,
        status: CustomPageStatus.PUBLISHED,
      },
      select: ['fullHtmlUrl'],
    });

    const entries = pages
      .map((page) => page.fullHtmlUrl?.trim())
      .filter((materialPath): materialPath is string => Boolean(materialPath))
      .map((materialPath) => ({
        userId: normalizedUserId,
        materialPath,
      }));

    if (entries.length === 0) {
      return;
    }

    await this.watchCdnPurgeService.purgeCustomPages(entries);
  }
}
