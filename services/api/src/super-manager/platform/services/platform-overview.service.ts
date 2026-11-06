import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { PlatformAccountService } from './platform-account.service';
import {
  PlatformAssetsQueryDto,
  PlatformRiskSignalsQueryDto,
} from '../dto/platform-query.dto';
import { AccountResourceSnapshot } from './platform-account.types';
import { HealthRuleSeverity } from './health-rule.types';
import { Material } from '../../../material/entity/material.entity';
import { ViewerToUser } from '../../../viewer/entity/viewer-to-user.entity';

import { RedisCache } from '../../../common/decorators/redisCache';
import { RedisLock, RedisLockAdvanced } from '../../../common/redis-lock';
import { SUPER_PLATFORM_DASHBOARD_LOCK } from '../../../common/redisStaticVal';
import { ONE_DAY } from 'src/common/utils';
import { Flow } from '../../../resource-check/entity/flow.entity';
import { getShanghaiCalendarMonthRange } from '../../../overview/overview-date.util';

export type PlanUsageMetricKey = 'storage' | 'monthlyFlow';

export interface PlanUsageMetric {
  key: PlanUsageMetricKey;
  title: string;
  valueBytes: number;
  tag: string;
}

function resolveLockScope(value: unknown): string {
  return typeof value === 'string' && value.trim() ? value : 'all';
}

function toPositiveInt(value: unknown, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return Math.floor(parsed);
}

@Injectable()
export class PlatformOverviewService {
  constructor(
    @InjectDataSource('default') private readonly defaultDataSource: DataSource,
    @InjectDataSource('polyv') private readonly polyvDataSource: DataSource,
    private readonly platformAccountService: PlatformAccountService,
  ) {}

  @RedisCache({
    ttl: ONE_DAY,
    prefix: 'super_platform_dashboard_v4',
  })
  @RedisLock({
    key: SUPER_PLATFORM_DASHBOARD_LOCK,
    ttl: 5 * 60,
    autoRenew: true,
    renewInterval: 60_000,
  })
  async getDashboard() {
    const { columnCreatedToday, customPageCreatedToday } =
      await this.getTodayCreatedSummary();
    const health = { good: 0, warn: 0, bad: 0 };
    let accountTotal = 0;
    let riskyCount = 0;
    let columnCount = 0;
    let customPageCount = 0;
    let videoCount = 0;
    const riskSignals: Array<{
      userid: string;
      company: string;
      health: HealthRuleSeverity;
      advice: string;
    }> = [];

    for await (const chunk of this.platformAccountService.streamAccountSnapshots()) {
      for (const item of chunk) {
        accountTotal += 1;
        columnCount += item.columnCount;
        customPageCount += item.customPageCount;
        videoCount += item.videoCount;
        if (item.health === HealthRuleSeverity.BAD) {
          health.bad += 1;
        } else if (item.health === HealthRuleSeverity.WARN) {
          health.warn += 1;
        } else {
          health.good += 1;
        }

        if (item.health !== HealthRuleSeverity.GOOD) {
          riskyCount += 1;
          if (riskSignals.length < 10) {
            riskSignals.push({
              userid: item.userid,
              company: item.company || item.owner || item.userid,
              health: item.health,
              advice: item.advice,
            });
          }
        }
      }
    }

    const todayContentCreated = columnCreatedToday + customPageCreatedToday;
    const platformColumnCount = await this.getPlatformColumnTotalCount();
    const { infoCollectionCount: viewerCount } =
      await this.getAssetExtendedSummary();

    const topCards = [
      {
        title: 'B端账号',
        value: String(accountTotal),
        subtitle: '正式/试用/内部账号',
      },
      {
        title: '素材库总用量',
        value: String(columnCount + customPageCount + videoCount),
        subtitle: '视频、图片、音频、文档',
      },
      {
        title: '今日内容创建',
        value: String(columnCreatedToday + customPageCreatedToday),
        subtitle: `专栏 ${columnCreatedToday} / 图文 ${customPageCreatedToday}`,
      },
      {
        title: '高风险资源',
        value: String(health.bad),
        subtitle: '容量或流量即将触顶',
      },
    ];

    const capabilityItems = [
      {
        title: '内容资产治理',
        value: String(todayContentCreated),
        label: '今日新增',
        linkText: '内容资产治理',
        linkTo: '/assets',
      },
      {
        title: '专栏列表',
        value: String(platformColumnCount),
        label: '有效内容',
        linkText: '专栏列表',
        linkTo: '/column',
      },
      {
        title: '图文二维码',
        value: String(customPageCount),
        label: '发布页',
        linkText: '图文二维码',
        linkTo: '/custom-page',
      },
      {
        title: '观众入口',
        value: String(viewerCount),
        label: '观众',
        linkText: '观众入口',
        linkTo: '/viewer',
      },
      {
        title: '资源健康',
        value: String(health.bad),
        label: '风险',
        linkText: '资源健康',
        linkTo: '/health',
      },
    ];

    const riskSignalCards = riskSignals.map((item) => ({
      title: `${item.company || item.userid} ${item.health === HealthRuleSeverity.BAD ? '高风险' : '需关注'}`,
      desc: item.advice,
    }));

    return {
      overviewIntro:
        '基于酷播云后台定位：视频/图文二维码制作、内容组织、二维码分发、用户采集、素材库与套餐权益。超管先看平台能力是否可用，再下钻到账号明细。',
      dataUpdatedAt: new Date().toISOString(),
      kpis: [
        {
          key: 'accountTotal',
          label: 'B端账号总数',
          value: accountTotal,
        },
        { key: 'riskAccounts', label: '风险账号数', value: riskyCount },
        {
          key: 'assetTotal',
          label: '内容资产总量',
          value: columnCount + customPageCount + videoCount,
        },
      ],
      topCards,
      capabilityItems,
      riskSignalCards,
      riskSignals,
      healthDistribution: {
        good: health.good,
        warn: health.warn,
        bad: health.bad,
      },
    };
  }

