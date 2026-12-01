import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  CancelUploadDto,
  CheckChangeVideoDto,
  DeleteVideoDto,
  DeleteVideosDto,
  EditpoolFimageDto,
  EditVideoDto,
  GetVideoListDto,
  RecoverVideoDto,
  ReviewVideoDto,
  SavePlayProfileDto,
  SaveVideoBaseDto,
  UpdateWechatPageInfoDto,
  UploadHeartBeatDto,
  UploadVideoDto,
  UploadVideoFailDto,
  UploadVideoItemDto,
  UploadVideoSuccessDto,
  VideoBasicInfoDto,
} from './dto/video.dto';
import { VideoPoolExtDto } from './dto/video-ext.dto';
import {
  buildUploadQueueExtra,
  isAntiRecordEnabled,
  mergeAntiRecordExtraIntoExt,
  pickAntiRecordFields,
} from './upload-queue-anti-record';
import {
  ChildUserLevel,
  UploadType,
  UploadVideoQueueStatus,
  VideoPoolStatus,
} from '../common/type';
import { resolveUploadTypeByClient } from '../common/enums/upload-client.enum';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository, UpdateResult, MoreThan } from 'typeorm';
import { portResult } from '../common/common';
import { normalizeExtUrls } from '../common/vod-private-url';
import {
  UploadVideoQueue,
  Video_Pool,
  VideoPoolAll,
  VideoPoolEntityFactory,
} from './entity/video_pool.entity';
import { createHash, randomUUID } from 'crypto';
import { networkInterfaces } from 'os';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { UPLOADING_VIDEO_LIST } from '../common/redisStaticVal';
import { toVideoPoolDescrib } from './html-to-plain-text';
import {
  getTimestamp,
  parseJson,
  sanitizeDbText,
  sanitizeFilename,
} from '../common/utils';
import { outputLogger } from '../common/initLogger';
import config, { env } from '../config';
import { plainToInstance } from 'class-transformer';
import { VideoMonthlyEntityFactory } from './entity/video_monthly.entity';
import path from 'path';
import { AliOssBucket } from '../ali-oss/ali-oss-bucket';
import { AliOssService } from '../ali-oss/ali-oss.service';
import { CacheManagerService } from '../cache-manager/cache-manager.service';
import { v4 as uuidv4 } from 'uuid';
import { BUCKETS } from '../ali-oss/ali-oss-bucket';
import { VideoCoverUploadDto, UploadImageToOssDto } from './dto/video.dto';
import fs from 'fs';
import { VideoLog } from './entity/video_log.entity';
import { DeleteVideoItem, Ext, PermanentDeleteVideoRow } from './type';
import { UserForToken } from '../types/request';
import { CcUserChildren } from '../user/entity/cc-user-children.entity';
import { User } from '../user/entity/user.entity';
import { isChildRestrictedToOwnVideos } from '../user-children/child-login-acl';
import { Readable } from 'stream';
import QRCode from 'qrcode';
import { TrialService } from '../trial/trial.service';
import {
  getVPoolIdFromVid,
  isLikelyVideoIdKeyword,
  normalizeVideoSearchKeyword,
} from '../common/tools';
import { ViewUrlService } from './view-url.service';
import { VideoEntityFactory } from './entity/video.entity';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { PackageEntitlementService } from '../user/package-entitlement.service';
import { HostSetting } from './entity/host-setting.entity';
import { PlayProfile } from './entity/play-profile.entity';
import { isQrPreviewClosedFromExt } from './play-profile-ext';
import { resolvePlayerDomainLimit } from './player-domain-limit';
import {
  DEFAULT_WATERMARK_LOCATION,
  resolveWatermarkLocation,
} from './watermark-location';
import { Ccuserjoinitem } from './entity/ccuserjoinitem.entity';
import { UserConfigItemEntity } from '../user/entity/user-config-item.entity';
import {
  SharePageFooterSettingUpdateParam,
  HostSettingSaveDto,
  VideoSettingPostDto,
} from './dto/video.dto';
import { UserGlobalService } from '../user/user.global.service';
import { UserConfigEntity } from '../user/entity/user-config.entity';
import {
  YesNoStatus,
  ResourceCodeConst,
} from '../resource-check/resource.types';
import { sendMsgToEmail } from '../common/email';
import { CataProfile } from '../cata/entity/cata_profile.entity';
import { MaterialService } from '../material/material.service';
import { EncoderService } from '../encoder/encoder.service';
import { CosService } from '../cos/cos.service';
import {
  EMPTY_WATCH_PAGE_PDF,
  resolveWatchPagePdf,
  type WatchPagePdf,
} from './watch-page-pdf';
import {
  resolveWatchPageWatermark,
  type WatchPageWatermark,
} from './watch-page-watermark';
import { VideoSetting } from './entity/video_setting.entity';
import { SubtitleTask } from './entity/subtitle_task.entity';
import { TrashVideoQueueService } from './trash-video-queue.service';
import { SpaceStatManager } from '../resource-check/space-stat-manager.service';
import { decreaseCataStatsSizeByVideos } from '../cata/cata-stats.helper';
import { resolveCatatreeForCataid } from '../cata/resolve-catatree';
import {
  SharePageFooterService,
  DEFAULT_SHARE_PAGE_FOOTER_CONTENT,
  DEFAULT_SHARE_PAGE_FOOTER_URL,
} from './share-page-footer.service';
import { ColumnWatchCdnService } from '../cdn/column-watch-cdn.service';
import { CustomPageWatchCdnService } from '../cdn/custom-page-watch-cdn.service';
import {
  clearWatchLearningMaterialCacheForColumns,
  resolveColumnsUsingVideoPoolId,
} from '../video-column/watch-learning-material-cache';

const DEL_VIDEO_LOCK_PREFIX = 'del_video_lock:';

function getFirstNonInternalIPv4(): string | undefined {
  const nets = networkInterfaces() ?? {};
  for (const infos of Object.values(nets)) {
    if (!infos) continue;
    for (const info of infos) {
      const fam = info.family as string | number;
      const isV4 = fam === 'IPv4' || fam === 4;
      if (isV4 && !info.internal) {
        return info.address;
      }
    }
  }
  return undefined;
}

/** Response from Java `/v1/smart-subtitle/create` API */
interface CreateVodSrtTaskResponse {
  code?: number;
  error?: { desc?: string };
}

function copyStringExtFields(
  target: Record<string, string | number>,
  source: { [key: string]: unknown } | null,
  keys: string[],
): void {
  if (!source) {
    return;
  }
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'string' && value) {
      target[key] = value;
    }
  }
}

@Injectable()
export class VideoService {
  constructor(
    @InjectRedis() private readonly redis: Redis,

    @InjectDataSource('polyv') private polyvDataSource: DataSource,

    @InjectRepository(UploadVideoQueue, 'polyv')
    private uploadVideoQueueRepository: Repository<UploadVideoQueue>,

    private readonly aliOssService: AliOssService,

    private readonly cacheManagerService: CacheManagerService,

    private readonly userResourceAvailableService: UserResourceAvailableService,

    @InjectRepository(VideoLog, 'polyv')
    private videoLogRepository: Repository<VideoLog>,

    @InjectRepository(User, 'default')
    private userRepository: Repository<User>,

    @InjectRepository(CcUserChildren, 'polyv')
    private ccUserChildrenRepository: Repository<CcUserChildren>,

    @InjectRepository(HostSetting, 'polyv')
    private hostSettingRepository: Repository<HostSetting>,

    @InjectRepository(PlayProfile, 'polyv')
    private playProfileRepository: Repository<PlayProfile>,

    @InjectRepository(UserConfigItemEntity, 'polyv')
    private userConfigItemRepository: Repository<UserConfigItemEntity>,

    @InjectRepository(Ccuserjoinitem, 'polyv')
    private ccuserjoinitemRepository: Repository<Ccuserjoinitem>,

    @InjectRepository(UserConfigEntity, 'polyv')
    private userConfigRepository: Repository<UserConfigEntity>,

    @InjectRepository(CataProfile, 'polyv')
    private cataProfileRepository: Repository<CataProfile>,

    @InjectRepository(VideoSetting, 'default')
    private videoSettingRepository: Repository<VideoSetting>,

    private readonly userGlobalService: UserGlobalService,

    private readonly packageEntitlementService: PackageEntitlementService,

    private readonly materialService: MaterialService,
    private readonly encoderService: EncoderService,
    private readonly cosService: CosService,
    private readonly trashVideoQueueService: TrashVideoQueueService,
    private readonly spaceStatManager: SpaceStatManager,
    private readonly sharePageFooterService: SharePageFooterService,
    private readonly columnWatchCdnService: ColumnWatchCdnService,
    private readonly customPageWatchCdnService: CustomPageWatchCdnService,
    /**
     * 观看链接下发（T13 / D8）：给 get-video-list 的每一项补 viewUrl。
     * 用 `@Optional()` 是为了不影响未提供该 provider 的既有单测；生产由 VideoModule 注入。
     * 缺失或解析失败时列表照旧返回（不带 viewUrl）。
     * D14：**没有**独立的 `GET /video/view-url` 对外路由，列表项的 viewUrl 是唯一出口，
     * ViewUrlService 只作为内部服务保留。
     */
    @Optional() private readonly viewUrlService?: ViewUrlService,
    @Optional() private readonly trialService?: TrialService,
  ) {}

  // 上传视频
  async uploadVideo(options: {
    user: UserForToken;
    body: UploadVideoDto;
    ip: string;
  }) {
    const { user, body, ip } = options;
    const { videos } = body;
    const userId = user.ccUserId;
    const uploadType = resolveUploadTypeByClient(body.uploadClient);
    const account = await this.userRepository.findOne({
      where: { userId },
    });
    if (!account) {
      return portResult.fail('用户不存在');
    }
    let totalSize = 0;
    body.videos.map((item) => {
      totalSize += item.size;
    });
    const spaceItemState =
      await this.userResourceAvailableService.getSpaceItemStateByUserId(userId);
    // 剩余空间
    const residualSpace = spaceItemState.getDisplayTotalAvailable();
    // 判断是否超出空间限制
    const isExceed = spaceItemState.isNoAmountAndOutOfAvailable();
    if (isExceed || totalSize > residualSpace) {
      return portResult.fail('空间不足');
    }
    const result: (string | null)[] = [];
    const queue: UploadVideoQueue[] = [];

    for (const video of videos) {
      const { vid } = video;
      if (vid) {
        // 替换视频
        const replaceResult = await this.replaceVideo({
          user,
          body: video,
          clientIp: ip,
          uploadType,
        });
        if (replaceResult.statusCode !== 200) {
          result.push(null);
        } else {
          result.push(
            (replaceResult.data as { videoPoolId: string }).videoPoolId,
          );
        }
        continue;
      }
      // 上传新视频
      const task = await this.uploadNewVideo({
        user,
        video,
        userId,
        clientIp: ip,
        uploadType,
      });
      if (!task) {
        result.push(null);
        continue;
      }
      queue.push(task);
      result.push(task.videoPoolId);
    }
    // 保存到数据库
    if (queue.length > 0) {
      await this.uploadVideoQueueRepository.save(queue);
    }
    // 心跳
    if (result.length > 0) {
      await this.addHeartbeatToRedis(
        userId,
        result.filter(Boolean) as string[],
      );
    }
    return portResult.success('', result);
  }

  async getSharePageFoolterSetting(userid: string) {
    // 检查是否为酷播免费版用户
    const isCuplayeFreePackageUser =
      await this.userGlobalService.isCuplayeFreePackageUser(userid);

    if (isCuplayeFreePackageUser) {
      // 免费用户固定展示 QRVeo 技术支持页脚，不可自定义
      return portResult.success('', {
        isFreePackageUser: 'Y',
        sharePageFooterEnabled: 'Y',
        sharePageFooterContent: DEFAULT_SHARE_PAGE_FOOTER_CONTENT,
        sharePageFooterUrl: DEFAULT_SHARE_PAGE_FOOTER_URL,
      });
    }

    // 获取用户配置项
    const configItems = await this.userConfigItemRepository.find({
      where: { userId: userid },
    });

    const configMap = new Map<string, string>();
    configItems.forEach((item) => {
      configMap.set(item.configKey, item.configValue);
    });

    return portResult.success('', {
      isFreePackageUser: 'N',
      sharePageFooterEnabled: configMap.get('sharePageFooterEnabled') || 'N',
      sharePageFooterContent: configMap.get('sharePageFooterContent') || '',
      sharePageFooterUrl: configMap.get('sharePageFooterUrl') || '',
    });
  }

  // ===== Share Page Footer Setting (/share-page/update) =====
  async updateSharePageFooterConfig(
    userid: string,
    updateParam: SharePageFooterSettingUpdateParam,
  ) {
    // 检查是否为酷播免费版用户，如果是则不允许更新
    const isCuplayeFreePackageUser =
      await this.userGlobalService.isCuplayeFreePackageUser(userid);
    if (isCuplayeFreePackageUser) {
      return portResult.fail('配置更新失败');
    }

    const content = (updateParam.sharePageFooterContent || '').trim();
    const url = (updateParam.sharePageFooterUrl || '').trim();
    const enabled = updateParam.sharePageFooterEnabled || 'N';

    if (content.length > 12) {
      return portResult.fail('页脚不能超过12个字符');
    }
    if (url.length > 255) {
      return portResult.fail('页脚链接不能超过255个字符');
    }

    // Store in user_config_item like Java via three keys
    // 使用正确的configKey，对应Java的UserConfigKey枚举
    await this.saveUserConfigBatch(userid, [
      {
        configKey: 'sharePageFooterEnabled',
        configValue: enabled,
        enabled: 'Y',
      },
      {
        configKey: 'sharePageFooterContent',
        configValue: content,
        enabled: 'Y',
      },
      {
        configKey: 'sharePageFooterUrl',
        configValue: url,
        enabled: 'Y',
      },
    ]);
    await this.sharePageFooterService.invalidateResolveForWatchCache(userid);
    await this.columnWatchCdnService.purgeAllColumnPagesByUserId(userid);
    await this.customPageWatchCdnService.purgeAllCustomPagesByUserId(userid);
    return portResult.success('');
  }

