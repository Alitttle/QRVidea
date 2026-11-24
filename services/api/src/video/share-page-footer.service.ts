import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserConfigItemEntity } from '../user/entity/user-config-item.entity';
import { UserGlobalService } from '../user/user.global.service';
import { deleteRedisCache, RedisCache } from '../common/decorators/redisCache';
import {
  SHARE_PAGE_FOOTER_FOR_WATCH_CACHE,
  COLUMN_DETAIL_CACHE,
} from '../common/redisStaticVal';

/** 访客端页脚配置缓存 1 天（秒） */
const SHARE_PAGE_FOOTER_FOR_WATCH_CACHE_TTL = 86400;

export const DEFAULT_SHARE_PAGE_FOOTER_CONTENT = 'Tecnología de QRVidea';
export const DEFAULT_SHARE_PAGE_FOOTER_URL = 'https://www.qrveo.com';

export interface SharePageFooterView {
  visible: boolean;
  content: string;
  url: string;
}

@Injectable()
export class SharePageFooterService {
  constructor(
    @InjectRepository(UserConfigItemEntity, 'polyv')
    private readonly userConfigItemRepository: Repository<UserConfigItemEntity>,
    private readonly userGlobalService: UserGlobalService,
  ) {}

  @RedisCache({
    ttl: SHARE_PAGE_FOOTER_FOR_WATCH_CACHE_TTL,
    prefix: SHARE_PAGE_FOOTER_FOR_WATCH_CACHE,
  })
  async resolveForWatch(userId: string): Promise<SharePageFooterView> {
    const normalizedUserId = (userId || '').trim();
    if (!normalizedUserId) {
      return this.defaultFooter();
    }

    const isFreePackageUser =
      await this.userGlobalService.isCuplayeFreePackageUser(normalizedUserId);
    if (isFreePackageUser) {
      return this.defaultFooter();
    }

    const configItems = await this.userConfigItemRepository.find({
      where: { userId: normalizedUserId },
      select: ['configKey', 'configValue'],
    });
    const configMap = new Map<string, string>();
    configItems.forEach((item) => {
      configMap.set(item.configKey, item.configValue);
    });

    const enabled = configMap.get('sharePageFooterEnabled') || 'N';
    if (enabled !== 'Y') {
      return { visible: false, content: '', url: '' };
    }

    const content = (configMap.get('sharePageFooterContent') || '').trim();
    const url = (configMap.get('sharePageFooterUrl') || '').trim();
    return {
      visible: true,
      content: content || DEFAULT_SHARE_PAGE_FOOTER_CONTENT,
      url: url || DEFAULT_SHARE_PAGE_FOOTER_URL,
    };
  }

  async invalidateResolveForWatchCache(userId: string): Promise<void> {
    const normalizedUserId = (userId || '').trim();
    if (!normalizedUserId) {
      return;
    }
    await deleteRedisCache('resolveForWatch', [normalizedUserId], {
      prefix: SHARE_PAGE_FOOTER_FOR_WATCH_CACHE,
    });
  }

  private defaultFooter(): SharePageFooterView {
    return {
      visible: true,
      content: DEFAULT_SHARE_PAGE_FOOTER_CONTENT,
      url: DEFAULT_SHARE_PAGE_FOOTER_URL,
    };
  }
}
