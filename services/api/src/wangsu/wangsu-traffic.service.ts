import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { gunzip } from 'zlib';
import { promisify } from 'util';
import {
  getDirFlowBandwidth,
  getReportLogDownloadLinks,
} from './wangsu-aksk.client';
import { FlowManager } from '../resource-check/flow-manager.service';
import { AvailableTraffic } from '../user/entity/available-traffic.entity';
import config from '../config';
import { outputLogger } from '../common/initLogger';

const gunzipAsync = promisify(gunzip);
/** 批量查本库用户时的分片大小（与 global-live-server 一致） */
const LOCAL_USER_ID_CHUNK = 200;

export type VodLogPlayType = 'mp4' | 'm3u8';

/**
 * 点播 CDN 流量：
 * - 被动：网宿日志推送回调（无需 AK/SK）
 * - 主动：定时/手动从网宿 Open API 拉取访问日志（需 wangsuConfig.accessKey/secretKey）
 *
 * 网宿账号与 Kingsway 共用同一 CDN 域名时，写流量前必须用本库 available_traffic
 * 过滤，只统计墨西哥/QRVeo 用户，避免把另一产品的 userId 写入 flow。
 */
@Injectable()
export class WangsuTrafficService {
  constructor(
    private readonly flowManager: FlowManager,
    @InjectRepository(AvailableTraffic, 'polyv')
    private readonly availableTrafficRepository: Repository<AvailableTraffic>,
  ) {}

  /**
   * 从网宿日志下载链接拉取昨日日志，解析 URL 中的 userId 并累加流量。
   * 参考 global-live-server TrafficConsumer.getUserSet。
   */
  async syncTrafficFromAccessLogs(
    playType: VodLogPlayType,
  ): Promise<{ userCount: number }> {
    const domain = config.wangsuConfig.vodDomains[playType];
    if (!domain || !config.wangsuConfig.accessKey) {
      outputLogger.info({
        type: 'WangsuTrafficSyncSkip',
        reason: 'wangsu not configured',
        playType,
      });
      return { userCount: 0 };
    }

    const report = await getReportLogDownloadLinks(domain);
    const files = report.logs?.[0]?.files ?? [];
    const userFlowMap = new Map<string, number>();

    for (const file of files) {
      const logText = await this.downloadLogFile(file.logUrl);
      if (!logText) {
        continue;
      }
      this.parseLogTextIntoFlowMap(logText, userFlowMap);
    }

    return this.applyUserFlowMap(userFlowMap, 'WangsuTrafficSyncDone', {
      playType,
    });
  }

  /**
   * 按目录从网宿拉取流量明细（字节），写入 flow 表。
   */
  async syncTrafficByDirFlow(userIds: string[]): Promise<void> {
    if (!userIds.length || !config.wangsuConfig.accessKey) {
      return;
    }
    const localUserIds = await this.filterLocalUserIds(userIds);
    if (!localUserIds.size) {
      return;
    }
    const domains = [
      config.wangsuConfig.vodDomains.mp4,
      config.wangsuConfig.vodDomains.m3u8,
    ].filter(Boolean);

    const today = new Date();
    const localIdList = Array.from(localUserIds);
    for (const domain of domains) {
      const res = await getDirFlowBandwidth({
        domain,
        dirs: localIdList.map((id) => `/${id}/`),
      });
      const details = res.data?.[0]?.details ?? [];
      for (const detail of details) {
        const userId = this.extractUserIdFromDir(detail.dir);
        if (!userId || !localUserIds.has(userId)) {
          continue;
        }
        const bytes = Math.round(parseFloat(detail.dirTotalFlow) || 0);
        if (bytes <= 0) {
          continue;
        }
        await this.flowManager.incrementDailyFlow(userId, bytes, today);
        await this.incrementConsumptionFlow(userId, bytes);
      }
    }
  }

  /**
   * 网宿访问日志推送回调：解析日志文本中的 URL，按 userId 累加流量。
   */
  async handleVodLogPush(body: string): Promise<{ userCount: number }> {
    if (!body?.trim()) {
      return { userCount: 0 };
    }

    const userFlowMap = new Map<string, number>();
    this.parseLogTextIntoFlowMap(body, userFlowMap);

    return this.applyUserFlowMap(userFlowMap, 'WangsuVodLogCallback');
  }