  private async saveUserConfigBatch(
    userId: string,
    items: { configKey: string; configValue: string; enabled?: 'Y' | 'N' }[],
  ) {
    // 对应Java的saveOrUpdateBatch方法，使用事务确保原子性
    await this.polyvDataSource.transaction(async (manager) => {
      // 查找已存在的配置
      const existItems = await manager.find(UserConfigItemEntity, {
        where: { userId },
      });

      const existMap = new Map<string, UserConfigItemEntity>();
      existItems.forEach((item) => {
        existMap.set(item.configKey, item);
      });

      // 分成插入和更新两组进行操作
      const addItems: UserConfigItemEntity[] = [];
      const updateItems: UserConfigItemEntity[] = [];

      for (const item of items) {
        const existItem = existMap.get(item.configKey);
        if (!existItem) {
          // 新增
          const newItem = manager.create(UserConfigItemEntity, {
            userId,
            configKey: item.configKey,
            configValue: item.configValue ?? '',
            enabled: item.enabled ?? 'Y',
          });
          addItems.push(newItem);
        } else {
          // 更新
          existItem.configValue = item.configValue ?? '';
          existItem.enabled = item.enabled ?? existItem.enabled;
          existItem.lastModified = new Date();
          updateItems.push(existItem);
        }
      }

      // 执行更新和新增操作
      if (updateItems.length > 0) {
        await manager.save(updateItems);
      }
      if (addItems.length > 0) {
        await manager.save(addItems);
      }
    });
  }

  async getHostSetting(userid: string) {
    // 获取host_setting记录
    let hostSetting = await this.hostSettingRepository.findOne({
      where: { userid },
    });

    // 如果没有记录，创建默认记录
    if (!hostSetting) {
      hostSetting = await this.hostSettingRepository.save({
        userid,
        settingType: 0,
        disableHost: '',
        enableHost: '',
      });
    }

    // 墨西哥套餐不再写 ccuserjoinitem；无配额项时与前端默认 5 对齐
    const playerDomainItemId = 8; // user.item.player.domain.id=8
    const item = await this.getFunctionItem(userid, playerDomainItemId);
    const domainNum = resolvePlayerDomainLimit(item?.munber);

    return portResult.success('', {
      ...hostSetting,
      domainNum,
    });
  }

  // ===== Host Setting Save (/secure/setting/host_setting_save) =====
  async saveHostSetting(userid: string, dto: HostSettingSaveDto) {
    let disableHost = dto.disableHost || '';
    let enableHost = dto.enableHost || '';
    const settingType = dto.settingType ?? 0;

    // strip http/https
    disableHost = disableHost
      .replaceAll('http://', '')
      .replaceAll('https://', '')
      .trim();
    enableHost = enableHost
      .replaceAll('http://', '')
      .replaceAll('https://', '')
      .trim();

    // 检查域名数量限制
    // 从system.properties获取播放器域名功能项的ID
    const playerDomainItemId = 8; // user.item.player.domain.id=8
    const item = await this.getFunctionItem(userid, playerDomainItemId);
    const domainLimit = resolvePlayerDomainLimit(item?.munber);

    const disableHostSize = disableHost
      ? disableHost.split(',').filter(Boolean).length
      : 0;
    const enableHostSize = enableHost
      ? enableHost.split(',').filter(Boolean).length
      : 0;

    // 提交的域名个数超出了限制的个数
    if (disableHostSize > domainLimit || enableHostSize > domainLimit) {
      return portResult.fail('域名数量超出限制');
    }

    const existed = await this.hostSettingRepository.findOne({
      where: { userid },
    });

    if (!existed) {
      await this.hostSettingRepository.save({
        userid,
        settingType,
        disableHost,
        enableHost,
      });
      outputLogger.info(
        `${userid}: hostSetting INSERT settingType:${settingType} disableHost:${disableHost} enableHost:${enableHost}`,
      );
    } else {
      await this.hostSettingRepository.update(
        { userid },
        { settingType, disableHost, enableHost },
      );
      outputLogger.info(
        `${userid}: hostSetting UPDATE settingType:${settingType} disableHost:${disableHost} enableHost:${enableHost}`,
      );
    }

    // 清理用户缓存
    await this.userGlobalService.deleteUserCache(userid);
    return portResult.success('');
  }

  async saveVideoSetting(userid: string, dto: VideoSettingPostDto) {
    const {
      previewDuration = 180,
      definition = '2',
      width = '600',
      height = '0',
      autoplay = '0',
      watermarkurl1 = '',
      watermarkshow = '0',
      watermarklocation = DEFAULT_WATERMARK_LOCATION,
      isEdu = '',
      closeview = '',
      validUrl2 = '',
      h5player = '',
      preload = 'true',
      encode_aac,
      traceStream = -1,
    } = dto;

    const resolvedWatermarkLocation =
      resolveWatermarkLocation(watermarklocation);

    // 参数验证
    if (!watermarkurl1 && watermarkshow === '1') {
      return portResult.fail('请上传水印');
    }

    if (closeview && closeview !== '0' && closeview !== '1') {
      return portResult.fail('参数 closeview 有误');
    }

    try {
      const isVideoEncrypt =
        await this.packageEntitlementService.isVideoEncryptEnabled(userid);

      // 更新所有视频的默认配置（简化：记录日志，实际批量变更视频逐渐迁移到用户层配置）
      outputLogger.info(
        `update all default video config's previewDuration. userid=${userid}, previewDuration=${previewDuration}`,
      );

      // 更新用户配置（user_config 表）：存在则更新，不存在则新增
      let userconfig: UserConfigEntity | null =
        await this.userConfigRepository.findOne({
          where: { userId: userid },
        });
      if (userconfig) {
        userconfig.previewDuration = previewDuration;
        await this.userConfigRepository.save(userconfig);
      } else {
        userconfig = this.userConfigRepository.create({
          userId: userid,
          previewDuration: previewDuration,
        });
        await this.userConfigRepository.save(userconfig);
      }

      // 视频设置-PLAYPROFILE
      const playProfile = await this.playProfileRepository.findOne({
        where: { userid },
      });

      const ext: Record<string, string | number> = {
        definition,
        width,
        height,
        autoplay,
        h5player,
        watermarkurl1,
        watermarklocation: resolvedWatermarkLocation,
        isEdu,
        closeview,
        watermark_show: watermarkshow,
        preload,
      };

      // 保留已存在的 validUrl 系列字段（账户级，防录屏/授权播放用），避免整体覆盖丢失
      // validUrl2 由入参传入（全局设置页输入框），validUrl 无入参，需从旧 ext 保留
      copyStringExtFields(
        ext,
        playProfile ? parseJson(playProfile.ext) : null,
        ['validUrl', 'validUrl_backup', 'validUrl2_backup'],
      );

      if (encode_aac) {
        ext.encode_aac = encode_aac;
      }

      if (isVideoEncrypt && validUrl2) {
        ext.validUrl2 = validUrl2;
      }

      if (traceStream !== -1) {
        ext.traceStream = traceStream;
      }

      if (playProfile) {
        // 更新现有记录
        await this.playProfileRepository.update(
          { userid },
          {
            status: 60,
            ext: JSON.stringify(ext),
          },
        );
        outputLogger.info(
          `video setting update, userid: ${userid}, setting: ${JSON.stringify(ext)}`,
        );
      } else {
        // 创建新记录
        await this.playProfileRepository.save({
          userid,
          status: 60,
          ext: JSON.stringify(ext),
        });
        outputLogger.info(
          `video setting add, userid: ${userid}, setting: ${JSON.stringify(ext)}`,
        );
      }

      // 清理用户缓存
      await this.userGlobalService.deleteUserCache(userid);

      // 发送邮件通知
      // await this.sendEmailMsg(isEdu, closeview, userid, user, userconfig, ext);

      // 记录日志
      outputLogger.info(
        'playProfileSetting UPDATE',
        `userid=${userid} ext=${JSON.stringify(ext)}`,
      );

      // 更新目录配置：对齐Java updateExtFieldsByUserId
      await this.updateCataProfileExtFieldsByUserId(userid, {
        closeView: closeview,
      });

      return portResult.success('保存成功');
    } catch (error) {
      outputLogger.error('保存视频设置失败', error);
      return portResult.fail('出错了');
    }
  }

  /** 后台「视频预览页开关」关闭时，二维码观看页不应再返回可播放数据 */
  async isQrPreviewClosed(userid?: string | null): Promise<boolean> {
    if (!userid) {
      return false;
    }
    const playProfile = await this.playProfileRepository.findOne({
      where: { userid },
    });
    return isQrPreviewClosedFromExt(playProfile?.ext);
  }

  // 对齐Java GET /secure/setting/video
  async getVideoSetting(userid: string) {
    // 1) 用户全局配置（若不存在则创建默认）
    let userconfig = await this.userConfigRepository.findOne({
      where: { userId: userid },
    });
    if (!userconfig) {
      // 严格对齐 Java UserConfigManagerImpl.addDefaultUserConfig
      const tsDomainPrefix = 'uc';
      userconfig = this.userConfigRepository.create({
        userId: userid,
        hlsLevel: 'open',
        cdnPlan: 1,
        hlsDomainPrefix: tsDomainPrefix || null,
        tsCdn: tsDomainPrefix || null,
        ptsCdn: tsDomainPrefix || null,
        previewDuration: 180,
        hlsPrivate: 0,
        nkv: 12,
        status: YesNoStatus.YES,
      });
      await this.userConfigRepository.save(userconfig);
    }

    // 2) PlayProfile（若不存在则创建默认）
    let playProfile = await this.playProfileRepository.findOne({
      where: { userid },
    });
    if (!playProfile) {
      const defaultExt: Record<string, string | number> = {
        definition: '2',
        width: '600',
        height: '0',
        autoplay: '0',
        h5player: '',
        watermarkurl1: '',
        watermarklocation: DEFAULT_WATERMARK_LOCATION,
        isEdu: '',
        closeview: '',
        watermark_show: '0',
        preload: 'true',
        traceStream: -1,
      };
      playProfile = await this.playProfileRepository.save({
        userid,
        status: 60,
        ext: JSON.stringify(defaultExt),
      });
    }

    const isVideoEncrypt =
      await this.packageEntitlementService.isVideoEncryptEnabled(userid);

    // 4) 智能字幕功能入口开关
    // 已与前端约定：未开通功能则 smartSubtitleAutoApplyEnabled 置为 null, 前端不显示设置入口
    let ext = parseJson(playProfile.ext) as Record<
      string,
      string | number | null
    > | null;
    if (!ext) ext = {};
    // 私有化：水印地址历史可能存回环地址/强制 https 的 RustFS 地址，统一改写为对外端点
    normalizeExtUrls(ext);
    const playProfileVo = {
      ...playProfile,
      ext,
    };

    // 5) 其他标识（是否显示traceStream开关）
    const traceStreamShow = true; // 可按配置接入

    return portResult.success('', {
      isVideoEncrypt,
      playProfile: playProfileVo,
      userconfig,
      user: null,
      traceStreamShow,
    });
  }

  // 对齐 Java：根据用户ID批量更新目录配置的ext字段
  private async updateCataProfileExtFieldsByUserId(
    userid: string,
    updateMap: Record<string, string>,
  ): Promise<void> {
    const entries = Object.entries(updateMap).filter(([, v]) => v != null);
    if (entries.length === 0) {
      return;
    }
    const args: string[] = ["COALESCE(ext, '{}')"]; // 原ext
    for (const [key] of entries) {
      args.push(`'$.${key}'`);
      args.push(`:${key}`);
    }
    const expr = `JSON_SET(${args.join(', ')})`;

    const params: Record<string, string> = { userid: String(userid) };
    for (const [k, v] of entries) {
      params[k] = String(v);
    }

    await this.cataProfileRepository
      .createQueryBuilder()
      .update(CataProfile)
      .set({ ext: () => expr })
      .where('userid = :userid', { userid })
      .setParameters(params)
      .execute();
  }

  /**
   * 发送视频设置更改邮件
   * 对应Java中的videoSettingSecureManager.sendEmailMsg方法
   */
  async sendEmailMsg(
    isEdu: string,
    closeview: string,
    userid: string,
    user: {
      name?: string;
      email?: string;
      qq?: string;
      telephone?: string;
    } | null,
    userconfig: UserConfigEntity | null,
    ext: Record<string, string | number>,
  ) {
    try {
      let lpmsg = ''; // 录屏优化邮件提示信息

      // 录屏优化邮件提示内容
      if (ext.isEdu === isEdu) {
        if (ext.isEdu === '1') {
          lpmsg = '从已录屏优化--改为--已录屏优化';
        } else if (ext.isEdu === '0') {
          lpmsg = '从非录屏优化--改为--非录屏优化';
        }
      } else {
        if (ext.isEdu === '1') {
          lpmsg = '从已录屏优化--改为--非录屏优化';
        } else if (ext.isEdu === '0') {
          lpmsg = '从非录屏优化--改为--已录屏优化';
        }
      }

      let viewcloseMsg = '';
      if (closeview === '1') {
        viewcloseMsg = '关闭';
      } else {
        viewcloseMsg = '打开';
      }

      let packagename = '测试版';
      const entitlements =
        await this.packageEntitlementService.getEntitlementsForUser(userid);
      if (!entitlements.isFreeTier) {
        packagename = '正式版';
      }

      if (packagename.indexOf('测试') === -1) {
        const emailContent = [
          `系统：用户设置加密选项：${userid}`,
          `课件录屏优化为：${lpmsg}`,
          `二维码预览页:${viewcloseMsg}`,
          `套餐:${packagename}`,
          `用户名:${user?.name || ''}`,
          `Email:${user?.email || ''}`,
          `QQ:${user?.qq || ''}`,
          `电话:${user?.telephone || ''}`,
        ].join('\n');

        await sendMsgToEmail({
          email: user?.email || '',
          subject: '视频设置更改提醒!',
          html: emailContent,
          type: 'text' as const,
        });
        outputLogger.info('发送视频设置邮件', { emailContent });
      }
    } catch (error) {
      outputLogger.error('发送视频设置邮件失败', error);
    }
  }

