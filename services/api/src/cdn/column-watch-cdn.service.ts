import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VideoColumn } from '../video-column/entities/video-column.entity';
import { WatchCdnPurgeService } from './watch-cdn-purge.service';

@Injectable()
export class ColumnWatchCdnService {
  constructor(
    @InjectRepository(VideoColumn, 'default')
    private readonly videoColumnRepository: Repository<VideoColumn>,
    private readonly watchCdnPurgeService: WatchCdnPurgeService,
  ) {}

  /** 清除指定账号下全部专栏观看页 CDN */
  async purgeAllColumnPagesByUserId(userId: string): Promise<void> {
    const normalizedUserId = (userId || '').trim();
    if (!normalizedUserId) {
      return;
    }

    const columns = await this.videoColumnRepository
      .createQueryBuilder('videoColumn')
      .innerJoin('videoColumn.classify', 'classify')
      .innerJoin('classify.user', 'user')
      .where('user.userId = :userId', { userId: normalizedUserId })
      .select(['videoColumn.rid'])
      .getMany();

    if (columns.length === 0) {
      return;
    }

    await this.watchCdnPurgeService.purgeColumnPages(
      columns.map((column) => ({
        rid: column.rid,
        userId: normalizedUserId,
      })),
    );
  }
}