  /**
   * 仅对本库 available_traffic 中存在的用户写流量（排除共用网宿账号下的其它产品用户）。
   */
  private async applyUserFlowMap(
    userFlowMap: Map<string, number>,
    logType: string,
    extraLog: Record<string, unknown> = {},
  ): Promise<{ userCount: number }> {
    const localUserIds = await this.filterLocalUserIds(
      Array.from(userFlowMap.keys()),
    );
    const today = new Date();
    let userCount = 0;
    for (const [userId, bytes] of userFlowMap.entries()) {
      if (!localUserIds.has(userId)) {
        continue;
      }
      await this.flowManager.incrementDailyFlow(userId, bytes, today);
      await this.incrementConsumptionFlow(userId, bytes);
      userCount += 1;
    }

    outputLogger.info({
      type: logType,
      ...extraLog,
      parsedUserCount: userFlowMap.size,
      userCount,
      skippedOtherProduct: userFlowMap.size - userCount,
    });

    return { userCount };
  }

  /**
   * 批量查询本库套餐用户，只保留存在于 available_traffic 且未删除的 userid。
   */
  async filterLocalUserIds(userIds: string[]): Promise<Set<string>> {
    const unique = [
      ...new Set(userIds.filter((id) => this.isValidTrafficUserId(id))),
    ];
    if (!unique.length) {
      return new Set();
    }
    const local = new Set<string>();
    for (let i = 0; i < unique.length; i += LOCAL_USER_ID_CHUNK) {
      const chunk = unique.slice(i, i + LOCAL_USER_ID_CHUNK);
      const rows = await this.availableTrafficRepository.find({
        where: { userid: In(chunk), del: 0 },
        select: ['userid'],
      });
      for (const row of rows) {
        if (row.userid) {
          local.add(row.userid);
        }
      }
    }
    return local;
  }

  private async downloadLogFile(logUrl: string): Promise<string | null> {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetch(logUrl);
        if (!response.ok) {
          continue;
        }
        const buffer = Buffer.from(await response.arrayBuffer());
        const decompressed = await gunzipAsync(buffer);
        return decompressed.toString('utf-8');
      } catch (error) {
        outputLogger.error({
          type: 'WangsuLogDownloadFailed',
          logUrl,
          error: error as Error,
        });
      }
    }
    return null;
  }

  private parseLogTextIntoFlowMap(
    logText: string,
    userFlowMap: Map<string, number>,
  ): void {
    const domains = [
      config.wangsuConfig.vodDomains.mp4,
      config.wangsuConfig.vodDomains.m3u8,
      config.wangsuConfig.vodDomains.static,
    ].filter(Boolean) as string[];

    const lines = logText.split('\n');
    for (const line of lines) {
      const urlMatch = line.match(/https?:\/\/[^\s"']+/);
      if (!urlMatch) {
        continue;
      }
      const url = urlMatch[0];
      if (domains.length > 0 && !domains.some((d) => url.includes(d))) {
        continue;
      }
      const userId = this.extractUserIdFromUrl(url);
      if (!userId) {
        continue;
      }
      const bytes = this.estimateBytesFromLogLine(line);
      userFlowMap.set(userId, (userFlowMap.get(userId) ?? 0) + bytes);
    }
  }

  private estimateBytesFromLogLine(line: string): number {
    const afterQuote = line.split('"').pop() ?? line;
    const numbers = afterQuote.match(/\d+/g);
    if (numbers && numbers.length >= 2) {
      const bytes = parseInt(numbers[numbers.length - 1], 10);
      if (bytes > 0) {
        return bytes;
      }
    }
    return 64 * 1024;
  }

  extractUserIdFromUrl(url: string): string | null {
    try {
      const pathname = new URL(url).pathname;
      const parts = pathname.split('/').filter(Boolean);
      const idx = config.wangsuConfig.userIdPathIndex;
      const userId = parts[idx];
      if (!this.isValidTrafficUserId(userId)) {
        return null;
      }
      return userId;
    } catch {
      return null;
    }
  }

  /**
   * flow.userid 为 varchar(20)；网宿日志里路径段可能是封面图文件名（如 thumb-xxx.jpg），须过滤。
   * Kingsway 用户 ID 为路径首段，形如 p7db5b91c3 / k1aa93ba48。
   */
  isValidTrafficUserId(userId: string | undefined): userId is string {
    if (!userId || userId.length < 4 || userId.length > 20) {
      return false;
    }
    // 含扩展名的路径段（.mp4 / .jpg / .m3u8 等）不是 userId
    if (userId.includes('.')) {
      return false;
    }
    return /^[a-zA-Z0-9_-]+$/.test(userId);
  }

  private extractUserIdFromDir(dir: string): string | null {
    const parts = dir.split('/').filter(Boolean);
    const userId = parts[0];
    if (!this.isValidTrafficUserId(userId)) {
      return null;
    }
    return userId;
  }

  private async incrementConsumptionFlow(
    userId: string,
    bytes: number,
  ): Promise<void> {
    const row = await this.availableTrafficRepository.findOne({
      where: { userid: userId, del: 0 },
    });
    if (!row) {
      return;
    }
    await this.availableTrafficRepository.increment(
      { id: row.id },
      'consumptionflow',
      bytes,
    );
  }
}
