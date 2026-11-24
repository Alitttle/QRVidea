import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { CustomPageStatus } from '../custom-page/entity/custom-page.entity';
import { CustomPage } from '../custom-page/entity/custom-page.entity';
import { Album } from '../album/entity/album.entity';
import { Material } from '../material/entity/material.entity';
import { getVPoolIdFromVid } from '../common/tools';
import { RedisCache } from '../common/decorators/redisCache';
import { VideoColumnService } from '../video-column/video-column.service';
import { CustomDomainService } from './custom-domain.service';
import { AssertAccessDto } from './dto/custom-domain.dto';
import { CustomDomainStatus } from './enum/custom-domain-status.enum';
import { isPlatformDefaultHost, normalizeHost } from './utils/domain-name.util';
import { TrialService } from '../trial/trial.service';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';

const CUSTOM_PAGE_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class WatchResolverService {
  constructor(
    private readonly customDomainService: CustomDomainService,
    private readonly videoColumnService: VideoColumnService,
    @InjectRepository(CustomPage, 'polyv')
    private readonly customPageRepository: Repository<CustomPage>,
    @InjectRepository(Album, 'polyv')
    private readonly albumRepository: Repository<Album>,
    /** #23525 D2：自定义域下 /material/:id 需要由素材反查归属（material.userid 是 ccUserId） */
    @InjectRepository(Material, 'polyv')
    private readonly materialRepository: Repository<Material>,
    private readonly trialService: TrialService,
  ) {}

  async assertAccess(dto: AssertAccessDto): Promise<{ result: 'allow' }> {
    const host = normalizeHost(dto.host);
    if (isPlatformDefaultHost(host)) {
      return { result: 'allow' };
    }

    const domainInfo = await this.customDomainService.getByHost({
      normalizedHost: host,
    });
    if (!domainInfo || domainInfo.status !== CustomDomainStatus.ENABLED) {
      throw new NotFoundException('域名未生效');
    }

    const ownerUserId = await this.resolveOwnerUserId(
      dto.pageType,
      dto.resourceId,
    );
    if (!ownerUserId) {
      throw new NotFoundException('资源不存在');
    }
    if (ownerUserId !== domainInfo.userId) {
      throw new ForbiddenException('无权访问');
    }
    return { result: 'allow' };
  }

  async resolveOwnerUserId(
    pageType: AssertAccessDto['pageType'],
    resourceId: string,
  ): Promise<string | null> {
    const trimmed = resourceId.trim();
    if (!trimmed) {
      return null;
    }

    if (pageType === 'column') {
      return this.videoColumnService.getUserIdByColumnRid(trimmed);
    }

    if (pageType === 'video') {
      const videoPoolId = getVPoolIdFromVid(trimmed);
      const userId = videoPoolId.substring(0, 10);
      if (!/^[a-zA-Z0-9]{10}$/.test(userId)) return null;
      const pool = await VideoPoolEntityFactory.getRepository(userId).findOne({ where: { video_pool_id: videoPoolId, userid: userId } });
      return pool?.userid || null;
    }

    if (pageType === 'album') {
      const album = await this.albumRepository.findOne({
        where: { albumId: trimmed, status: 'Y' },
        select: ['userId'],
      });
      if (!album?.userId) {
        return null;
      }
      return album.userId;
    }

    if (pageType === 'material') {
      // 不带 userid 过滤：页面型解析是「由资源反查归属」，排除软删除素材
      const material = await this.materialRepository.findOne({
        where: { materialId: trimmed, status: Not('deleted') },
        select: ['userid'],
      });
      if (!material?.userid) {
        return null;
      }
      return material.userid;
    }

    if (pageType === 'custom_page' && CUSTOM_PAGE_UUID_RE.test(trimmed)) {
      const page = await this.customPageRepository.findOne({
        where: { id: trimmed, status: CustomPageStatus.PUBLISHED },
        select: ['userid'],
      });
      return page?.userid ?? null;
    }

    return null;
  }

  @RedisCache({ ttl: 30, prefix: 'column_watch_origin' })
  async resolveColumnWatchOrigin(rid: string): Promise<string | null> {
    const normalizedRid = rid?.trim();
    if (!normalizedRid) {
      return null;
    }
    const userId =
      await this.videoColumnService.getUserIdByColumnRid(normalizedRid);
    if (!userId) {
      return null;
    }
    return this.customDomainService.getEnabledWatchOriginByUserId(userId);
  }

  async assertAccessWithCcUserIdFallback(
    dto: AssertAccessDto,
  ): Promise<{ result: 'allow' }> {
    const host = normalizeHost(dto.host);
    const trialOwner = await this.resolveOwnerUserId(dto.pageType, dto.resourceId);
    if (trialOwner) await this.trialService.assertPublic(trialOwner);
    if (isPlatformDefaultHost(host)) {
      return { result: 'allow' };
    }

    const domainInfo = await this.customDomainService.getByHost({
      normalizedHost: host,
    });
    if (!domainInfo || domainInfo.status !== CustomDomainStatus.ENABLED) {
      throw new NotFoundException('域名未生效');
    }

    let ownerUserId = await this.resolveOwnerUserId(
      dto.pageType,
      dto.resourceId,
    );

    if (
      !ownerUserId &&
      dto.pageType === 'custom_page' &&
      !CUSTOM_PAGE_UUID_RE.test(dto.resourceId.trim())
    ) {
      if (domainInfo.userId === dto.resourceId.trim()) {
        ownerUserId = domainInfo.userId;
      }
    }

    if (!ownerUserId) {
      throw new NotFoundException('资源不存在');
    }
    if (ownerUserId !== domainInfo.userId) {
      throw new ForbiddenException('无权访问');
    }
    return { result: 'allow' };
  }
}
