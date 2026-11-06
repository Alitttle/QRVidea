import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Redis } from 'ioredis';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { ViewerService } from '../../viewer/viewer.service';
import { VideoColumn } from '../../video-column/entities/video-column.entity';
import { ViewerLoginSource } from '../../viewer/viewer-login-source';

/** column-token-expired 返回体（可带续签 newToken） */
export type ColumnTokenCheckResult = {
  expired: boolean;
  newToken?: string;
};

@Injectable()
export class WebService {
  constructor(
    private readonly viewerService: ViewerService,
    @InjectRedis() private readonly redis: Redis,
    @InjectRepository(VideoColumn)
    private readonly videoColumnRepository: Repository<VideoColumn>,
  ) {}

  async checkViewerToken(token: string): Promise<boolean> {
    const expired = await this.redis.exists(token);
    return expired !== 1;
  }

  /**
   * 带专栏 rid 的观众 token 校验（观看端）
   *
   * Mexico 专栏统一 Web 游客；历史 weixinH5 专栏亦按 web 处理。
   */
  async checkColumnViewerToken(
    rid: string,
    token: string,
    guestViewerId?: string,
  ): Promise<ColumnTokenCheckResult> {
    const column = await this.videoColumnRepository.findOne({ where: { rid } });
    if (!column) {
      throw new NotFoundException('专栏不存在');
    }

    const columnSupportsGuest = true;
    const raw = await this.redis.get(token);

    if (!raw) {
      if (!columnSupportsGuest) {
        return { expired: true };
      }
      const gid = guestViewerId?.trim();
      if (!gid) {
        return { expired: true };
      }
      const guestViewer = await this.viewerService.findViewerById(gid);
      if (
        !guestViewer ||
        guestViewer.loginSource !== ViewerLoginSource.WEB_GUEST
      ) {
        return { expired: true };
      }
      const newToken = await this.viewerService.getToken({
        viewer: guestViewer,
        expireTime: 30 * 24 * 60 * 60,
        isGuestToken: true,
      });
      return { expired: false, newToken };
    }

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return { expired: true };
    }

    if (payload.jwtType !== 'viewer' || typeof payload.id !== 'string') {
      return { expired: true };
    }

    const viewerId = payload.id;
    const viewer = await this.viewerService.findViewerById(viewerId);
    if (!viewer) {
      return { expired: true };
    }

    const isGuestTokenInKv = Boolean(payload.isGuestToken);

    if (!isGuestTokenInKv) {
      return { expired: false };
    }

    if (!columnSupportsGuest) {
      return { expired: true };
    }
    const gid = guestViewerId?.trim();
    if (gid && gid !== viewerId) {
      return { expired: true };
    }
    return { expired: false };
  }
}
