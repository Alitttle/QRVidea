import { Injectable, Optional } from '@nestjs/common';
import { MediaAccessService } from '../media/media-access.service';
import { portResult } from '../common/common';
import { VideoPoolStatus } from '../common/type';
import { parseJson } from '../common/utils';
import { UserService } from '../user/user.service';
import type { User } from '../user/entity/user.entity';
import { VideoService } from './video.service';
import type { Ext } from './type';
import config from '../config';
import { qrPreviewClosedResult } from './play-profile-ext';
import { buildQrWatchEngagement } from './qr-watch-engagement';
import { EMPTY_WATCH_PAGE_PDF } from './watch-page-pdf';
import { resolveWatchDescription } from './html-to-plain-text';
import { rewriteLocalhostUrl } from '../common/vod-private-url';

type VodVideoRequest = {
  videoId: string;
  userId?: string;
  lang?: string;
};

type VerifyPasswordRequest = {
  videoId: string;
  password?: string;
  userId?: string;
  lang?: string;
};

@Injectable()
export class VodCompatService {
  constructor(
    private readonly videoService: VideoService,
    private readonly userService: UserService,
    @Optional() private readonly media?: MediaAccessService,
  ) {}

  async getVideoDetailJson(options: VodVideoRequest) {
    const pool = await this.videoService.getVideoPoolByPoolId(options.videoId);
    if (!pool || ![VideoPoolStatus.PUBLISHED, VideoPoolStatus.AUTO_PUBLISHED].includes(Number(pool.status))) {
      return portResult.notFound('video not found');
    }
    const closed = await this.rejectIfQrPreviewClosed(pool.userid);
    if (closed) {
      return closed;
    }
    const payload = await this.buildVideoDetailPayload(
      pool.video_pool_id,
      options.userId,
    );
    if (!payload) return portResult.notFound('video not found');
    return portResult.success('', payload);
  }

  async getVideoDetailJsonNoCache(options: VodVideoRequest) {
    const pool = await this.videoService.getVideoPoolByPoolId(options.videoId);
    if (!pool || ![VideoPoolStatus.PUBLISHED, VideoPoolStatus.AUTO_PUBLISHED].includes(Number(pool.status))) {
      return portResult.notFound('video not found');
    }
    const payload = await this.buildVideoDetailPayload(
      pool.video_pool_id,
      options.userId,
    );
    if (!payload) {
      return portResult.notFound('video not found');
    }
    // 专栏首屏也走 no-cache（避开二维码预览开关）。观看密码仍要保留，
    // 播放地址仅在服务端验证观看密码后返回。
    return portResult.success('', payload);
  }

  async verifyVideoPassword(options: VerifyPasswordRequest) {
    const pool = await this.videoService.getVideoPoolByPoolId(options.videoId);
    if (!pool || ![VideoPoolStatus.PUBLISHED, VideoPoolStatus.AUTO_PUBLISHED].includes(Number(pool.status))) {
      return portResult.notFound('video not found');
    }
    const closed = await this.rejectIfQrPreviewClosed(pool.userid);
    if (closed) {
      return closed;
    }
    const ext = this.parseExt(pool.ext);
    const requiredPassword = ext?.password?.trim();
    if (requiredPassword && requiredPassword !== options.password?.trim()) {
      return {
        status: 'fail',
        message: 'Password verification failed',
        statusCode: 4008,
        success: false,
        data: { videoId: pool.video_pool_id },
      };
    }
    const payload = await this.buildVideoDetailPayload(
      pool.video_pool_id,
      options.userId,
      true,
    );
    if (!payload) {
      return portResult.notFound('video not found');
    }
    // 密码已验证成功，返回完整播放数据且不再标记为需要密码
    return portResult.success('', {
      ...payload,
      passwordRequired: false,
    });
  }

