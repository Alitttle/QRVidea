import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import config from '../config';
import { getVPoolIdFromVid, vidFromVideoPoolId } from '../common/tools';
import { CustomDomain } from '../custom-domain/entity/custom-domain.entity';
import { CustomDomainStatus } from '../custom-domain/enum/custom-domain-status.enum';
import { normalizeAliasName } from '../custom-domain/utils/domain-name.util';

/**
 * 视频观看链接（ViewUrl，T13）下发。
 *
 * 规则**必须与 PC 管理后台的 getViewLink 完全一致**（D8）：
 * cuplayer-admin/src/tools/common.ts:128-138 + src/utils/resolveWatchShareBaseUrl.ts:17
 *  - vid = video_pool_id，不含 `_` 时补首字符（`${id}_${id.charAt(0)}`），已含 `_` 原样；
 *  - 自定义域名生效（custom_domain.status = enabled 且有 aliasName）→ `https://{alias}`；
 *    否则 → `https://{config.playerWatchDomain}`（dev/test=develop-3-my.polyv.net、pre/prod=go.plvideo.cn）；
 *  - 路径 `/front/video/view?vid=`，**不加 entry=qrcode**（PC 二维码弹窗用的就是裸 getViewLink）。
 *
 * 说明：这里没有注入 `CustomDomainService`，因为 CustomDomainModule → VideoColumnModule → VideoModule
 * 会与本服务所在的 VideoModule 形成模块环；改为直接读 custom_domain 表，
 * 与 `CustomDomainService.getEnabledWatchOriginByUserId()` 保持同一套判定（status=enabled + normalizeAliasName）。
 */
@Injectable()
export class ViewUrlService {
  constructor(
    @InjectRepository(CustomDomain, 'polyv')
    private readonly customDomainRepository: Repository<CustomDomain>,
  ) {}

