import { Injectable, Optional } from '@nestjs/common';
import { getVPoolIdFromVid } from '../common/tools';
import { VideoPoolEntityFactory } from './entity/video_pool.entity';
import { parseJson, unknownToString } from '../common/utils';
import { ColumnAntiRecordContextService } from './column-anti-record-context.service';
import {
  decodeAntiRecordChannel,
  resolveAntiRecordUsername,
  toAntiRecordExtLike,
  type AntiRecordExtLike,
} from '../video-column/anti-record-config';

/**
 * 防录屏 marqueeData 响应结构
 * 字段与 player.js 原生跑马灯模块消费的 marqueeData 保持一致：
 *  - show: 'off' 关闭（正常播放）；'on' 渲染
 *  - status: 必须为 1，否则播放器报 #012 错误不播放
 *  - setting: 1/2 跑马灯（滚动/闪现）、6/7 双跑马灯、8 纯水印
 */
export interface MarqueeDataResponse {
  show: 'on' | 'off';
  status: number;
  setting?: number;
  username?: string;
  fontSize?: number | string;
  alpha?: number | string;
  fontColor?: string;
  speed?: number;
  lifeTime?: number;
  interval?: number;
}

@Injectable()
export class MarqueeService {
  /**
   * 专栏上下文解析为可选依赖：单测可只 providers: [MarqueeService]（回落 ext 现状路径），
   * 生产由 VideoModule 注入（§2.4 专栏配置优先，D1）。
   */
  constructor(
    @Optional()
    private readonly columnAntiRecordContext?: ColumnAntiRecordContextService,
  ) {}

  /**
   * 根据 vid 读取视频防录屏配置（video_pool.ext），生成播放器原生跑马灯可消费的 marqueeData
   * @param vid 视频ID（含 host 后缀，如 xxx_v）
   * @param verificationcode 观众昵称标识（由观看页在播放器初始化时传入）
   * @param code 官方「跑马灯自定义 code 值」；移动端播放器不发 verificationcode，
   *             观看页将编码昵称同样放入 code，本端点在 verificationcode 缺失时回退解码它（见 ADR 0001）
   *
   * 载荷兼容（§2.4，D1）：verificationcode/code 既支持旧值 encodeURIComponent(nickname)，
   * 也支持新值 encodeURIComponent(JSON.stringify({ v: 1, rid, id }))；
   * v:1 且 rid 命中已开启专栏且 vid 属该专栏 → 专栏参数组装；否则完全走现状视频 ext 路径。
   */
  async getMarqueeData(
    vid: string,
    verificationcode?: string,
    code?: string,
  ): Promise<MarqueeDataResponse> {
    if (!vid) {
      return { show: 'off', status: 1 };
    }
    const vPoolId = getVPoolIdFromVid(vid);
    // 与 polyv 体系一致：userid 为 vid 前 10 位
    const userId = vid.substring(0, 10);
    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userId);
    const videoPool = await videoPoolRepository.findOne({
      select: { video_pool_id: true, ext: true },
      where: { video_pool_id: vPoolId },
    });
    if (!videoPool) {
      return { show: 'off', status: 1 };
    }
    const ext = parseJson(videoPool.ext) || {};

    // 通道解码：v:1 结构化载荷走专栏上下文；旧值回落昵称串（PQYO-22917/22900 零回归）
    const channel =
      decodeAntiRecordChannel(verificationcode) ||
      decodeAntiRecordChannel(code);

    // v1 载荷：id=展示名，p=手机后四位（D21）；旧昵称通道无 p
    const displayName =
      channel && channel.kind === 'v1'
        ? channel.id
        : channel && channel.kind === 'nickname'
          ? channel.nickname
          : '';
    const phoneLast4 = channel && channel.kind === 'v1' ? channel.p || '' : '';

    if (channel && channel.kind === 'v1' && channel.rid) {
      const columnConfig = this.columnAntiRecordContext
        ? await this.columnAntiRecordContext.getEnabledColumnConfig(
            channel.rid,
            vPoolId,
          )
        : null;
      if (columnConfig) {
        // 专栏配置开启且 vid 确属该专栏（D1）：专栏参数对该视频生效
        return this.buildMarqueeData(
          toAntiRecordExtLike(columnConfig),
          displayName,
          phoneLast4,
        );
      }
      // rid 信号忽略（专栏未开启 / vid 不属专栏）：走现状视频 ext 路径
      return this.buildMarqueeData(ext, displayName, phoneLast4);
    }