  @RedisCache({
    ttl: ONE_DAY,
    prefix: 'super_platform_risk_signals_v2',
    keys: ['page', 'pageSize'],
  })
  @RedisLock({
    key: 'super_platform_risk_signals_lock',
    ttl: 5 * 60,
    autoRenew: true,
    renewInterval: 60_000,
  })
  async getRiskSignals(query: PlatformRiskSignalsQueryDto) {
    const page = toPositiveInt(query.page, 1);
    const pageSize = toPositiveInt(query.pageSize, 20);
    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    const list: Array<{
      userid: string;
      company: string;
      health: HealthRuleSeverity;
      advice: string;
      storageUsagePercent: number | null;
      daysUntilExpire: number | null;
      isExpired: boolean;
    }> = [];
    let total = 0;

    for await (const chunk of this.platformAccountService.streamAccountSnapshots()) {
      for (const item of chunk) {
        if (item.health === HealthRuleSeverity.GOOD) {
          continue;
        }
        if (total >= start && total < end) {
          list.push({
            userid: item.userid,
            company: item.company || item.owner || item.userid,
            health: item.health,
            advice: item.advice,
            storageUsagePercent: item.storageUsagePercent,
            daysUntilExpire: item.daysUntilExpire,
            isExpired: item.isExpired,
          });
        }
        total += 1;
      }
    }

    return {
      dataUpdatedAt: new Date().toISOString(),
      page,
      pageSize,
      total,
      list,
    };
  }

  private async getTodayCreatedSummary(): Promise<{
    columnCreatedToday: number;
    customPageCreatedToday: number;
  }> {
    if (
      !this.defaultDataSource ||
      typeof this.defaultDataSource.createQueryBuilder !== 'function'
    ) {
      return { columnCreatedToday: 0, customPageCreatedToday: 0 };
    }

    const now = new Date();
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const readTodayCount = async (
      table: string,
      alias: string,
      timeField: string,
    ): Promise<number> => {
      try {
        const raw = await this.defaultDataSource
          .createQueryBuilder()
          .select('COUNT(1)', 'count')
          .from(table, alias)
          .where(
            `${alias}.${timeField} >= :start AND ${alias}.${timeField} < :end`,
            {
              start,
              end,
            },
          )
          .getRawOne<{ count?: string | number }>();
        return Number(raw?.count || 0);
      } catch {
        return 0;
      }
    };

    const [columnCreatedToday, customPageCreatedToday] = await Promise.all([
      readTodayCount('video_column', 'vc', 'created_at'),
      readTodayCount('custom_page', 'cp', 'ptime'),
    ]);

    return { columnCreatedToday, customPageCreatedToday };
  }

