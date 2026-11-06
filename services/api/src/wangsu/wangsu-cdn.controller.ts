import { Controller, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { portResult } from '../common/common';
import { WangsuTrafficService } from './wangsu-traffic.service';
import { outputLogger } from '../common/initLogger';

/**
 * 网宿 CDN：被动日志回调 + 主动拉取流量同步。
 */
@ApiTags('cdn相关接口')
@Controller('cdn')
export class WangsuCdnController {
  constructor(private readonly wangsuTrafficService: WangsuTrafficService) {}

  @ApiOperation({
    summary: '网宿点播访问日志回调',
    description:
      '在网宿控制台配置日志推送地址。网宿 POST 原始日志文本，服务端解析 URL 并累加用户流量（无需 AK/SK）。',
  })
  @Post('/wangsu/vod/log/callback')
  async vodLogCallback(@Req() req: Request) {
    const rawBody: unknown = req.body;
    const text = Buffer.isBuffer(rawBody)
      ? rawBody.toString('utf-8')
      : typeof rawBody === 'string'
        ? rawBody
        : '';
    outputLogger.info({
      type: 'WangsuVodLogCallback',
      bytes: text.length,
    });
    const result = await this.wangsuTrafficService.handleVodLogPush(
      text.trim(),
    );
    return portResult.success('', result);
  }

  @ApiOperation({
    summary: '手动触发网宿点播日志流量同步（mp4 + m3u8）',
    description:
      '通过网宿 Open API 拉取昨日访问日志并累加流量，需配置 WANGSU_ACCESS_KEY / WANGSU_SECRET_KEY。',
  })
  @Post('/wangsu/vod/flow/sync')
  async syncVodFlow() {
    const mp4 =
      await this.wangsuTrafficService.syncTrafficFromAccessLogs('mp4');
    const m3u8 =
      await this.wangsuTrafficService.syncTrafficFromAccessLogs('m3u8');
    return portResult.success('同步完成', {
      mp4UserCount: mp4.userCount,
      m3u8UserCount: m3u8.userCount,
    });
  }
}