    return this.buildMarqueeData(ext, displayName, phoneLast4);
  }

  /**
   * 由 ext 同款键形状组装 marqueeData（视频 ext 路径与专栏配置路径共用）
   * @param displayName 展示名（不含手机）
   * @param phoneLast4 手机后四位；nicknamePhone 时拼接，nickname 时忽略（D21）
   */
  private buildMarqueeData(
    ext: AntiRecordExtLike,
    displayName: string,
    phoneLast4: string = '',
  ): MarqueeDataResponse {
    // 跑马灯
    if (ext.marqueeEnabled === 'Y') {
      const showMode = ext.marqueeShowMode === 'flicker' ? 'flicker' : 'roll';
      const doubleEnabled = ext.marqueeDoubleEnabled === 'Y';
      let username = '';
      if (
        ext.marqueeType === 'nickname' ||
        ext.marqueeType === 'nicknamePhone'
      ) {
        username = resolveAntiRecordUsername(
          ext.marqueeType,
          displayName,
          phoneLast4,
        );
        if (!username) {
          // 昵称类型但无观众身份（官方观看页/未登录游客）：不显示，正常播放
          return { show: 'off', status: 1 };
        }
      } else {
        username = unknownToString(ext.marquee);
      }
      const setting =
        showMode === 'flicker'
          ? doubleEnabled
            ? 7
            : 2
          : doubleEnabled
            ? 6
            : 1;
      const alpha = this.normalizeAlpha(
        Number(ext.marqueeOpacity ?? 100) / 100,
      );
      return {
        show: 'on',
        status: 1,
        setting,
        username,
        fontSize: Number(ext.marqueeFontSize ?? 22),
        alpha,
        fontColor: toPlayerFontColor(
          unknownToString(ext.marqueeFontColor, '#000000'),
        ),
        speed: toPlayerSpeed(ext.marqueeSpeed),
        // 闪烁/闪现模式需要出现时长与间隔（管理端无对应设置项，使用固定合理默认）
        lifeTime: setting === 2 || setting === 7 ? 3 : undefined,
        interval: setting === 2 || setting === 7 ? 2 : undefined,
      };
    }

    // 水印（纯水印模式：tiled 文本平铺）
    if (ext.watermarkEnabled === 'Y') {
      let username = '';
      if (
        ext.watermarkType === 'nickname' ||
        ext.watermarkType === 'nicknamePhone'
      ) {
        username = resolveAntiRecordUsername(
          ext.watermarkType,
          displayName,
          phoneLast4,
        );
        if (!username) {
          return { show: 'off', status: 1 };
        }
      } else {
        username = unknownToString(ext.watermarkContent);
      }
      return {
        show: 'on',
        status: 1,
        setting: 8,
        username,
        fontSize: this.mapWatermarkFontSize(ext.watermarkFontSize),
        alpha: (1 - Number(ext.watermarkOpacity ?? 0) / 100).toFixed(2),
        fontColor: toPlayerFontColor('#000000'),
      };
    }

    // 未开启防录屏：正常播放
    return { show: 'off', status: 1 };
  }

  private normalizeAlpha(alpha: number): number {
    if (Number.isNaN(alpha)) {
      return 1;
    }
    return Math.min(Math.max(alpha, 0.01), 1);
  }

  /**
   * 水印字号映射（与 player.js 内置 watermark defaultConfig 规则一致，PC 端）
   */
  private mapWatermarkFontSize(size?: unknown): number {
    switch (size) {
      case 'large':
        return 32;
      case 'middle':
        return 24;
      case 'small':
      default:
        return 16;
    }
  }
}

/** PC 播放器 parseColor 用 Number(color)，'#rrggbb' 会变成 NaN；传 0xrrggbb。 */
export function toPlayerFontColor(color?: string): string {
  const raw = String(color || '#000000').trim();
  const hexPrefixed = raw.match(/^0x([0-9a-fA-F]{6})$/i);
  if (hexPrefixed) {
    return `0x${hexPrefixed[1].toLowerCase()}`;
  }
  const matched = raw.match(/^#?([0-9a-fA-F]{6})$/);
  if (!matched) {
    return '0x000000';
  }
  return `0x${matched[1].toLowerCase()}`;
}

/** 播放器内部还会 /10 作为滚动秒数，这里传原始档位 60–340。 */
export function toPlayerSpeed(marqueeSpeed?: unknown): number {
  const n = Number(marqueeSpeed ?? 270);
  return Number.isFinite(n) && n > 0 ? n : 270;
}