  @RedisCache({
    ttl: ONE_DAY,
    prefix: 'super_platform_health_v2',
  })
  @RedisLock({
    key: 'super_platform_health_lock',
    ttl: 5 * 60,
    autoRenew: true,
    renewInterval: 60_000,
  })
  async getHealth() {
    const distribution = { good: 0, warn: 0, bad: 0 };
    let storageHigh = 0;
    let expireSoon = 0;
    let tempPending = 0;
    const focusAccounts: Array<{
      userid: string;
      company: string;
      healthLevel: HealthRuleSeverity;
      advice: string;
      storageUsagePercent: number | null;
      daysUntilExpire: number | null;
    }> = [];

    for await (const chunk of this.platformAccountService.streamAccountSnapshots()) {
      for (const item of chunk) {
        if (item.health === HealthRuleSeverity.BAD) {
          distribution.bad += 1;
        } else if (item.health === HealthRuleSeverity.WARN) {
          distribution.warn += 1;
        } else {
          distribution.good += 1;
        }

        if ((item.storageUsagePercent ?? 0) >= 80) {
          storageHigh += 1;
        }
        if (item.daysUntilExpire !== null && item.daysUntilExpire <= 15) {
          expireSoon += 1;
        }
        if (item.triggeredRules.includes('temp-convert-fail-bad')) {
          tempPending += 1;
        }

        if (
          item.health !== HealthRuleSeverity.GOOD &&
          focusAccounts.length < 20
        ) {
          focusAccounts.push({
            userid: item.userid,
            company: item.company || '',
            healthLevel: item.health,
            advice: item.advice,
            storageUsagePercent: item.storageUsagePercent,
            daysUntilExpire: item.daysUntilExpire,
          });
        }
      }
    }

    return {
      dataUpdatedAt: new Date().toISOString(),
      miniKpis: [
        { key: 'storageHigh', label: '素材库容量 > 80%', count: storageHigh },
        { key: 'expireSoon', label: '流量/套餐将到期', count: expireSoon },
        { key: 'tempPending', label: '临时素材待转正', count: tempPending },
      ],
      distribution: {
        good: distribution.good,
        warn: distribution.warn,
        bad: distribution.bad,
      },
      focusAccounts,
    };
  }