  /**
   * 平台默认**视频**观看域 origin（对齐 PC 的 VITE_PLAYER_WATCH_DOMAIN）。
   * 只服务旧视频观看页 `/front/video/view`；素材预览页不要用它，见 `getDefaultWatchAppOrigin()`。
   */
  getDefaultWatchOrigin(): string {
    const domain = String(config.playerWatchDomain || '')
      .trim()
      .replace(/^https?:\/\//i, '')
      .replace(/\/+$/, '');
    const watchBase = this.getDefaultWatchAppOrigin();
    if (config.deployMode === 'private' && watchBase.replace(/^https?:\/\//i, '') === domain) {
      return watchBase;
    }
    return `https://${domain}`;
  }

  /**
   * 账号已生效的自定义域名 origin；没有则返回 null。
   * @param userId cuplayer 库 user.userId（= union_user.unionid，custom_domain.user_id 存的是它）
   */
  async getEnabledCustomDomainOrigin(userId: string): Promise<string | null> {
    if (!userId) {
      return null;
    }
    const record = await this.customDomainRepository.findOne({
      where: { userId, status: CustomDomainStatus.ENABLED },
      select: ['aliasName'],
    });
    if (!record?.aliasName?.trim()) {
      return null;
    }
    const host = normalizeAliasName(record.aliasName);
    return host ? `https://${host}` : null;
  }

  /**
   * 酷播云观看应用（专栏 / 自定义页面 / 素材预览页）的平台默认 origin，即 config.watchDomain。
   *
   * 必须与 `getDefaultWatchOrigin()` 区分：
   *  - `config.playerWatchDomain`（dev/test=develop-3-my.polyv.net、pre/prod=go.plvideo.cn）只服务旧视频观看页
   *    `/front/video/view`，**不承载** `/material/:id`；
   *  - `config.watchDomain`（test-watch.cuplayer.com / pre-watch.52player.net / watch.52player.net）才是
   *    cuplayer-watch 应用（Nuxt）的域，素材预览页 `pages/material/[id].vue` 属于该应用
   *    （对齐 cuplayer-admin 的 VITE_WATCH_DOMAIN 与 custom-page 的下发口径）。
   * 保留协议（local 为 http://127.0.0.1:10400），只去掉尾部斜杠。
   */
  getDefaultWatchAppOrigin(): string {
    const raw = String(config.watchDomain || '')
      .trim()
      .replace(/\/+$/, '');
    if (!raw) {
      return '';
    }
    return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  }

  /**
   * 按墨西哥 userId 解析视频观看 origin。custom_domain.user_id 存的就是该 userId。
   */
  async resolveWatchOriginByCcUserId(ccUserId: string): Promise<string> {
    const aliasOrigin = ccUserId
      ? await this.getEnabledCustomDomainOrigin(ccUserId)
      : null;
    return aliasOrigin || this.getDefaultWatchOrigin();
  }

  /**
   * 拼观看链接。origin 由调用方解析（一次请求内可复用），vid 按 PC 规则补首字符。
   */
  buildViewUrl(origin: string, vid: string): string {
    const videoPoolId = getVPoolIdFromVid(String(vid || '').trim());
    if (!videoPoolId) {
      return '';
    }
    return `${origin}/front/video/view?vid=${vidFromVideoPoolId(videoPoolId)}`;
  }

  /**
   * 取单个视频的观看链接。
   */
  async getViewUrl(ccUserId: string, vid: string): Promise<string> {
    const origin = await this.resolveWatchOriginByCcUserId(ccUserId);
    return this.buildViewUrl(origin, vid);
  }

  /**
   * 给视频列表批量补 viewUrl（一次请求只解析一次 origin）。
   * 原地补字段，不改既有字段；解析失败时回落到平台默认观看域，不抛异常影响列表接口。
   */
  async attachViewUrls<T extends { video_pool_id: string }>(
    ccUserId: string,
    list: T[],
  ): Promise<(T & { viewUrl: string })[]> {
    if (!Array.isArray(list) || list.length === 0) {
      return (list || []) as (T & { viewUrl: string })[];
    }
    const origin = await this.resolveWatchOriginByCcUserId(ccUserId)
      .catch(() => this.getDefaultWatchOrigin());
    return list.map((item) => ({
      ...item,
      viewUrl: this.buildViewUrl(origin, item.video_pool_id),
    }));
  }

  /**
   * 素材分享链接 origin：自定义域名生效用 alias，否则用观看**应用**平台默认域（config.watchDomain）。
   *
   * 注意：**不要**复用 `resolveWatchOriginByCcUserId()`——它兜底到 `playerWatchDomain`（视频观看页域），
   * 拼出的 `{develop-3-my.polyv.net}/material/{id}` 在观看应用上不存在，扫码/复制链接会 404。
   * ccUserId 即墨西哥 userId，自定义域名按该 id 查找。
   */
  async resolveMaterialShareOriginByCcUserId(
    ccUserId: string,
  ): Promise<string> {
    const aliasOrigin = ccUserId
      ? await this.getEnabledCustomDomainOrigin(ccUserId)
      : null;
    return aliasOrigin || this.getDefaultWatchAppOrigin();
  }

  /**
   * 非视频素材分享链接（#23525 D2/D4）：`{origin}/material/{materialId}`。
   * 不带 `entry=qrcode`——复制链接与二维码指向同一页面，是否带来源参数由调用方追加。
   * `origin` 由调用方解析（一次请求内可复用）。
   */
  buildMaterialShareUrl(origin: string, materialId: string): string {
    const id = String(materialId || '').trim();
    if (!id || !origin.trim()) {
      return '';
    }
    return `${origin}/material/${encodeURIComponent(id)}`;
  }

  /**
   * 给素材列表批量补 shareUrl（一次请求只解析一次 origin，origin = 观看应用域 / 自定义域名）。
   * `video` 类型不给分享链接（D1：视频分享走安全视频观看链接），shareUrl 固定为空串。
   */
  async attachMaterialShareUrls<T extends { materialId: string; type: string }>(
    ccUserId: string,
    list: T[],
  ): Promise<(T & { shareUrl: string })[]> {
    if (!Array.isArray(list) || list.length === 0) {
      return (list || []) as (T & { shareUrl: string })[];
    }
    try {
      const origin = await this.resolveMaterialShareOriginByCcUserId(ccUserId);
      return list.map((item) => ({
        ...item,
        shareUrl:
          item.type === 'video'
            ? ''
            : this.buildMaterialShareUrl(origin, item.materialId),
      }));
    } catch {
      // 分享链接解析失败不得影响素材列表接口，降级为空串（对齐 attachViewUrls 的调用方口径）
      return list.map((item) => ({ ...item, shareUrl: '' }));
    }
  }
}