  /**
   * 获取用户功能项
   * 对应Java的UserFunctionService.getFunctionItem方法
   */
  private async getFunctionItem(
    userId: string,
    functionId: number,
  ): Promise<Ccuserjoinitem | null> {
    // 对应Java的getFunctionItem逻辑
    const quota =
      await this.userResourceAvailableService.getSpaceItemStateByUserId(userId);
    if (quota.isNoAmountAndServiceExpired()) {
      return null;
    }

    const now = new Date();
    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );

    return await this.ccuserjoinitemRepository.findOne({
      where: {
        userid: userId,
        ccUserItemId: functionId,
        endtime: MoreThan(todayStart),
      },
    });
  }

  async uploadNewVideo(options: {
    user: UserForToken;
    video: UploadVideoItemDto;
    userId: string;
    clientIp: string;
    /** D13：端来源对应的 uploadType；不传按 PC 网页（201）算 */
    uploadType?: UploadType;
  }) {
    const { user, video, userId, clientIp } = options;
    const uploadType = options.uploadType ?? UploadType.UPLOAD_WEB_ALIYUN_CHUNK;
    const { cataId, filename, title, size, tag, luping } = video;
    const sanitizedFilename = sanitizeFilename(filename);
    if (sanitizedFilename !== filename) {
      outputLogger.info({
        type: 'filenameSanitized',
        original: filename,
        sanitized: sanitizedFilename,
      });
    }

    // 检查用户存储空间
    if (!(await this.isHaveStorage(userId, size))) {
      outputLogger.error('insufficient storage', { userId, size });
      return false;
    }

    // 检查用户存储空间
    // const spaceCheckResult = await this.checkUserSpace(
    //   userId,
    //   size,
    //   user.unionId,
    // );
    // if (!spaceCheckResult.available) {
    //   return portResult.fail(spaceCheckResult.message);
    // }

    let videoPoolId = this.generateVideoPoolId(userId);
    let isExist = await this.uploadVideoQueueRepository.exists({
      select: {
        videoPoolId: true,
      },
      where: {
        videoPoolId,
      },
    });

    // 判断id是否存在
    while (isExist) {
      videoPoolId = this.generateVideoPoolId(userId);
      isExist = await this.uploadVideoQueueRepository.exists({
        select: {
          videoPoolId: true,
        },
        where: {
          videoPoolId,
        },
      });
    }

    const now = new Date();
    const fileid = String(Date.now());
    // 处理标题和文件名长度
    const finalTitle = this.abbreviateString(
      sanitizeDbText(title || sanitizedFilename),
      128,
    );
    const finalFilename = this.abbreviateString(sanitizedFilename, 128);

    // 上传者
    let source = '主账号';
    if (user.childuserid) {
      source = user.childuserid;
    }

    const antiRecord = pickAntiRecordFields(
      video.ext as Record<string, unknown> | undefined,
    );
    const extra = buildUploadQueueExtra(
      video.ext as Record<string, unknown> | undefined,
    );
    if (extra === null) {
      outputLogger.error('upload queue extra exceeds 1024', {
        userId,
        antiRecordKeys: Object.keys(antiRecord),
      });
      return false;
    }

    if (isAntiRecordEnabled(antiRecord)) {
      await this.ensurePlayProfileValidUrl(userId);
    }

    const task: UploadVideoQueue = {
      videoPoolId,
      userid: userId,
      title: finalTitle,
      tag: tag || '',
      cataid: cataId || '1',
      describ: '',
      luping: luping ? '1' : '0',
      fileid,
      originalFilename: finalFilename,
      filesize: String(size),
      filePath: '', // 初始为空, 上传成功后更新
      clientIp: clientIp.replace('::ffff:', ''),
      source,
      status: UploadVideoQueueStatus.PRE_UPLOADING, // 初始状态, 上传成功后更新并异步启动编码
      createdTime: now,
      lastModified: now,
      uploadType,
      storage_type: 'ab',
      bucketName: 'polyvupload',
      extra,
    };
    return task;
  }

  /**
   * 检查用户空间是否足够
   */
  // private async checkUserSpace(
  //   userId: string,
  //   fileSize: number,
  // ): Promise<{
  //   available: boolean;
  //   message?: string;
  // }> {
  //   try {
  //     const user = await this.userRepository.findOne({ where: { userId } });
  //     if (!user) {
  //       return { available: false, message: '用户不存在' };
  //     }

  //     const spaceItemState =
  //       this.userResourceAvailableService.getSpaceItemState(user, user.unionId);

  //     // 检查空间是否已满
  //     if (spaceItemState.isNoAmountAndOutOfAvailable()) {
  //       return { available: false, message: 'WARNOUTOFSPACE' };
  //     }

  //     // 检查服务是否过期
  //     if (spaceItemState.isNoAmountAndServiceExpired()) {
  //       const expireDate = spaceItemState.getPackageExpireDate();
  //       const dateStr = this.formatDate(expireDate, 'yyyy-MM-dd');
  //       return {
  //         available: false,
  //         message: `WARNOUTOFSERVICE/${dateStr}/WARNOUTOFSERVICEEND`,
  //       };
  //     }

  //     // 检查剩余空间是否不足
  //     if (spaceItemState.isNoAmountAndNotMuch(spaceItemState.getTotal())) {
  //       return { available: false, message: 'WARNLESSSPACE' };
  //     }

  //     // 检查是否有足够空间上传文件
  //     const availableSpace = spaceItemState.getDisplayTotalAvailable();
  //     if (availableSpace < fileSize) {
  //       return { available: false, message: '空间不足' };
  //     }

  //     return { available: true };
  //   } catch (error: unknown) {
  //     outputLogger.error('检查用户空间失败', { userId, fileSize, error });
  //     return { available: false, message: '空间检查失败' };
  //   }
  // }

  /**
   * 截断字符串到指定长度
   */
  private abbreviateString(str: string, maxLength: number): string {
    if (!str) return str;
    return str.length > maxLength ? str.substring(0, maxLength) : str;
  }

  // TODO: 空间是否足够
  async isHaveStorage(userId: string, size: number): Promise<boolean> {
    if (!userId || size <= 0) {
      return false;
    }
    const spaceItemState =
      await this.userResourceAvailableService.getSpaceItemStateByUserId(userId);
    if (spaceItemState.isNoAmountAndOutOfAvailable()) {
      return false;
    }
    return spaceItemState.getDisplayTotalAvailable() >= size;
  }

  // 生成视频池id
  generateVideoPoolId(userId: string): string {
    const uuid =
      randomUUID() + Math.floor(Math.random() * 1000000) + Date.now();
    const md5string = createHash('md5').update(uuid).digest('hex');
    return userId.toLowerCase() + md5string.slice(userId.length);
  }

  // 上传视频成功
  async uploadVideoSuccess(userid: string, body: UploadVideoSuccessDto) {
    const { videoPoolId, videoUrl } = body;
    const target = await this.uploadVideoQueueRepository.findOne({
      where: {
        userid,
        videoPoolId,
      },
    });
    if (!target) {
      return portResult.fail('数据丢失');
    }
    if (target.status !== UploadVideoQueueStatus.PRE_UPLOADING) {
      return portResult.fail('数据状态错误');
    }
    await this.encoderService.validateTrialUpload(userid, videoPoolId, videoUrl);

    const ossFilePath = this.getPathName(videoUrl);
    const nextStatus = ['preRelease', 'production'].includes(env)
      ? UploadVideoQueueStatus.PRE_PROCESS
      : UploadVideoQueueStatus.TEST_PRE_PROCESS;

    const uploaded: UploadVideoQueue = {
      ...target,
      status: nextStatus,
      filePath: videoUrl,
      ossFilePath,
    };
    // 编码器关闭时不会走 startEncodeFromQueue，video_pool 分表不会有行，列表也就看不到。
    if (!config.encoder.enabled) {
      await this.persistUploadedVideoForList(uploaded);
    }

    await this.uploadVideoQueueRepository.update(
      { videoPoolId },
      {
        status: nextStatus,
        filePath: videoUrl,
        ossFilePath: ossFilePath,
      },
    );

    await this.redis.zrem(
      UPLOADING_VIDEO_LIST,
      JSON.stringify({ userId: userid, videoPoolId }),
    );

    // 开始编码
    this.encoderService.scheduleEncodeAfterUpload(uploaded);

    return portResult.success('');
  }

  getPathName(url: string) {
    try {
      const urlObj = new URL(url);
      return urlObj.pathname.replace(/^\//, '');
    } catch (error) {
      outputLogger.error('new URL() 失败', url, error);
      return undefined;
    }
  }

  /**
   * 编码器关闭时，把刚上传成功的源文件写入列表读取的 video_pool 分表。
   * 已有行不覆盖，避免把历史视频改成可见。
   */
  private async persistUploadedVideoForList(queue: UploadVideoQueue) {
    const repo = VideoPoolEntityFactory.getRepository(queue.userid);
    const exists = await repo.exists({
      where: { video_pool_id: queue.videoPoolId },
    });
    if (exists) {
      return;
    }
    const now = Date.now();
    const sourceUrl = queue.filePath || '';
    const ext: Partial<Ext> = {
      video_pool_id: queue.videoPoolId,
      uploadIp: queue.clientIp,
      luping: queue.luping || '0',
      storage_type: queue.storage_type || 'ab',
      source_file: queue.ossFilePath || '',
      source_filesize: Number(queue.filesize) || 0,
      default_videolink: sourceUrl,
      mp4_link1: sourceUrl,
    };
    mergeAntiRecordExtraIntoExt(ext as Record<string, unknown>, queue.extra);
    const pool = new Video_Pool();
    pool.video_pool_id = queue.videoPoolId;
    pool.userid = queue.userid;
    pool.title = queue.title;
    pool.describ = queue.describ;
    pool.tag = queue.tag;
    pool.cataid = queue.cataid;
    pool.catatree = await resolveCatatreeForCataid(queue.userid, queue.cataid);
    pool.status = VideoPoolStatus.WAITING_REVIEW;
    pool.ptime = String(now);
    pool.lmodify = String(now);
    pool.size = queue.filesize || '0';
    pool.storage_type = queue.storage_type || 'ab';
    pool.field1 = queue.source && queue.source !== '主账号' ? queue.source : '';
    pool.ext = JSON.stringify(ext);
    await repo.save(pool);
  }

  // 上传视频失败
  async uploadVideoFail(userid: string, body: UploadVideoFailDto) {
    const { videoPoolId, failReason } = body;
    const updated = await this.uploadVideoQueueRepository.update(
      {
        userid,
        videoPoolId,
        status: UploadVideoQueueStatus.PRE_UPLOADING,
      },
      { status: UploadVideoQueueStatus.ERROR },
    );
    if (updated?.affected) await this.trialService?.releaseUpload(userid, videoPoolId);
    await this.redis.zrem(
      UPLOADING_VIDEO_LIST,
      JSON.stringify({ userId: userid, videoPoolId }),
    );
    outputLogger.info('上传视频失败', {
      userId: userid,
      videoPoolId,
      failReason,
    });
    return portResult.success('');
  }

  // 取消上传视频
  async cancelUpload(userid: string, body: CancelUploadDto) {
    const { videoPoolIdList } = body;
    const pending = this.trialService && await this.trialService.isTrial(userid)
      ? await this.uploadVideoQueueRepository.find({ where: { userid, videoPoolId: In(videoPoolIdList), status: UploadVideoQueueStatus.PRE_UPLOADING } }) : [];
    await this.uploadVideoQueueRepository.update(
      {
        userid,
        videoPoolId: In(videoPoolIdList),
        status: UploadVideoQueueStatus.PRE_UPLOADING,
      },
      { status: UploadVideoQueueStatus.DELETED },
    );
    for (const row of pending) await this.trialService?.releaseUpload(userid, row.videoPoolId);
    return portResult.success('');
  }

  // 上传视频心跳
  async uploadHeartBeat(userid: string, body: UploadHeartBeatDto) {
    const { videos } = body;
    await this.addHeartbeatToRedis(
      userid,
      videos.map((item) => item.videoPoolId),
    );
    return portResult.success('');
  }

  async addHeartbeatToRedis(userId: string, list: string[]) {
    if (list.length === 0) {
      return 0;
    }
    const timestamp = getTimestamp({
      minute: 30,
    });
    const result = list.map((videoPoolId) => [
      timestamp,
      JSON.stringify({ userId, videoPoolId }),
    ]);
    return this.redis.zadd(UPLOADING_VIDEO_LIST, ...result.flat());
  }

  // 编辑视频
  async editVideo(userid: string, body: EditVideoDto) {
    console.log(userid, body);
    await Promise.resolve();
    return portResult.success('');
  }

  async reviewVideo(
    userid: string,
    body: ReviewVideoDto,
    childUserid?: string,
  ) {
    const videoPoolId = this.getVPoolIdFromVid(body.videoPoolId);
    const entity = VideoPoolEntityFactory.getEntity(userid);
    if (!entity) {
      throw new NotFoundException('视频不存在');
    }
    const repository = VideoPoolEntityFactory.getRepository(userid);
    const query = repository
      .createQueryBuilder('video')
      .where('video.video_pool_id = :videoPoolId', { videoPoolId })
      .andWhere('video.userid = :userid', { userid });
    if (childUserid && (await this.isChildUserOnly(childUserid))) {
      query.andWhere('video.field1 = :childUserid', { childUserid });
    }
    const video = await query.getOne();
    if (!video) {
      throw new NotFoundException('视频不存在');
    }

    const currentStatus = Number(video.status);
    const approvedStatuses = [
      VideoPoolStatus.PUBLISHED,
      VideoPoolStatus.AUTO_PUBLISHED,
    ];
    const reviewableStatuses = [
      VideoPoolStatus.WAITING_REVIEW,
      VideoPoolStatus.REVIEW_FAIL,
      VideoPoolStatus.RE_REVIEW,
    ];
    if (
      body.action === 'approve' &&
      !approvedStatuses.includes(currentStatus) &&
      !reviewableStatuses.includes(currentStatus)
    ) {
      throw new BadRequestException('当前视频状态不可审核');
    }
    if (
      body.action === 'reject' &&
      ![
        VideoPoolStatus.WAITING_REVIEW,
        VideoPoolStatus.RE_REVIEW,
        VideoPoolStatus.REVIEW_FAIL,
      ].includes(currentStatus)
    ) {
      throw new BadRequestException('仅待审核或审核中的视频可不通过');
    }

    const reason = (body.reason || '').trim();
    if (body.action === 'reject' && !reason) {
      throw new BadRequestException('请填写审核不通过原因');
    }
    const nextStatus =
      body.action === 'approve'
        ? VideoPoolStatus.PUBLISHED
        : VideoPoolStatus.REVIEW_FAIL;
    const now = Date.now();
    let metadata: Record<string, unknown> = {};
    if (video.field2) {
      try {
        const parsed = JSON.parse(video.field2);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          metadata = parsed as Record<string, unknown>;
        }
      } catch {
        metadata.previousField2 = video.field2;
      }
    }
    const review = {
      action: body.action,
      reason: reason || null,
      reviewedAt: now,
    };
    metadata.review = review;
    const update = {
      status: nextStatus,
      field2: JSON.stringify(metadata).slice(0, 200),
      lmodify: String(now),
    };

    await this.polyvDataSource.transaction(async (manager) => {
      await manager.getRepository(entity).update(
        { video_pool_id: videoPoolId, userid },
        update,
      );
      await manager.getRepository(VideoPoolAll).update(
        { video_pool_id: videoPoolId, userid },
        update,
      );
    });
    await this.cacheManagerService.cleanVideoCache(videoPoolId);
    return portResult.success('', {
      status: nextStatus,
      review,
      videoPoolId,
    });
  }

  async getReviewHistory(
    userid: string,
    videoId: string,
    childUserid?: string,
  ) {
    const videoPoolId = this.getVPoolIdFromVid(videoId);
    const entity = VideoPoolEntityFactory.getEntity(userid);
    if (!entity) {
      throw new NotFoundException('视频不存在');
    }
    const query = VideoPoolEntityFactory.getRepository(userid)
      .createQueryBuilder('video')
      .where('video.video_pool_id = :videoPoolId', { videoPoolId })
      .andWhere('video.userid = :userid', { userid });
    if (childUserid && (await this.isChildUserOnly(childUserid))) {
      query.andWhere('video.field1 = :childUserid', { childUserid });
    }
    const video = await query.getOne();
    if (!video) {
      throw new NotFoundException('视频不存在');
    }

    let history: Array<Record<string, unknown>> = [];
    try {
      history = (await this.polyvDataSource.query(
        `SELECT action, status_before AS statusBefore,
                status_after AS statusAfter, reason,
                reviewer_name AS reviewerName, created_at AS createdAt
           FROM video_review_log
          WHERE video_pool_id = ? AND userid = ?
          ORDER BY created_at DESC, id DESC
          LIMIT 50`,
        [videoPoolId, userid],
      )) as Array<Record<string, unknown>>;
    } catch {
      // Older deployments may not yet have the audit table; keep the list
      // usable and fall back to the latest review stored in field2.
    }

    if (history.length === 0 && video.field2) {
      try {
        const parsed = JSON.parse(video.field2) as {
          review?: {
            action?: string;
            reason?: string | null;
            reviewedAt?: number;
          };
        };
        if (parsed.review) {
          history = [
            {
              action: parsed.review.action,
              statusBefore: null,
              statusAfter: video.status,
              reason: parsed.review.reason || null,
              reviewerName: null,
              createdAt: parsed.review.reviewedAt
                ? new Date(parsed.review.reviewedAt).toISOString()
                : null,
            },
          ];
        }
      } catch {
        // Ignore legacy malformed metadata.
      }
    }

    return portResult.success('', {
      videoPoolId,
      status: Number(video.status),
      history,
    });
  }

  /**
   * 通用的流遍历方法，支持批处理
   * @param stream TypeORM 查询构建器返回的流
   * @param batchProcessor 批处理回调函数，接收一批数据并返回 Promise
   * @param batchSize 批处理大小，默认 1000
   * @returns Promise<void>
   */
  private async processStreamInBatches<T>(
    stream: Readable,
    batchProcessor: (batch: T[]) => Promise<void>,
    batchSize: number = 1000,
  ): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      let handlerList: T[] = [];
      let processing = false;
      let ended = false;

      const processBatch = async () => {
        if (handlerList.length === 0 || processing) {
          return;
        }

        processing = true;
        const batch = [...handlerList];
        handlerList = [];

        try {
          await batchProcessor(batch);
          processing = false;

          // 如果流已结束且没有更多数据，则完成
          if (ended && handlerList.length === 0) {
            resolve();
          } else if (!ended) {
            stream.resume(); // 恢复流
          }
        } catch (error) {
          stream.destroy();
          const errorObj =
            error instanceof Error ? error : new Error(String(error));
          reject(errorObj);
        }
      };

      stream.on('data', (chunk: unknown) => {
        const item = chunk as T;
        handlerList.push(item);

        if (handlerList.length >= batchSize) {
          stream.pause(); // 暂停流以等待异步操作完成
          processBatch();
        }
      });

      stream.on('end', () => {
        ended = true;
        // 等待当前处理完成
        const waitForProcessing = async () => {
          while (processing) {
            await new Promise((r) => setTimeout(r, 10));
          }
        };
        // 处理最后一批
        (async () => {
          await waitForProcessing();
          await processBatch();
          resolve();
        })().catch((error) => {
          const errorObj =
            error instanceof Error ? error : new Error(String(error));
          reject(errorObj);
        });
      });

      stream.on('error', (error: Error) => {
        reject(error);
      });
    });
  }

  // 删除视频
  async deleteVideo(userid: string, body: DeleteVideoDto) {
    console.log('删除视频=>', body);
    const { isDeleteAll, videoPoolIdList, cataid } = body;
    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);

    const BATCH_SIZE = 1000;

    // 构建查询
    const queryBuilder = videoPoolRepository
      .createQueryBuilder('video')
      .select(['video.video_pool_id as video_pool_id', 'video.ext as ext'])
      .where('video.userid = :userid', { userid });

    if (cataid !== undefined) {
      queryBuilder.andWhere('video.cataid = :cataid', { cataid });
    }

    if (isDeleteAll) {
      if (videoPoolIdList.length > 0) {
        queryBuilder.andWhere(
          'video.video_pool_id NOT IN (:...videoPoolIdList)',
          { videoPoolIdList },
        );
      }
    } else {
      if (videoPoolIdList.length === 0) {
        return portResult.success('');
      }
      queryBuilder.andWhere('video.video_pool_id IN (:...videoPoolIdList)', {
        videoPoolIdList,
      });
    }

    const stream = await queryBuilder.stream();

    // 使用通用的流遍历方法进行批处理
    await this.processStreamInBatches<DeleteVideoItem>(
      stream,
      async (batch) => {
        await this.deleteVideoDb({
          userId: userid,
          videoPoolRepository,
          handlerList: batch,
        });
      },
      BATCH_SIZE,
    );

    return portResult.success('');
  }

  // 删除视频数据库
  async deleteVideoDb(options: {
    userId: string;
    videoPoolRepository: Repository<Video_Pool>;
    handlerList: DeleteVideoItem[];
  }) {
    const { userId, videoPoolRepository, handlerList } = options;
    const ids = handlerList.map((v) => v.video_pool_id);
    await this.polyvDataSource.transaction(async (manager) => {
      await manager.getRepository(videoPoolRepository.target).update(
        { video_pool_id: In(ids) },
        {
          ext: () =>
            `CASE WHEN json_valid(ext) = 1 THEN json_set(ext, '$.prev_status', status) ELSE ext END`,
          status: -1,
          lmodify: String(Date.now()),
        },
      );

      await manager.getRepository(VideoPoolAll).update(
        { video_pool_id: In(ids) },
        {
          ext: () =>
            `CASE WHEN json_valid(ext) = 1 THEN json_set(ext, '$.prev_status', status) ELSE ext END`,
          status: -1,
          lmodify: String(Date.now()),
        },
      );
    });

    await this.materialService.deleteMaterialByVideoPoolId(userId, ids);
  }

  /**
   * 彻底删除视频（回收站 status = -1 的记录物理删除）
   */
  async deleteVideos(userid: string, body: DeleteVideosDto) {
    const account = await this.userRepository.findOne({
      where: { userId: userid },
    });
    if (!account) {
      return portResult.fail('用户不存在');
    }

    const { isDeleteAll, videoPoolIdList, keyword } = body;
    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);
    const BATCH_SIZE = 1000;

    const lockKey = `${DEL_VIDEO_LOCK_PREFIX}${userid}`;
    const lockValue = await this.acquireRedisLock(lockKey, 20_000);
    if (!lockValue) {
      return portResult.fail('操作繁忙，请稍后重试');
    }

    let reducedSpace = 0;
    let affectCount = 0;
    const deletedIds: string[] = [];

    try {
      const queryBuilder = videoPoolRepository
        .createQueryBuilder('video')
        .select([
          'video.video_pool_id as video_pool_id',
          'video.ext as ext',
          'video.catatree as catatree',
          'video.size as size',
          'video.cataid as cataid',
          'video.storage_type as storage_type',
          'video.userid as userid',
        ])
        .where('video.userid = :userid', { userid })
        .andWhere('video.status = :deletedStatus', {
          deletedStatus: VideoPoolStatus.USER_DELETED,
        });

      if (keyword?.trim()) {
        const kw = `%${keyword.trim()}%`;
        queryBuilder.andWhere('video.title LIKE :kw', { kw });
      }

      if (isDeleteAll) {
        if (videoPoolIdList.length > 0) {
          queryBuilder.andWhere(
            'video.video_pool_id NOT IN (:...videoPoolIdList)',
            { videoPoolIdList },
          );
        }
      } else {
        if (videoPoolIdList.length === 0) {
          return portResult.success('');
        }
        queryBuilder.andWhere('video.video_pool_id IN (:...videoPoolIdList)', {
          videoPoolIdList,
        });
      }

      const stream = await queryBuilder.stream();

      await this.processStreamInBatches<PermanentDeleteVideoRow>(
        stream,
        async (batch) => {
          await decreaseCataStatsSizeByVideos(userid, batch);

          for (const video of batch) {
            const ext = parseJson(video.ext) as VideoPoolExtDto | null;
            reducedSpace += Number(ext?.source_filesize) || 0;
          }

          const count = await this.trashVideoQueueService.truncateVideoBatch(
            userid,
            batch,
          );
          affectCount += count;
          deletedIds.push(...batch.map((video) => video.video_pool_id));
        },
        BATCH_SIZE,
      );
    } finally {
      await this.releaseRedisLock(lockKey, lockValue);
    }

    if (affectCount > 0) {
      if (reducedSpace === 0) {
        outputLogger.warn(
          `deleteVideos reducedSpace is 0, userid=${userid}, affectCount=${affectCount}`,
        );
      }

      if (reducedSpace !== 0) {
        await this.spaceStatManager.lockUpdateSpaceStat(
          userid,
          {
            userid,
            diskspace: -reducedSpace,
            indate: new Date(),
          },
          affectCount,
        );
      }

      setImmediate(() => {
        void this.cacheManagerService.clearResourceItemStateCache(
          userid,
          ResourceCodeConst.SPACE,
        );
      });
      this.trashVideoQueueService.handleVideoQueueAsync(userid, deletedIds);

      outputLogger.info(
        `deleteVideos done, userid=${userid}, affectCount=${affectCount}, reducedSpace=${reducedSpace}`,
      );
    }

    return portResult.success('');
  }

  private async acquireRedisLock(
    key: string,
    ttlMs: number,
  ): Promise<string | null> {
    const lockValue = `${Date.now()}-${Math.random()}`;
    const result = await this.redis.set(key, lockValue, 'PX', ttlMs, 'NX');
    return result === 'OK' ? lockValue : null;
  }

  private async releaseRedisLock(
    key: string,
    lockValue: string,
  ): Promise<void> {
    const script = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;
    await this.redis.eval(script, 1, key, lockValue);
  }

  // 恢复视频
  async recoverVideo(userid: string, body: RecoverVideoDto) {
    const { isRecoverAll, videoPoolIdList } = body;
    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);

    const BATCH_SIZE = 1000;

    // 构建查询
    const queryBuilder = videoPoolRepository
      .createQueryBuilder('video')
      .select(['video.video_pool_id as video_pool_id', 'video.ext as ext'])
      .where('video.userid = :userid', { userid });

    if (isRecoverAll) {
      if (videoPoolIdList.length > 0) {
        queryBuilder.andWhere(
          'video.video_pool_id NOT IN (:...videoPoolIdList)',
          { videoPoolIdList },
        );
      }
    } else {
      if (videoPoolIdList.length === 0) {
        return portResult.success('');
      }
      queryBuilder.andWhere('video.video_pool_id IN (:...videoPoolIdList)', {
        videoPoolIdList,
      });
    }

    const stream = await queryBuilder.stream();

    // 使用通用的流遍历方法进行批处理
    await this.processStreamInBatches<DeleteVideoItem>(
      stream,
      async (batch) => {
        await this.recoverVideoDb({
          userId: userid,
          videoPoolRepository,
          handlerList: batch,
        });
      },
      BATCH_SIZE,
    );

    return portResult.success('');
  }

  // 恢复视频数据库
  async recoverVideoDb(options: {
    userId: string;
    videoPoolRepository: Repository<Video_Pool>;
    handlerList: {
      video_pool_id: string;
      ext: string;
    }[];
  }) {
    const { userId, videoPoolRepository, handlerList } = options;
    const ids = handlerList.map((v) => v.video_pool_id);
    await this.polyvDataSource.transaction(async (manager) => {
      await manager.getRepository(videoPoolRepository.target).update(
        { video_pool_id: In(ids) },
        {
          status: () =>
            `CASE WHEN (json_valid(ext) = 1 AND JSON_EXTRACT(ext, '$.prev_status') IS NOT NULL) ` +
            `THEN JSON_UNQUOTE(JSON_EXTRACT(ext, '$.prev_status')) ELSE ${VideoPoolStatus.SOURCE_FILE_INVALID} END`,
          ext: () =>
            `CASE WHEN json_valid(ext) = 1 THEN JSON_REMOVE(ext, '$.prev_status') ELSE ext END`,
          lmodify: String(Date.now()),
        },
      );

      await manager.getRepository(VideoPoolAll).update(
        { video_pool_id: In(ids) },
        {
          status: () =>
            `CASE WHEN (json_valid(ext) = 1 AND JSON_EXTRACT(ext, '$.prev_status') IS NOT NULL) ` +
            `THEN JSON_UNQUOTE(JSON_EXTRACT(ext, '$.prev_status')) ELSE ${VideoPoolStatus.SOURCE_FILE_INVALID} END`,
          ext: () =>
            `CASE WHEN json_valid(ext) = 1 THEN JSON_REMOVE(ext, '$.prev_status') ELSE ext END`,
          lmodify: String(Date.now()),
        },
      );
    });

    await this.materialService.recoverMaterialByVideoPoolId(userId, ids);
  }

  /** 点播对齐：子账号配置了「仅自己上传」时只看 field1=childuserid 的视频 */
  async isChildUserOnly(childUserid?: string | null): Promise<boolean> {
    if (!childUserid) {
      return false;
    }
    const child = await this.ccUserChildrenRepository.findOne({
      where: { childuserid: childUserid },
    });
    return isChildRestrictedToOwnVideos(child?.viewAllVideosEnabled);
  }

  async _getVideoList(
    userId: string,
    query: GetVideoListDto,
    childUserid?: string,
  ) {
    const {
      page,
      size,
      keyword,
      searchType,
      cataid,
      containSubCata,
      status,
      order,
      excludedDeleted,
    } = query;

    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userId);
    const qb = videoPoolRepository
      .createQueryBuilder('video')
      .where('video.userid = :userId', { userId });

    if (childUserid && (await this.isChildUserOnly(childUserid))) {
      qb.andWhere('video.field1 = :childUserid', { childUserid });
    }

    const normalizedKeyword = normalizeVideoSearchKeyword(keyword);
    const searchKind = searchType || 'title';
    const skipCataFilter =
      searchKind !== 'tag' &&
      Boolean(normalizedKeyword) &&
      isLikelyVideoIdKeyword(normalizedKeyword);

    // 关键词：默认按标题；同时匹配 video_pool_id，支持用 vid / 截断 vid 搜索
    if (normalizedKeyword) {
      if (searchKind === 'tag') {
        qb.andWhere('video.tag LIKE :keyword', {
          keyword: `%${normalizedKeyword}%`,
        });
      } else {
        qb.andWhere(
          '(video.title LIKE :keyword OR video.video_pool_id LIKE :keyword)',
          { keyword: `%${normalizedKeyword}%` },
        );
      }
    }

    // 分类（vid 搜索跨目录）
    if (cataid && !skipCataFilter) {
      if (containSubCata) {
        qb.andWhere('video.catatree LIKE :catatree', {
          catatree: `${cataid}%`,
        });
      } else {
        qb.andWhere('video.cataid = :cataid', { cataid });
      }
    }

    // 状态
    if (status) {
      qb.andWhere('video.status = :status', { status });
    } else if (excludedDeleted !== false) {
      qb.andWhere(`video.status != ${VideoPoolStatus.USER_DELETED}`);
    }

    // 排序
    qb.orderBy(`video.${order || 'ptime'}`, 'DESC');

    // 分页
    qb.skip((page - 1) * size).take(size);

    const [list, total] = await qb.getManyAndCount();
    const items = list.map((item) => {
      const { video_pool_id, ext, ...rest } = item;
      return {
        ...rest,
        video_pool_id,
        ext: ext ? this.extToJson(ext, video_pool_id) : null,
      };
    });
    return {
      total,
      list: await this.withViewUrls(userId, items),
    };
  }

  /**
   * 给视频列表补 viewUrl（D8：观看链接由服务端下发，小程序不自己拼域名）。
   * 任何异常都不得影响列表接口本身，降级为不带 viewUrl。
   */
  private async withViewUrls<T extends { video_pool_id: string }>(
    ccUserId: string,
    items: T[],
  ): Promise<T[]> {
    if (!this.viewUrlService || items.length === 0) {
      return items;
    }
    try {
      return await this.viewUrlService.attachViewUrls(ccUserId, items);
    } catch (error) {
      outputLogger.error('attach viewUrl to video list fail', error);
      return items;
    }
  }

  extToJson(text: string | null | undefined, videoPoolId: string) {
    if (!text) {
      return null;
    }
    const json = parseJson(text) as Ext | null;
    if (!json) {
      outputLogger.error('ext to json 失败', videoPoolId);
    }
    // 私有化：历史编码写入的回环地址（127.0.0.1:30090 等）改写为对外域名
    return normalizeExtUrls(json);
  }

  async getVideoList(
    userid: string,
    query: GetVideoListDto,
    childUserid?: string,
  ) {
    const result = await this._getVideoList(userid, query, childUserid);
    return portResult.success('', result);
  }

  async getDeletedVideoList(
    userid: string,
    query: GetVideoListDto,
    childUserid?: string,
  ) {
    // 只查 status = -1
    query.status = VideoPoolStatus.USER_DELETED;
    query.excludedDeleted = false;
    const result = await this._getVideoList(userid, query, childUserid);
    return portResult.success('', result);
  }

  async countVideoPool(userid: string) {
    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);
    return await videoPoolRepository.count({
      where: { userid },
    });
  }

  /**
   * Get video information
   * @param vid Video ID
   * @returns Video view information
   */
  async getVideoInfo(vid: string, userid: string) {
    const videoPool = await this.getVideoPoolByPoolId(vid);
    if (!videoPool) {
      return portResult.notFound('视频不存在');
    }
    const videoPoolId = this.getVPoolIdFromVid(vid);
    const videoSetting = await this.videoSettingRepository.findOne({
      where: { video_pool_id: videoPoolId },
      select: ['pdf_material_id'],
    });

    let ext = plainToInstance(VideoPoolExtDto, parseJson(videoPool.ext));
    if (!ext) {
      ext = new VideoPoolExtDto();
    }
    // 私有化：历史回环地址改写为对外域名
    normalizeExtUrls(ext);

    ext.baselikes = ext.baselikes ?? 0;
    ext.baseviewers = ext.baseviewers ?? 0;

    const times = await this.getUserDailyStats(vid, userid);

    const { ext: extStr, ...rest } = videoPool;
    return portResult.success('', {
      ...rest,
      pdf_material_id: videoSetting?.pdf_material_id,
      ext: {
        ...ext,
        times,
      },
    });
  }

  async getWatchPagePdf(
    userid: string,
    videoPoolId: string,
  ): Promise<WatchPagePdf> {
    if (!userid || !videoPoolId) {
      return { ...EMPTY_WATCH_PAGE_PDF };
    }
    const videoSetting = await this.videoSettingRepository.findOne({
      where: { video_pool_id: videoPoolId },
      select: ['pdf_material_id'],
    });
    const pdfMaterialId = videoSetting?.pdf_material_id || '';
    if (!pdfMaterialId) {
      return resolveWatchPagePdf({ pdfMaterialId });
    }
    const pdfMaterialMap = await this.materialService.getPdfMaterialMapByIds(
      userid,
      [pdfMaterialId],
    );
    return resolveWatchPagePdf({
      pdfMaterialId,
      material: pdfMaterialMap.get(pdfMaterialId),
    });
  }

  async getWatchPageWatermark(
    userid?: string | null,
  ): Promise<WatchPageWatermark | null> {
    if (!userid) {
      return null;
    }
    const playProfile = await this.playProfileRepository.findOne({
      where: { userid },
      select: ['ext'],
    });
    const ext = parseJson(playProfile?.ext) as Record<string, unknown> | null;
    return resolveWatchPageWatermark(ext, config.materialCdnDomain);
  }

  async getVideoExt(vid: string): Promise<VideoPoolExtDto | null> {
    const videoPool = await this.getVideoPoolByPoolId(vid);
    if (!videoPool) {
      return null;
    }

    return plainToInstance(VideoPoolExtDto, parseJson(videoPool.ext));
  }

  /**
   * 批量获取视频 ext（用于素材列表等场景，按 video_pool_id 取 first_image 等）
   */
  async getVideoExtBatch(
    userid: string,
    videoPoolIds: string[],
  ): Promise<Map<string, VideoPoolExtDto | null>> {
    const map = new Map<string, VideoPoolExtDto | null>();
    if (!videoPoolIds?.length) {
      return map;
    }
    const repo = VideoPoolEntityFactory.getRepository(userid);
    const rows = await repo.find({
      where: { video_pool_id: In(videoPoolIds) },
      select: { video_pool_id: true, ext: true },
    });
    for (const row of rows) {
      const ext = plainToInstance(VideoPoolExtDto, parseJson(row.ext));
      map.set(row.video_pool_id, ext);
    }
    return map;
  }

  /**
   * Extract video pool ID from video ID
   * @param vid Video ID
   * @returns Video pool ID
   */
  getVPoolIdFromVid(vid: string): string {
    const parts = vid.split('_');
    if (parts.length > 0) {
      return parts[0];
    }
    return vid;
  }

  /**
   * Get video pool by ID and host ID
   * @param hostId Host ID
   * @param videoPoolId Video pool ID
   * @returns Video pool object or null if not found
   */
  async getVideoPoolByPoolId(videoPoolId: string) {
    videoPoolId = this.getVPoolIdFromVid(videoPoolId);
    const videoPoolRepository =
      VideoPoolEntityFactory.getRepository(videoPoolId);
    return await videoPoolRepository.findOne({
      where: { video_pool_id: videoPoolId },
    });
  }

  /**
   * Get user daily stats for a video
   * @param vid Video ID
   * @param hostId Host ID
   * @returns Number of views
   */
  async getUserDailyStats(vid: string, userid: string): Promise<number> {
    const videoMonthlyRepository =
      VideoMonthlyEntityFactory.getRepository(userid);
    const result = await videoMonthlyRepository
      .createQueryBuilder('vm')
      .select('SUM(vm.pcVideoView + vm.mobileVideoView)', 'totalViews')
      .where('vm.videoId = :vid', { vid })
      .getRawOne<{ totalViews: string }>();

    return result?.totalViews ? parseInt(result.totalViews) : 0;
  }

  async getVideoLikeCount(vid: string): Promise<number> {
    const videoPoolId = this.getVPoolIdFromVid(vid);
    const setting = await this.videoSettingRepository.findOne({
      where: { video_pool_id: videoPoolId },
      select: ['total_like_count'],
    });
    return setting?.total_like_count ?? 0;
  }

  async updateWechatPageInfo(userid: string, dto: UpdateWechatPageInfoDto) {
    const vPoolId = this.getVPoolIdFromVid(dto.vid);
    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);
    const videoPool = await videoPoolRepository.findOne({
      select: {
        video_pool_id: true,
        ext: true,
      },
      where: { video_pool_id: vPoolId },
    });

    if (!videoPool) {
      throw new NotFoundException(`Video with vid ${dto.vid} not found`);
    }

    let ext = plainToInstance(VideoPoolExtDto, parseJson(videoPool.ext));
    if (!ext) {
      ext = new VideoPoolExtDto();
    }

    if (dto.title) {
      ext.title = sanitizeDbText(dto.title);
    } else if (ext.title) {
      ext.title = sanitizeDbText(String(ext.title));
    }
    ext.baselikes = dto.baseLikes;
    ext.showLikesEnabled = dto.showLikesEnabled;
    ext.baseviewers = dto.baseViewers;
    ext.showViewersEnabled = dto.showViewersEnabled;
    if (dto.intro !== undefined) {
      ext.intro = sanitizeDbText(dto.intro);
    } else if (ext.intro) {
      ext.intro = sanitizeDbText(String(ext.intro));
    }
    if (dto.wechatTitle) {
      ext.wechatTitle = sanitizeDbText(dto.wechatTitle);
    } else if (ext.wechatTitle) {
      ext.wechatTitle = sanitizeDbText(String(ext.wechatTitle));
    }
    if (dto.wechatIntro) {
      ext.wechatIntro = sanitizeDbText(dto.wechatIntro);
    } else if (ext.wechatIntro) {
      ext.wechatIntro = sanitizeDbText(String(ext.wechatIntro));
    }

    await this.deleteOldWechatImage({
      oldImgUrl: ext.coverimage,
      newImageUrl: dto.videoCoverImg,
    });
    ext.coverimage = dto.videoCoverImg;

    await this.deleteOldWechatImage({
      oldImgUrl: ext.logoimage,
      newImageUrl: dto.logoImage,
    });
    ext.logoimage = dto.logoImage;

    await this.videoSettingRepository.upsert(
      {
        video_pool_id: vPoolId,
        userId: userid,
        pdf_material_id: dto.pdfMaterialId || null,
      },
      ['video_pool_id'],
    );

    // D18 第 6 条（评审 I2）：本接口会改/清「视频自带 PDF」，而播放页 `前缀:rid_<vid>` 缓存装的正是
    // 该视频在所属专栏下的资料列表，必须立即失效，否则最长 300s 仍是旧那条。
    // 每次保存都清：上面这行 upsert 是**无条件写**（`dto.pdfMaterialId || null`），
    // 即字段缺省时也会把 DB 里的视频自带 PDF 清成 null → 失效必须与写入对齐，否则「省略字段」那一路会漏清。
    // 该接口是后台低频操作，多清一次可接受；解析不到所属专栏时函数内部自行跳过。
    const dataSource = this.videoSettingRepository.manager?.connection;
    const columns = await resolveColumnsUsingVideoPoolId(vPoolId, dataSource);
    await clearWatchLearningMaterialCacheForColumns(columns, dataSource);

    if (dto.videoCoverImg) {
      ext.first_image = dto.videoCoverImg;
      ext.first_image_b = this.getImageBUrl(dto.videoCoverImg);
      ext.changeImg = 'true';
    }

    try {
      const result = await videoPoolRepository.update(
        {
          video_pool_id: vPoolId,
        },
        {
          ext: JSON.stringify(ext),
          ...(dto.intro !== undefined
            ? { describ: toVideoPoolDescrib(dto.intro) }
            : {}),
          lmodify: String(Date.now()),
        },
      );

      if (result.affected !== 0) {
        await Promise.all([
          this.cacheManagerService.cleanVideoCache(vPoolId),
          this.cacheManagerService.cleanFirstImageCache(vPoolId),
        ]);
      } else {
        throw new NotFoundException('保存信息出错了');
      }
    } catch (error: unknown) {
      outputLogger.error({ error, type: 'updateWechatPageInfo' });
      throw error;
    }
  }

  /**
   * Translates the logic from `deleteOldWechatImage` in Java.
   */
  private async deleteOldWechatImage(options: {
    oldImgUrl?: string;
    newImageUrl?: string;
  }): Promise<void> {
    const { oldImgUrl, newImageUrl } = options;
    if (oldImgUrl && oldImgUrl !== newImageUrl) {
      const nameWithoutExt = oldImgUrl.substring(0, oldImgUrl.lastIndexOf('.'));
      if (nameWithoutExt.endsWith('_s')) {
        // This assumes a service method to delete the image from storage.
        await this.deleteWechatImage(oldImgUrl);
      }
    }
  }

  /**
   * Deletes a file from OSS, with special handling for "_s" and "_b" suffixed images.
   * This is the NestJS equivalent of the `delfile2` Java method.
   * @param url The full URL or the direct object key of the file to delete.
   * @returns A promise resolving to true if the deletion was successful.
   */
  async deleteOssFile(url: string): Promise<boolean> {
    let objectKey: string;

    // Extract the object key from a full URL
    try {
      if (url.startsWith('http://') || url.startsWith('https://')) {
        const parsedUrl = new URL(url);
        // Remove leading '/' from pathname to get the object key
        objectKey = parsedUrl.pathname.startsWith('/')
          ? parsedUrl.pathname.substring(1)
          : parsedUrl.pathname;
      } else if (url.startsWith('//')) {
        const parsedUrl = new URL(`http:${url}`);
        objectKey = parsedUrl.pathname.startsWith('/')
          ? parsedUrl.pathname.substring(1)
          : parsedUrl.pathname;
      } else {
        objectKey = url;
      }
    } catch (e) {
      outputLogger.error(
        `Invalid URL format for OSS deletion: ${url}`,
        (e as Error)?.stack,
      );
      // If URL is invalid, we cannot proceed with deletion.
      return false;
    }

    const extension = path.extname(objectKey); // e.g., '.jpg'
    const pathWithoutExt = objectKey.substring(
      0,
      objectKey.length - extension.length,
    );

    if (pathWithoutExt.endsWith('_s') || pathWithoutExt.endsWith('_b')) {
      // It's a sized image; delete both small and big versions.
      const originPathWithoutExt = pathWithoutExt.substring(
        0,
        pathWithoutExt.length - 2,
      );
      const filesToDelete = [
        `${originPathWithoutExt}_s${extension}`,
        `${originPathWithoutExt}_b${extension}`,
      ];

      try {
        const failedDeletions = await this.aliOssService.deleteList(
          AliOssBucket.VOD_IMG,
          filesToDelete,
        );
        // The operation is successful if the list of failed deletions is empty.
        return failedDeletions.length === 0;
      } catch (error) {
        outputLogger.error(
          `Failed to delete list [${filesToDelete.join(', ')}] from OSS`,
          (error as Error)?.stack,
        );
        return false;
      }
    } else {
      // It's a single file; delete it directly.
      try {
        return await this.aliOssService.delete(AliOssBucket.VOD_IMG, objectKey);
      } catch (error) {
        outputLogger.error(
          `Failed to delete file ${objectKey} from OSS`,
          (error as Error)?.stack,
        );
        return false;
      }
    }
  }

  // Stubs for other methods to make the service complete
  async deleteWechatImage(url: string): Promise<void> {
    outputLogger.info(`[STUB] Deleting wechat image: ${url}`);
    await this.deleteOssFile(url);
  }

  /**
   * Placeholder for `getImageBUrl`.
   * The original implementation was not provided. This is a guess.
   * It might, for example, replace a suffix like '_s.jpg' with '_b.jpg'.
   */
  private getImageBUrl(imageUrl: string): string {
    let firstImageB: string = imageUrl;
    const imgName = imageUrl.substring(imageUrl.lastIndexOf('/') + 1);

    if (
      imageUrl &&
      !(
        imgName.toLowerCase() === 'audio_default_s.png' ||
        imgName.toLowerCase() === 'video_default_s.png'
      )
    ) {
      const lastDotIndex = imageUrl.lastIndexOf('.');
      // 路径包含 img.videocc.net 才直接取 _b 的大图，防止如素材库等图片没有直接取 _b 大图的逻辑而 404
      if (lastDotIndex > 0 && imageUrl.includes('img.videocc.net')) {
        firstImageB =
          imageUrl.substring(0, lastDotIndex) +
          '_b' +
          imageUrl.substring(lastDotIndex);
      } else {
        firstImageB = imageUrl; // Fallback if no extension
      }
    } else if (imgName.toLowerCase() === 'audio_default_s.png') {
      firstImageB = 'http://img.videocc.net/public/audio_default_b.png';
    } else if (imgName.toLowerCase() === 'video_default_s.png') {
      firstImageB = 'http://img.videocc.net/public/video_default_b.png';
    }

    // If the image already has '_b' or '_s' suffix, adjust accordingly
    const lastDotIndex = imageUrl.lastIndexOf('.');
    if (lastDotIndex > 0) {
      const smallBigFlag = imageUrl.substring(lastDotIndex - 2, lastDotIndex);
      if (smallBigFlag.toLowerCase() === '_b') {
        firstImageB = imageUrl;
      } else if (smallBigFlag.toLowerCase() === '_s') {
        const sIndex = imageUrl.indexOf('_s');
        if (sIndex > -1) {
          firstImageB =
            imageUrl.substring(0, sIndex) +
            '_b' +
            imageUrl.substring(lastDotIndex);
        }
      }
    }
    // In a real NestJS app, you'd likely use a logger like Nest's built-in Logger.
    // console.log(`build big image url from: ${imageUrl}, result: ${firstImageB}`);
    return firstImageB;
  }

  async videoCoverUpload(options: {
    userid: string;
    dto: VideoCoverUploadDto;
    file: Express.Multer.File;
  }) {
    const { userid, dto, file } = options;
    const { vid, imgType } = dto;
    if (!vid) {
      if (imgType === 'watermark' && dto.format !== 'png') {
        return portResult.fail('水印图片格式必须为png');
      }
      const fileBuffer = this.getFileBuffer(file);
      const objectKey =
        imgType === 'watermark'
          ? `${userid}/watermark/water_${userid}${Date.now()}_1.${dto.format}`
          : `${userid}/uploadimage/${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}${String(new Date().getDate()).padStart(2, '0')}/${uuidv4()}.${dto.format}`;
      const url = await this.cosService.uploadPublicImage(
        objectKey,
        fileBuffer,
        file.mimetype || `image/${dto.format}`,
      );
      if (!url) {
        return portResult.fail('上传失败');
      }
      return portResult.success('上传成功', {
        url,
        name: objectKey,
      });
    }
    const ext = await this.getVideoExt(vid);
    if (!ext) {
      return portResult.notFound('视频不存在');
    }
    const hostid = userid.substring(0, 1);
    const file_hash = uuidv4();
    const bucket = this.getBucket(ext);
    const dir = `uimage/${hostid}/${userid}/first_image/${file_hash}`;
    // const smallHttpUrl = `${dir}_s.${dto.format}`;
    const bigHttpUrl = `${dir}_b.${dto.format}`;

    // await this.resizeImage(file.path, smallHttpUrl);

    // 上传文件到OSS
    try {
      // 如果文件是从磁盘读取的，需要读取文件内容
      const fileBuffer = this.getFileBuffer(file);

      const uploadResult = await this.aliOssService.uploadImage(
        bucket,
        bigHttpUrl,
        fileBuffer,
        { headers: { 'Content-Type': file.mimetype } },
      );
      this.updateImage({
        imgType,
        url: uploadResult.url,
        ext,
        vid,
      });
      return portResult.success('上传成功', {
        url: `${uploadResult.url}?x-oss-process=image/resize,w_120,h_90`, // 返回小图
        name: uploadResult.name,
      });
    } catch (error) {
      console.log(error);
      outputLogger.error('OSS上传失败', error);
      return portResult.fail('上传失败');
    }
  }

  async uploadImageToOss(options: {
    userid: string;
    file: Express.Multer.File;
    dto: UploadImageToOssDto;
  }) {
    const {
      userid,
      file,
      dto: { format, source },
    } = options;
    const hash = uuidv4();
    const hostid = userid.substring(0, 1);
    const fileBuffer = this.getFileBuffer(file);
    // https://oss-upload.videocc.net/uploadimage/20250917/1758074503783.jpg
    const uploadResult = await this.aliOssService.uploadImage(
      BUCKETS.VOD_IMG,
      `uploadimage/${hostid}/${userid}/${source}/${hash}.${format}`,
      fileBuffer,
      { headers: { 'Content-Type': file.mimetype } },
    );
    return portResult.success('上传成功', {
      url: uploadResult.url,
      name: uploadResult.name,
    });
  }

  private getFileBuffer(file: Express.Multer.File) {
    let fileBuffer: Buffer;
    if (file.path) {
      // 从磁盘读取文件
      fileBuffer = fs.readFileSync(file.path);
      // 删除临时文件
      fs.unlinkSync(file.path);
    } else {
      // 直接从内存读取
      fileBuffer = file.buffer;
    }
    return fileBuffer;
  }

  private getBucket(ext: VideoPoolExtDto) {
    return this.isSgu(ext) ? BUCKETS.SGU_VOD_IMG : BUCKETS.VOD_IMG;
  }

  private isSgu(ext: VideoPoolExtDto) {
    return BUCKETS.SGU_VOD_IMG.name === ext.imgBkt;
  }

  private async updateImage(options: {
    imgType?: 'coverimage' | 'logo' | 'wechatimage' | 'watermark';
    url: string;
    ext: VideoPoolExtDto;
    vid: string;
  }) {
    const { imgType = 'coverimage', url, ext, vid } = options;
    switch (imgType) {
      case 'coverimage':
        if (ext.coverimage !== url) {
          ext.coverimage = url;
          this.deleteOldWechatImage({
            newImageUrl: url,
            oldImgUrl: ext.coverimage,
          });
        }
        break;
      case 'logo':
        if (ext.logoimage !== url) {
          ext.logoimage = url;
        }
        break;
      case 'wechatimage':
        if (ext.wechatImage !== url) {
          ext.wechatImage = url;
          this.deleteOldWechatImage({
            newImageUrl: url,
            oldImgUrl: ext.wechatImage,
          });
        }
        break;
      default:
        return;
    }
    await this.updateExt(ext, vid);
  }

  private async updateExt(
    ext: Partial<VideoPoolExtDto>,
    vid: string,
  ): Promise<UpdateResult> {
    const videoPoolRepository = VideoPoolEntityFactory.getRepository(vid);
    const vPoolId = this.getVPoolIdFromVid(vid);
    return await videoPoolRepository.update(
      {
        video_pool_id: vPoolId,
      },
      { ext: JSON.stringify(ext) },
    );
  }

  async checkChangeVideo(user: UserForToken, query: CheckChangeVideoDto) {
    const { userid, userlevel } = user;
    const { vid } = query;
    // 1. 解析参数
    if (!vid) {
      return {
        canNext: false,
        message: '参数缺失',
      };
    }
    const videoPoolId = this.getVPoolIdFromVid(vid);

    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);

    // 3. 查询视频信息
    const videoPool = await videoPoolRepository.findOne({
      where: { video_pool_id: videoPoolId },
    });

    if (!videoPool) {
      return {
        canNext: false,
        message: '视频不存在',
      };
    }

    if (!videoPool.ext) {
      return {
        canNext: false,
        message: '数据缺失',
      };
    }

    const ext = this.extToJson(videoPool.ext, videoPoolId);

    if (!ext) {
      return {
        canNext: false,
        message: '数据解析错误',
      };
    }

    // 4. 权限校验
    if (
      userlevel !== undefined &&
      !this.hasChangeVodPermission(Number(userlevel))
    ) {
      return {
        canNext: false,
        message: 'permissionLimited',
      };
    }

    // 5. 来源校验
    if (ext.fromLive === 1) {
      return {
        canNext: false,
        message: 'fromLiveLimited',
      };
    }

    // 6. 状态校验
    if (!this.allowStatus(videoPool.status)) {
      return {
        canNext: false,
        message: 'statusLimited',
      };
    }

    // 7. 转码任务校验
    if (await this.existEncodeTask(videoPool.video_pool_id)) {
      return {
        canNext: false,
        message: 'encodeNotFinish',
      };
    }

    // 8. 校验通过
    return {
      canNext: true,
      message: 'success',
      videoPool,
      ext,
    };
  }

  // 账号权限校验
  private hasChangeVodPermission(level: ChildUserLevel) {
    return [
      ChildUserLevel.EDITOR,
      ChildUserLevel.OPERATOR,
      ChildUserLevel.ADMINISTRATOR,
      -1,
    ].includes(level);
  }

  // 状态校验
  private allowStatus(status?: VideoPoolStatus): boolean {
    if (!status || status === VideoPoolStatus.FORBIDDEN) {
      return false;
    }
    // 上传失败允许
    if (status === VideoPoolStatus.SYNC_FAILED) {
      return true;
    }
    // 编码相关错误允许
    if (
      status >= VideoPoolStatus.FAIL &&
      status < VideoPoolStatus.WAITING_REVIEW
    ) {
      return true;
    } else if (status > VideoPoolStatus.WAITING_REVIEW) {
      // 已发布或审核不通过的允许
      return true;
    }
    return false;
  }

  // 是否有未完成的转码任务
  private async existEncodeTask(videoPoolId: string): Promise<boolean> {
    const statusArr = [VideoPoolStatus.WAITING, VideoPoolStatus.PROCESSING];
    const count = await this.videoLogRepository.count({
      where: {
        video_pool_id: videoPoolId,
        status: In(statusArr),
      },
    });
    return count > 0;
  }

  // 替换视频
  async replaceVideo(options: {
    user: UserForToken;
    body: UploadVideoItemDto;
    clientIp: string;
    /** D13：端来源对应的 uploadType；不传按 PC 网页（201）算 */
    uploadType?: UploadType;
  }) {
    const { user, body, clientIp } = options;
    const uploadType = options.uploadType ?? UploadType.UPLOAD_WEB_ALIYUN_CHUNK;
    const { userid, childuserid } = user;
    const { vid, size } = body;
    if (!vid) {
      return portResult.fail('替换视频参数缺失');
    }
    // 1. 参数与用户
    const videoPoolId = this.getVPoolIdFromVid(vid);

    // 2. 校验视频替换权限, 经过校验后, 数据库必定会存在vid的数据
    const checkResult = await this.checkChangeVideo(user, { vid });
    if (!checkResult.canNext || !checkResult.videoPool || !checkResult.ext) {
      return portResult.fail(checkResult.message);
    }

    // 3. 校验空间
    const flag = await this.isHaveStorage(userid, size);
    if (!flag) {
      return portResult.fail('spaceLimited');
    }

    // 4. 上传队列处理
    let uploadVideoQueue = await this.uploadVideoQueueRepository.findOne({
      where: {
        videoPoolId,
      },
    });
    const isNew = !uploadVideoQueue;
    if (!uploadVideoQueue) {
      uploadVideoQueue = new UploadVideoQueue();
    }

    // 上传者
    let source = '主账号';
    if (childuserid) {
      source = childuserid;
    }

    const { videoPool, ext } = checkResult;

    // 填充上传队列属性
    uploadVideoQueue.videoPoolId = videoPoolId;
    uploadVideoQueue.userid = userid;
    uploadVideoQueue.title = videoPool.title;
    uploadVideoQueue.describ = videoPool.describ;
    uploadVideoQueue.cataid = videoPool.cataid || '1';
    uploadVideoQueue.tag = videoPool.tag;
    uploadVideoQueue.luping = ext?.luping;
    uploadVideoQueue.filePath = '';
    uploadVideoQueue.fileid = Date.now().toString();
    uploadVideoQueue.originalFilename = videoPool.title || '';
    uploadVideoQueue.filesize = String(size);
    uploadVideoQueue.clientIp = clientIp.replace('::ffff:', '');
    uploadVideoQueue.serverIp = null;
    uploadVideoQueue.source = source;
    uploadVideoQueue.status = UploadVideoQueueStatus.PRE_UPLOADING;
    uploadVideoQueue.lastModified = new Date();
    uploadVideoQueue.uploadType = uploadType;
    uploadVideoQueue.storage_type = 'ab';

    if (isNew) {
      uploadVideoQueue.lastFilePath = '';
      uploadVideoQueue.createdTime = new Date();
      await this.uploadVideoQueueRepository.save(uploadVideoQueue);
    } else {
      const oldPath =
        uploadVideoQueue.filePath || uploadVideoQueue.ossFilePath || '';
      uploadVideoQueue.ossFilePath = null;
      uploadVideoQueue.lastFilePath = oldPath;
      // 保持原createdTime
      await this.uploadVideoQueueRepository.update(
        { userid, videoPoolId },
        uploadVideoQueue,
      );
    }
    return portResult.success('success', {
      videoPoolId,
    });
  }

  async generateBarcode(url: string) {
    try {
      // 生成二维码为 Buffer
      return await QRCode.toBuffer(url, { width: 250 });
    } catch (err) {
      outputLogger.error('Failed to generate QR code', err);
      return 'Failed to generate QR code';
    }
  }

  async editpoolFimage(userid: string, body: EditpoolFimageDto) {
    const { vid, firstImage } = body;
    let processedImageUrl = firstImage;

    // 处理图片URL，去掉可能的参数
    if (processedImageUrl) {
      // 去掉URL中的查询参数
      if (processedImageUrl.includes('?')) {
        processedImageUrl = processedImageUrl.substring(
          0,
          processedImageUrl.lastIndexOf('?'),
        );
      }
      // 去掉URL中的特殊标记
      if (processedImageUrl.includes('!')) {
        processedImageUrl = processedImageUrl.substring(
          0,
          processedImageUrl.indexOf('!'),
        );
      }
    }

    const first_image_b = this.getImageBUrl(processedImageUrl);

    try {
      const videoPoolId = this.getVPoolIdFromVid(vid);
      const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);

      // 获取视频池信息
      const videoPool = await videoPoolRepository.findOne({
        select: {
          video_pool_id: true,
          ext: true,
        },
        where: { video_pool_id: videoPoolId },
      });

      if (videoPool) {
        // 处理视频扩展信息
        let ext = plainToInstance(VideoPoolExtDto, parseJson(videoPool.ext));
        if (!ext) {
          ext = new VideoPoolExtDto();
        }

        // 更新封面图信息
        ext.first_image = processedImageUrl;
        ext.first_image_b = first_image_b;
        ext.changeImg = 'true';

        // 更新数据库
        const result = await videoPoolRepository.update(
          { video_pool_id: videoPoolId },
          {
            ext: JSON.stringify(ext),
            lmodify: String(Date.now()),
          },
        );

        // 清理缓存
        if (result.affected !== 0) {
          await this.cacheManagerService.cleanVideoCache(videoPoolId);
        }

        outputLogger.info(`更换视频封面图成功：userid=${userid},vid=${vid}`);
      }

      // 清理首图缓存
      try {
        await this.cacheManagerService.cleanFirstImageCache(vid);
      } catch (error) {
        outputLogger.error('清理首图缓存失败', error);
      }
    } catch (error) {
      outputLogger.info(`更换视频封面图出错：${error}`);
    }

    return portResult.success('更改成功');
  }

  // 保存播放器设置
  async savePlayProfile(userid: string, body: SavePlayProfileDto) {
    const logId = Date.now();
    outputLogger.info(
      `[${logId}] save_play_profile with vid[${body.vid}], vids[${body.vids}]`,
    );

    try {
      const { videoPoolIds, videoPlayProfile } =
        await this.resolveVideoPoolIdsAndProfile(userid, body);

      if (videoPoolIds.length === 0) {
        return portResult.fail('没有找到符合条件的视频');
      }

      await this.updateVideoPlayProfiles(
        userid,
        videoPoolIds,
        videoPlayProfile,
      );
      await this.cleanVideoCaches(logId, videoPoolIds);

      outputLogger.info(
        `[${logId}] updated video play profile with [${JSON.stringify(
          videoPlayProfile,
        )}], updated ${videoPoolIds.length} videos`,
      );

      return portResult.success('保存成功');
    } catch (error) {
      outputLogger.error(`[${logId}] save_play_profile exception`, error);
      return portResult.fail('保存失败');
    }
  }

  // 解析视频池ID和播放器配置
  private async resolveVideoPoolIdsAndProfile(
    userid: string,
    body: SavePlayProfileDto,
  ): Promise<{
    videoPoolIds: string[];
    videoPlayProfile: {
      playername?: string;
      playerid?: string;
      playerwidth?: number;
      playerheight?: number;
      autoplay?: number;
      my_br?: string;
      seoEnabled?: string;
    };
  }> {
    const { vid, vids } = body;
    let videoPoolIds: string[] = [];
    let videoPlayProfile: {
      playername?: string;
      playerid?: string;
      playerwidth?: number;
      playerheight?: number;
      autoplay?: number;
      my_br?: string;
      seoEnabled?: string;
    } = {};

    if (vids) {
      videoPoolIds = await this.resolveBatchVideoPoolIds(userid, vids, body);
      videoPlayProfile = this.createVideoPlayProfile(body, true);
    } else if (vid) {
      videoPoolIds = [this.getVPoolIdFromVid(vid)];
      videoPlayProfile = this.createVideoPlayProfile(body, false);
    }

    return { videoPoolIds, videoPlayProfile };
  }

  // 解析批量视频池ID
  private async resolveBatchVideoPoolIds(
    userid: string,
    vids: string,
    body: SavePlayProfileDto,
  ): Promise<string[]> {
    if (vids === 'all') {
      return await this.getAllVideoPoolIdsByConditions(userid, body);
    } else {
      return vids
        .split(',')
        .filter((id) => id.trim())
        .map((vid) => this.getVPoolIdFromVid(vid.trim()));
    }
  }

  // 根据条件获取所有视频池ID
  private async getAllVideoPoolIdsByConditions(
    userid: string,
    body: SavePlayProfileDto,
  ): Promise<string[]> {
    const {
      cataid = 1,
      keyword,
      status1,
      searchType = 'title',
      containSubCata = true,
      startTime,
      endTime,
    } = body;

    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);
    const queryBuilder = videoPoolRepository
      .createQueryBuilder('vp')
      .where('vp.userid = :userid', { userid });

    // 分类条件
    if (cataid && cataid !== 1) {
      if (containSubCata) {
        queryBuilder.andWhere('vp.catatree LIKE :catatree', {
          catatree: `${cataid}%`,
        });
      } else {
        queryBuilder.andWhere('vp.cataid = :cataid', { cataid });
      }
    }

    // 关键词搜索
    if (keyword && searchType === 'title') {
      queryBuilder.andWhere('vp.title LIKE :keyword', {
        keyword: `%${keyword}%`,
      });
    }

    // 状态筛选
    if (status1) {
      queryBuilder.andWhere('vp.status = :status', { status: status1 });
    }

    // 时间范围
    if (startTime && endTime) {
      queryBuilder.andWhere('vp.ptime BETWEEN :startTime AND :endTime', {
        startTime,
        endTime,
      });
    }

    const videos = await queryBuilder.getMany();
    return videos.map((v) => v.video_pool_id);
  }

  // 创建播放器配置
  private createVideoPlayProfile(
    body: SavePlayProfileDto,
    isBatch: boolean,
  ): {
    playername?: string;
    playerid?: string;
    playerwidth?: number;
    playerheight?: number;
    autoplay?: number;
    my_br?: string;
    seoEnabled?: string;
  } {
    if (isBatch) {
      return this.createBatchVideoPlayProfile(body);
    } else {
      return this.createSingleVideoPlayProfile(body);
    }
  }

  // 创建批量播放器配置
  private createBatchVideoPlayProfile(body: SavePlayProfileDto): {
    playername?: string;
    playerid?: string;
    playerwidth?: number;
    playerheight?: number;
    autoplay?: number;
    my_br?: string;
    seoEnabled?: string;
  } {
    const {
      playerNamef,
      playerIdf,
      playerW,
      playerH,
      autoplayf,
      definitionf,
      seoEnabled,
    } = body;

    const profile: {
      playername?: string;
      playerid?: string;
      playerwidth?: number;
      playerheight?: number;
      autoplay?: number;
      my_br?: string;
      seoEnabled?: string;
    } = {};

    if (playerNamef && playerNamef.trim()) {
      profile.playername = playerNamef;
    }
    if (playerIdf && playerIdf.trim()) {
      profile.playerid = playerIdf;
    }
    if (playerW && playerW.trim()) {
      profile.playerwidth = parseInt(playerW);
    }
    if (playerH && playerH.trim()) {
      profile.playerheight = parseInt(playerH);
    }
    if (autoplayf && autoplayf.trim()) {
      profile.autoplay = parseInt(autoplayf);
    }
    if (definitionf && definitionf.trim()) {
      profile.my_br = definitionf;
    }
    if (
      seoEnabled &&
      seoEnabled.trim() &&
      ['Y', 'N'].includes(seoEnabled.trim())
    ) {
      profile.seoEnabled = seoEnabled.trim();
    }

    return profile;
  }

  // 创建单个视频播放器配置
  private createSingleVideoPlayProfile(body: SavePlayProfileDto): {
    playername?: string;
    playerid?: string;
    playerwidth?: number;
    playerheight?: number;
    autoplay?: number;
    my_br?: string;
    seoEnabled?: string;
  } {
    const {
      playerName,
      playerId,
      playerW,
      playerH,
      autoplay,
      definition,
      seoEnabled,
    } = body;

    const profile: {
      playername?: string;
      playerid?: string;
      playerwidth?: number;
      playerheight?: number;
      autoplay?: number;
      my_br?: string;
      seoEnabled?: string;
    } = {};

    if (playerName && playerName.trim()) {
      profile.playername = playerName;
    }
    if (playerId && playerId.trim()) {
      profile.playerid = playerId;
    }
    if (playerW && playerW.trim()) {
      profile.playerwidth = parseInt(playerW);
    }
    if (playerH && playerH.trim()) {
      profile.playerheight = parseInt(playerH);
    }
    if (autoplay && autoplay.trim()) {
      profile.autoplay = parseInt(autoplay);
    }
    if (definition && definition.trim()) {
      profile.my_br = definition;
    }
    if (
      seoEnabled &&
      seoEnabled.trim() &&
      ['Y', 'N'].includes(seoEnabled.trim())
    ) {
      profile.seoEnabled = seoEnabled.trim();
    }

    return profile;
  }

  // 更新视频播放器配置
  private async updateVideoPlayProfiles(
    userid: string,
    videoPoolIds: string[],
    videoPlayProfile: {
      playername?: string;
      playerid?: string;
      playerwidth?: number;
      playerheight?: number;
      autoplay?: number;
      my_br?: string;
      seoEnabled?: string;
    },
  ): Promise<void> {
    for (const videoPoolId of videoPoolIds) {
      await this.updateSingleVideoPlayProfile(
        userid,
        videoPoolId,
        videoPlayProfile,
      );
    }
  }

  // 更新单个视频的播放器配置
  private async updateSingleVideoPlayProfile(
    userid: string,
    videoPoolId: string,
    videoPlayProfile: {
      playername?: string;
      playerid?: string;
      playerwidth?: number;
      playerheight?: number;
      autoplay?: number;
      my_br?: string;
      seoEnabled?: string;
    },
  ): Promise<void> {
    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);
    const videoPool = await videoPoolRepository.findOne({
      select: {
        video_pool_id: true,
        ext: true,
      },
      where: { video_pool_id: videoPoolId },
    });

    if (!videoPool) {
      return;
    }

    let ext = plainToInstance(VideoPoolExtDto, parseJson(videoPool.ext));
    if (!ext) {
      ext = new VideoPoolExtDto();
    }

    // 更新播放器配置到ext字段
    this.updateExtWithPlayProfile(ext, videoPlayProfile);

    await videoPoolRepository.update(
      { video_pool_id: videoPoolId },
      {
        ext: JSON.stringify(ext),
        lmodify: String(Date.now()),
      },
    );
  }

  // 更新ext对象中的播放器配置
  private updateExtWithPlayProfile(
    ext: VideoPoolExtDto,
    videoPlayProfile: {
      playername?: string;
      playerid?: string;
      playerwidth?: number;
      playerheight?: number;
      autoplay?: number;
      my_br?: string;
      seoEnabled?: string;
    },
  ): void {
    if (videoPlayProfile.playername !== undefined) {
      ext.playername = videoPlayProfile.playername;
    }
    if (videoPlayProfile.playerid !== undefined) {
      ext.playerid = videoPlayProfile.playerid;
    }
    if (videoPlayProfile.playerwidth !== undefined) {
      ext.playerwidth = videoPlayProfile.playerwidth;
    }
    if (videoPlayProfile.playerheight !== undefined) {
      ext.playerheight = videoPlayProfile.playerheight;
    }
    if (videoPlayProfile.autoplay !== undefined) {
      ext.autoplay = videoPlayProfile.autoplay;
    }
    if (videoPlayProfile.my_br !== undefined) {
      ext.my_br = videoPlayProfile.my_br;
    }
    if (videoPlayProfile.seoEnabled !== undefined) {
      ext.seoEnabled = videoPlayProfile.seoEnabled;
    }
  }

  // 清理视频缓存
  private async cleanVideoCaches(
    logId: number,
    videoPoolIds: string[],
  ): Promise<void> {
    for (const videoPoolId of videoPoolIds) {
      try {
        await this.cacheManagerService.cleanVideoCache(videoPoolId);
      } catch (error) {
        outputLogger.error(
          `[${logId}] clean video cache error for ${videoPoolId}`,
          error,
        );
      }
    }
  }

  getVideoInfoByVid(options: { videoId: string; userId: string }) {
    const { videoId, userId } = options;
    // 从videoId中提取数字ID
    const videoid = parseInt(getVPoolIdFromVid(videoId));

    if (isNaN(videoid)) {
      return null;
    }

    return VideoEntityFactory.getRepository(userId).findOne({
      where: { videoid },
    });
  }

  getExt(ext: string | null) {
    // 兼容旧版
    if (ext === null) {
      return null;
    }
    if (ext.startsWith('[{')) {
      ext = '{"videolist" : ' + ext + '}';
    }
    if (ext.indexOf('"[') != -1) {
      ext = ext.replaceAll('\\\\', '');
      ext = ext.replaceAll('"\\[', '[');
      ext = ext.replaceAll('\\]"', ']');
    }
    ext = ext.replaceAll('title":\\[', 'title":"');
    ext = ext.replaceAll('\\],"thumbnail', ']","thumbnail');
    ext = ext.replaceAll('\\],"vpid', '","vpid');
    ext = ext.replaceAll('\\\\n', '');
    return ext;
  }

  /**
   * 根据多个视频ID获取视频的基本信息（封面、标题、时长、播放次数）
   * @param userid 用户ID
   * @param videoIds 视频ID列表
   * @returns 视频基本信息列表
   */
  async getVideosBasicInfo(
    userid: string,
    videoIds: string[],
  ): Promise<VideoBasicInfoDto[]> {
    if (!videoIds || videoIds.length === 0) {
      return [];
    }

    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);

    // 将vid转换为videoPoolId
    const videoPoolIds = videoIds.map((vid) => this.getVPoolIdFromVid(vid));

    // 查询视频池数据
    const videoPools = await videoPoolRepository.find({
      where: {
        video_pool_id: In(videoPoolIds),
        userid,
      },
      select: ['video_pool_id', 'title', 'describ', 'ext', 'times', 'status'],
    });

    // 获取播放次数统计
    const playCounts = await this.getVideosPlayCounts(userid, videoIds);

    // 保持顺序
    const rankMap = new Map();
    videoPoolIds.map((videoPoolId, index) => rankMap.set(videoPoolId, index));

    // 构建返回结果
    const result: VideoBasicInfoDto[] = videoPools.map((videoPool) => {
      const videoPoolId = videoPool.video_pool_id || '';
      const ext = this.extToJson(videoPool.ext, videoPoolId);
      const playCount = playCounts[videoPoolId] || 0;
      let coverImage = ext?.first_image;
      if (coverImage && !coverImage.startsWith('http')) {
        coverImage = `https://img.videocc.net/uimage/${videoPoolId.slice(0, 1)}/${coverImage}`;
      }

      return {
        videoPoolId: videoPoolId,
        title: videoPool.title,
        coverImage,
        coverImageBig: ext?.first_image_b,
        duration: ext?.playtime ? parseFloat(ext.playtime) : undefined,
        durationFormatted: ext?.duration,
        playCount,
        status: videoPool.status,
        describ: videoPool.describ,
        intro: ext?.intro || '',
        // 防录屏配置（跑马灯/水印），供管理端回显
        marquee: {
          marqueeEnabled: ext?.marqueeEnabled,
          marqueeType: ext?.marqueeType,
          marquee: ext?.marquee,
          marqueeFontSize: ext?.marqueeFontSize,
          marqueeFontColor: ext?.marqueeFontColor,
          marqueeOpacity: ext?.marqueeOpacity,
          marqueeShowMode: ext?.marqueeShowMode,
          marqueeSpeed: ext?.marqueeSpeed,
          marqueeDoubleEnabled: ext?.marqueeDoubleEnabled,
          watermarkEnabled: ext?.watermarkEnabled,
          watermarkType: ext?.watermarkType,
          watermarkContent: ext?.watermarkContent,
          watermarkFontSize: ext?.watermarkFontSize,
          watermarkOpacity: ext?.watermarkOpacity,
        },
      };
    });

    return result.sort(
      (a, b) => rankMap.get(a.videoPoolId) - rankMap.get(b.videoPoolId),
    );
  }

  /**
   * 批量获取视频的播放次数
   * @param userid 用户ID
   * @param videoIds 视频ID列表
   * @returns 播放次数映射
   */
  private async getVideosPlayCounts(
    userid: string,
    videoIds: string[],
  ): Promise<Record<string, number>> {
    const videoMonthlyRepository =
      VideoMonthlyEntityFactory.getRepository(userid);

    const result = await videoMonthlyRepository
      .createQueryBuilder('vm')
      .select([
        'vm.videoId as videoId',
        'SUM(vm.pcVideoView + vm.mobileVideoView) as totalViews',
      ])
      .where('vm.videoId IN (:...videoIds)', { videoIds })
      .groupBy('vm.videoId')
      .getRawMany<{ videoId: string; totalViews: string }>();

    const playCounts: Record<string, number> = {};
    result.forEach((item) => {
      playCounts[item.videoId] = parseInt(item.totalViews) || 0;
    });

    return playCounts;
  }

  // 保存视频设置
  async saveVideoBase(userid: string, body: SaveVideoBaseDto) {
    const { videoPoolId, ext, ...rest } = body;
    // 只有 title 等基本字段且无 ext 时才直接返回；
    // ext-only 请求（如观看密码、防录屏设置）仍需走下方 ext 合并逻辑
    if (Object.keys(rest).length === 0 && !ext) {
      return portResult.success('保存成功');
    }
    const vPoolId = this.getVPoolIdFromVid(body.videoPoolId);
    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);
    const videoPool = await videoPoolRepository.findOne({
      select: {
        video_pool_id: true,
        ext: true,
      },
      where: { video_pool_id: vPoolId },
    });

    if (!videoPool) {
      throw new NotFoundException(
        `Video with vid ${body.videoPoolId} not found`,
      );
    }

    let needUpdateExt = false;
    let parseExt = plainToInstance(VideoPoolExtDto, parseJson(videoPool.ext));
    if (!ext) {
      parseExt = new VideoPoolExtDto();
    }
    if (ext && ext.password !== undefined) {
      parseExt.password = ext.password;
      if (parseExt.password) {
        parseExt.playauth = 'Y';
      }
      needUpdateExt = true;
    }

    // 防录屏设置（跑马灯/水印）
    const marqueeFields = [
      'marqueeEnabled',
      'marqueeType',
      'marquee',
      'marqueeFontSize',
      'marqueeFontColor',
      'marqueeOpacity',
      'marqueeShowMode',
      'marqueeSpeed',
      'marqueeDoubleEnabled',
    ] as const;
    const watermarkFields = [
      'watermarkEnabled',
      'watermarkType',
      'watermarkContent',
      'watermarkFontSize',
      'watermarkOpacity',
    ] as const;
    const securityFields = [...marqueeFields, ...watermarkFields];
    const hasSecurityField = securityFields.some(
      (k) => ext && ext[k] !== undefined,
    );
    if (hasSecurityField) {
      securityFields.forEach((k) => {
        if (ext && ext[k] !== undefined) {
          (parseExt as Record<string, unknown>)[k] = ext[k];
        }
      });
      // 开启防录屏（跑马灯或水印任一开启）时自动开启授权播放，播放器才会创建跑马灯实例；
      // 关闭防录屏时不重置 playauth（playauth 可能因观看密码等其他功能开启）
      if (
        parseExt.marqueeEnabled === 'Y' ||
        parseExt.watermarkEnabled === 'Y'
      ) {
        parseExt.playauth = 'Y';
        // 确保账户级 validUrl 已配置（原生跑马灯激活前提），默认写入酷播云接口地址
        await this.ensurePlayProfileValidUrl(userid);
      }
      needUpdateExt = true;
    }

    await videoPoolRepository.update(
      { video_pool_id: videoPoolId },
      {
        title: rest.title ? sanitizeDbText(rest.title) : rest.title,
        ext: needUpdateExt ? JSON.stringify(parseExt) : undefined,
      },
    );

    // 清理缓存
    await this.cacheManagerService.cleanVideoCache(vPoolId);

    return portResult.success('保存成功');
  }

  /**
   * 确保账户级播放配置（play_profile.ext）已配置 validUrl（原生跑马灯激活前提）
   * 未配置时默认写入酷播云 validUrl 接口地址
   */
  private async ensurePlayProfileValidUrl(userid: string): Promise<void> {
    try {
      const defaultValidUrl = `${config.apiHost}/video/marquee/validate`;
      const playProfile = await this.playProfileRepository.findOne({
        where: { userid },
      });
      const oldExt = playProfile ? parseJson(playProfile.ext) : null;
      if (oldExt && (oldExt.validUrl || oldExt.validUrl2)) {
        // 已配置 validUrl/validUrl2，不覆盖用户自定义
        return;
      }
      const newExt = (oldExt || {}) as Record<string, unknown>;
      newExt.validUrl = defaultValidUrl;
      if (playProfile) {
        await this.playProfileRepository.update(
          { userid },
          { ext: JSON.stringify(newExt) },
        );
      } else {
        await this.playProfileRepository.save({
          userid,
          status: 60,
          ext: JSON.stringify(newExt),
        });
      }
      await this.userGlobalService.deleteUserCache(userid);
      outputLogger.info({
        type: 'ensurePlayProfileValidUrl',
        message: '已写入账户级 validUrl',
        userid,
        validUrl: defaultValidUrl,
      });
    } catch (error) {
      outputLogger.error('写入账户级 validUrl 失败', {
        userid,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