  @RedisCache({
    ttl: ONE_DAY,
    prefix: 'super_platform_assets_v2',
    keys: ['userid'],
  })
  @RedisLockAdvanced({
    keyBuilder: (args) =>
      `super_platform_assets_lock:${resolveLockScope(args.userid)}`,
    ttl: 5 * 60,
    autoRenew: true,
    renewInterval: 60_000,
  })
  async getAssets(query: PlatformAssetsQueryDto) {
    if (query.userid) {
      const snapshots = await this.getSnapshotsByQuery(query.userid);
      const totals = {
        ...this.sumAssets(snapshots),
        columnCount: await this.getPlatformColumnTotalCount(query.userid),
      };
      const extendedSummary = await this.getAssetExtendedSummary([
        query.userid,
      ]);
      const topAccounts = [...snapshots]
        .sort((a, b) => (b.videoCount || 0) - (a.videoCount || 0))
        .slice(0, 20)
        .map((item) => ({
          userid: item.userid,
          company: item.company || '',
          columnCount: item.columnCount,
          customPageCount: item.customPageCount,
          videoCount: item.videoCount,
          totalAssets:
            item.columnCount + item.customPageCount + item.videoCount,
        }));

      return {
        dataUpdatedAt: new Date().toISOString(),
        summary: {
          ...totals,
          materialCount: extendedSummary.materialCount,
          infoCollectionCount: extendedSummary.infoCollectionCount,
        },
        topAccounts,
      };
    }

    let accountCount = 0;
    let customPageCount = 0;
    let videoCount = 0;
    let topCandidates: AccountResourceSnapshot[] = [];
    for await (const chunk of this.platformAccountService.streamAccountSnapshots()) {
      for (const item of chunk) {
        accountCount += 1;
        customPageCount += item.customPageCount;
        videoCount += item.videoCount;
      }

      topCandidates = [...topCandidates, ...chunk]
        .sort((a, b) => (b.videoCount || 0) - (a.videoCount || 0))
        .slice(0, 20);
    }

    const columnCount = await this.getPlatformColumnTotalCount();
    const topAccounts = topCandidates.map((item) => ({
      userid: item.userid,
      company: item.company || '',
      columnCount: item.columnCount,
      customPageCount: item.customPageCount,
      videoCount: item.videoCount,
      totalAssets: item.columnCount + item.customPageCount + item.videoCount,
    }));
    const extendedSummary = await this.getAssetExtendedSummary();

    return {
      dataUpdatedAt: new Date().toISOString(),
      summary: {
        accountCount,
        columnCount,
        customPageCount,
        videoCount,
        materialCount: extendedSummary.materialCount,
        infoCollectionCount: extendedSummary.infoCollectionCount,
        totalAssets: columnCount + customPageCount + videoCount,
      },
      topAccounts,
    };
  }

  /**
   * 与超管专栏列表（VideoColumnService.findAll）一致：统计 video_column 行数。
   * 不按 B 端账号快照中的 classify 聚合，避免漏计无 classify 或账号未纳入快照的专栏。
   */
  private async getPlatformColumnTotalCount(userId?: string): Promise<number> {
    if (
      !this.defaultDataSource ||
      typeof this.defaultDataSource.createQueryBuilder !== 'function'
    ) {
      return 0;
    }

    const normalizedUserId = userId?.trim();
    try {
      const qb = this.defaultDataSource
        .createQueryBuilder()
        .select('COUNT(1)', 'count')
        .from('video_column', 'videoColumn');

      if (normalizedUserId) {
        qb.leftJoin(
          'classify',
          'classify',
          'classify.classifyId = videoColumn.columnId',
        )
          .leftJoin('user', 'user', 'user.userId = classify.userId')
          .where('user.userId = :userId', { userId: normalizedUserId });
      }

      const raw = await qb.getRawOne<{ count?: string | number }>();
      return Number(raw?.count || 0);
    } catch {
      return 0;
    }
  }

  private async getAssetExtendedSummary(userIds?: string[]): Promise<{
    materialCount: number;
    infoCollectionCount: number;
  }> {
    const normalizedUserIds = Array.from(
      new Set((userIds ?? []).map((item) => item?.trim()).filter(Boolean)),
    );
    if (userIds && normalizedUserIds.length === 0) {
      return { materialCount: 0, infoCollectionCount: 0 };
    }

    const materialQb = this.polyvDataSource
      .getRepository(Material)
      .createQueryBuilder('material')
      .select('COUNT(1)', 'count')
      .where('material.status != :deletedStatus', { deletedStatus: 'deleted' });
    const viewerQb = this.defaultDataSource
      .getRepository(ViewerToUser)
      .createQueryBuilder('viewer_to_user')
      .select('COUNT(1)', 'count');
    if (normalizedUserIds.length > 0) {
      materialQb.andWhere('material.userid IN (:...userIds)', {
        userIds: normalizedUserIds,
      });
      viewerQb.andWhere('viewer_to_user.userId IN (:...userIds)', {
        userIds: normalizedUserIds,
      });
    }

    const [materialRaw, viewerRaw] = await Promise.all([
      materialQb.getRawOne<{ count?: string | number }>(),
      viewerQb.getRawOne<{ count?: string | number }>(),
    ]);

    return {
      materialCount: Number(materialRaw?.count || 0),
      infoCollectionCount: Number(viewerRaw?.count || 0),
    };
  }