  /**
   * QR 单视频分享页不是站点 feed：不返回同账号其它视频，避免上下滑切片。
   */
  getRelatedVideos(_videoId: string) {
    return portResult.success('', {
      isOpenRelatedVideo: false,
      all: { total: 0, list: [] },
      category: { list: [], total: 0 },
    });
  }

  getMoreAllRelatedVideos(_videoId: string, _size = 10, _offset = 0) {
    return portResult.success('', { total: 0, list: [] });
  }

  getMoreRelatedClassify() {
    return portResult.success('', []);
  }

  /**
   * 仅拦截二维码预览页 `/vod/video/*.json`。
   * 专栏播放走 `/vod/video-no-cache`，不受「预览页开关」影响。
   */
  private async rejectIfQrPreviewClosed(userid?: string | null) {
    if (await this.videoService.isQrPreviewClosed(userid)) {
      return qrPreviewClosedResult();
    }
    return null;
  }

  private async buildVideoDetailPayload(
    videoPoolId: string,
    cuplayerUserId?: string,
    passwordVerified = false,
  ) {
    const pool = await this.videoService.getVideoPoolByPoolId(videoPoolId);
    if (!pool || ![VideoPoolStatus.PUBLISHED, VideoPoolStatus.AUTO_PUBLISHED].includes(Number(pool.status))) {
      return null;
    }
    const ext = this.parseExt(pool.ext);
    const passwordRequired = Boolean(ext?.password?.trim()) && !passwordVerified;
    const protect = (url: string) => {
      if (passwordRequired) return '';
      if (config.deployMode !== 'private') return url;
      return pool.userid ? this.media?.protectUrl(url, { kind: 'video', owner: pool.userid, id: pool.video_pool_id, password: ext?.password || '' }) || '' : '';
    };
    const user = pool.userid
      ? await this.userService.findUserByVodUserId(pool.userid, cuplayerUserId)
      : null;
    const sourceVideoUrl = rewriteLocalhostUrl(this.resolveSourceVideoUrl(pool, ext));
    const m3u8Url = rewriteLocalhostUrl(
      ext?.default_hls_videolink ||
        ext?.m3u8_link1 ||
        this.toM3u8Url(sourceVideoUrl),
    );
    const resolutions = this.resolveResolutions(ext, m3u8Url);
    const firstResolution = resolutions[0] || {
      width: 1280,
      height: 720,
      m3u8Url,
    };
    const [realLikeCount, realPlayCount] = await Promise.all([
      this.videoService.getVideoLikeCount(pool.video_pool_id),
      pool.userid
        ? this.videoService.getUserDailyStats(pool.video_pool_id, pool.userid)
        : Promise.resolve(0),
    ]);
    const engagement = buildQrWatchEngagement({
      ext: ext as {
        showLikesEnabled?: string | boolean | null;
        showViewersEnabled?: string | boolean | null;
        baselikes?: number | string | null;
        baseviewers?: number | string | null;
      } | null,
      realLikeCount,
      realPlayCount,
    });
    const [pdf, watermark] = pool.userid
      ? await Promise.all([
          this.videoService.getWatchPagePdf(pool.userid, pool.video_pool_id),
          this.videoService.getWatchPageWatermark(pool.userid),
        ])
      : [{ ...EMPTY_WATCH_PAGE_PDF }, null];
    return {
      sourceVideoId: pool.video_pool_id,
      sourceVideoName: pool.title || '',
      description: resolveWatchDescription({
        intro: ext?.intro,
        describ: pool.describ,
      }),
      pdfMaterialId: passwordRequired ? '' : pdf.pdfMaterialId,
      pdfUrl: protect(pdf.pdfUrl),
      pdfTitle: passwordRequired ? '' : pdf.pdfTitle,
      duration: Number(ext?.playtime || 0),
      sourceVideoUrl: protect(sourceVideoUrl),
      m3u8Url: protect(m3u8Url),
      resolutions: passwordRequired ? [] : resolutions.map(item => ({ ...item, m3u8Url: protect(item.m3u8Url) })),
      ...engagement,
      player: {
        type: 'sourceVideo',
        width: firstResolution.width,
        height: firstResolution.height,
        isAutoPlay: Number(ext?.autoplay || 0),
        isMute: 0,
        forms: [],
        thumbnailUrl: protect(rewriteLocalhostUrl(ext?.first_image || ext?.coverimage || '')),
        ...(watermark && !passwordRequired ? { watermark: { ...watermark, url: protect(watermark.url) } } : {}),
      },
      brand: { ...this.buildBrandInfo(user, ext), logo: protect(ext?.logoimage || '') },
      passwordRequired,
      accessToken: '',
      vipInfo: {
        isHaveUser: false,
        isVip: false,
        isTrial: false,
        type: '',
        plan: '',
      },
    };
  }