  @RedisCache({
    ttl: ONE_DAY,
    prefix: 'super_platform_plan_usage_v4',
  })
  @RedisLockAdvanced({
    keyBuilder: (args) =>
      `super_platform_plan_usage_lock:${resolveLockScope(args.userid)}`,
    ttl: 5 * 60,
    autoRenew: true,
    renewInterval: 60_000,
  })
  async getPlanUsage(userid?: string) {
    let accountCount = 0;
    let storageUsedTotal = 0;
    let storageLimitTotal = 0;
    let trafficUsedTotal = 0;
    let trafficLimitTotal = 0;

    const emitRow = (item: AccountResourceSnapshot) => {
      accountCount += 1;
      storageUsedTotal += Number(item.storageUsed || 0);
      storageLimitTotal += Number(item.storageLimit || 0);
      trafficUsedTotal += Number(item.trafficUsed || 0);
      trafficLimitTotal += Number(item.trafficLimit || 0);
    };

    if (userid) {
      const snapshots = await this.getSnapshotsByQuery(userid);
      snapshots.forEach(emitRow);
    } else {
      for await (const chunk of this.platformAccountService.streamAccountSnapshots()) {
        chunk.forEach(emitRow);
      }
    }

    const monthlyPlaybackFlowBytes =
      await this.getPlatformMonthlyPlaybackFlowBytes();

    const metrics: PlanUsageMetric[] = [
      {
        key: 'storage',
        title: '素材库容量',
        valueBytes: storageUsedTotal,
        tag: '全平台',
      },
      {
        key: 'monthlyFlow',
        title: '视频播放流量',
        valueBytes: monthlyPlaybackFlowBytes,
        tag: '本月',
      },
    ];

    return {
      dataUpdatedAt: new Date().toISOString(),
      summary: {
        accountCount,
        storageUsed: storageUsedTotal,
        storageLimit: storageLimitTotal,
        trafficUsed: trafficUsedTotal,
        trafficLimit: trafficLimitTotal,
        storageCapacityBytes: storageUsedTotal,
        monthlyPlaybackFlowBytes,
      },
      metrics,
    };
  }

  /**
   * 全平台本月视频播放流量（flow.flowsize 按月汇总，自然月按 Asia/Shanghai，含月初至今日）
   */
  private async getPlatformMonthlyPlaybackFlowBytes(): Promise<number> {
    const { startDate, endDate } = getShanghaiCalendarMonthRange();
    const result = await this.polyvDataSource
      .getRepository(Flow)
      .createQueryBuilder('flow')
      .select('SUM(flow.flowsize)', 'sumFlow')
      .where('flow.indate >= :startDate', { startDate })
      .andWhere('flow.indate <= :endDate', { endDate })
      .getRawOne<{ sumFlow?: string | number | null }>();

    return Number(result?.sumFlow || 0);
  }

  private async getSnapshotsByQuery(
    userid?: string,
  ): Promise<AccountResourceSnapshot[]> {
    if (userid) {
      const map = await this.platformAccountService.getBatchAccountSnapshots([
        userid,
      ]);
      const snapshot = map.get(userid);
      return snapshot ? [snapshot] : [];
    }
    const snapshots: AccountResourceSnapshot[] = [];
    for await (const chunk of this.platformAccountService.streamAccountSnapshots()) {
      snapshots.push(...chunk);
    }
    return snapshots;
  }

  private sumAssets(snapshots: AccountResourceSnapshot[]) {
    const columnCount = snapshots.reduce(
      (sum, item) => sum + item.columnCount,
      0,
    );
    const customPageCount = snapshots.reduce(
      (sum, item) => sum + item.customPageCount,
      0,
    );
    const videoCount = snapshots.reduce(
      (sum, item) => sum + item.videoCount,
      0,
    );
    return {
      accountCount: snapshots.length,
      columnCount,
      customPageCount,
      videoCount,
      totalAssets: columnCount + customPageCount + videoCount,
    };
  }
}