  private buildBrandInfo(user: User | null, ext: Ext | null) {
    return {
      id: 0,
      name: user?.name || user?.company || '',
      pageBackgroundColor: '#ffffff',
      logo: ext?.logoimage || '',
      favicon: '',
      buttonColor: '#5C00CB',
      buttonTextColor: '#ffffff',
    };
  }

  private resolveSourceVideoUrl(pool: { field1?: string }, ext: Ext | null) {
    return (
      ext?.default_videolink ||
      ext?.mp4_link1 ||
      pool.field1 ||
      ext?.source_file ||
      ''
    );
  }

  private resolveResolutions(ext: Ext | null, m3u8Url: string) {
    const resolutions = String(ext?.resolution || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item, index) => {
        const [widthText, heightText] = item.toLowerCase().split('x');
        const width = Number(widthText);
        const height = Number(heightText);
        return {
          width: Number.isFinite(width) ? width : 1280,
          height: Number.isFinite(height) ? height : 720,
          m3u8Url: this.getResolutionM3u8Url(ext, index, m3u8Url),
        };
      });
    if (!resolutions.length) {
      return [{ width: 1280, height: 720, m3u8Url }];
    }
    return resolutions;
  }

  private getResolutionM3u8Url(
    ext: Ext | null,
    resolutionIndex: number,
    fallbackM3u8Url: string,
  ): string {
    if (!ext) {
      return fallbackM3u8Url;
    }
    const directLinks = [ext.m3u8_link1, ext.m3u8_link2, ext.m3u8_link3];
    const direct = directLinks[resolutionIndex];
    if (direct) {
      return rewriteLocalhostUrl(direct);
    }
    const mp4Links = [ext.mp4_link1, ext.mp4_link2, ext.mp4_link3];
    const mp4 = mp4Links[resolutionIndex];
    if (mp4) {
      return rewriteLocalhostUrl(this.toM3u8Url(mp4));
    }
    return fallbackM3u8Url;
  }

  private parseExt(ext?: string | null): Ext | null {
    if (!ext) {
      return null;
    }
    return parseJson(ext) as Ext | null;
  }

  private toM3u8Url(url: string): string {
    if (!url) {
      return '';
    }
    if (url.endsWith('.m3u8')) {
      return url;
    }
    let normalizedUrl = url;
    if (config.deployMode === 'private' && config.vodHlsDomain) {
      try {
        const parsed = new URL(normalizedUrl);
        const base = config.vodHlsDomain.replace(/\/$/, '');
        normalizedUrl = `${base}${parsed.pathname}`;
      } catch {
        // keep original
      }
    } else if (normalizedUrl.includes('://video.kingswayvideo.com/')) {
      normalizedUrl = normalizedUrl.replace(
        '://video.kingswayvideo.com/',
        '://video-hls.kingswayvideo.com/',
      );
    }
    if (normalizedUrl.endsWith('.mp4')) {
      return `${normalizedUrl}/index.m3u8`;
    }
    return normalizedUrl;
  }
}
