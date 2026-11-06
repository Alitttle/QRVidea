import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, SelectQueryBuilder } from 'typeorm';
import { Readable } from 'stream';
import { PlatformAccountSnapshotQueryDto } from '../dto/platform-account.dto';
import { User } from '../../../user/entity/user.entity';
import { Classify } from '../../../video/entity/video_setting.entity';
import { CustomPage } from '../../../custom-page/entity/custom-page.entity';
import { VideoPoolEntityFactory } from '../../../video/entity/video_pool.entity';
import { SpaceStat } from '../../../resource-check/entity/space-stat.entity';
import { AvailableTraffic } from '../../../user/entity/available-traffic.entity';
import { HealthRuleEngine } from './health-rule.engine';
import { HealthRuleSeverity } from './health-rule.types';
import {
  AccountResourceSnapshot,
  PlatformAccountHealthCounts,
  PlatformAccountSnapshotPageResult,
} from './platform-account.types';

export interface AccountBaseRawRow {
  userid: string;
  company: string | null;
  ownerName: string | null;
  packagetypeid: number | string | null;
  planName: string | null;
  usedspace: number | string | null;
  space: number | string | null;
  planSpaceLimit: number | string | null;
  usedflow: number | string | null;
  flowsize: number | string | null;
  planFlowLimit: number | string | null;
  expirationtime: Date | string | null;
  validtime: Date | string | null;
}

export interface AvailableTrafficSnapshotRow {
  space: number | null;
  flow: number | null;
  expirationtime: Date | string | null;
}

const FREE_PACKAGE_TYPE_ID = 49;
const DAY_MS = 24 * 60 * 60 * 1000;
const GB_IN_BYTES = 1024 * 1024 * 1024;
const CUPLAYER_UNION_ID_IN_CHUNK_SIZE = 500;

@Injectable()
export class PlatformAccountService {
  // 预留人工黑名单钩子，后续可对接配置中心
  private readonly accountBlacklist: string[] = [];

  constructor(
    @InjectDataSource('polyv') private readonly polyvDataSource: DataSource,
    @InjectDataSource('default')
    private readonly cuplayerDataSource: DataSource,
    private readonly healthRuleEngine: HealthRuleEngine,
  ) {}

  async listAccounts(
    query: PlatformAccountSnapshotQueryDto,
  ): Promise<PlatformAccountSnapshotPageResult> {
    const page = toPositiveInt(query.page, 1);
    const pageSize = toPositiveInt(query.pageSize, 20);
    const now = new Date();
    const cuplayerQb = this.buildCuplayerUserScopeQuery();
    const total = await cuplayerQb.getCount();
    const cuplayerUserRows = await cuplayerQb
      .clone()
      .select('cu.userId', 'userId')
      .orderBy('cu.lastModified', 'DESC')
      .addOrderBy('cu.userId', 'ASC')
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .getRawMany<{ userId: string }>();
    const cuplayerUserIds = cuplayerUserRows
      .map((row) => row.userId?.trim())
      .filter(Boolean);
    const rows = await this.fetchCcUserSnapshotRowsForCuplayerUserIds(
      cuplayerUserIds,
      query,
    );
    const list = await this.buildSnapshotsFromRows(rows, now);

    return {
      page,
      pageSize,
      total,
      list,
    };
  }

  async getBEndAccountSnapshots(
    query: PlatformAccountSnapshotQueryDto,
  ): Promise<PlatformAccountSnapshotPageResult> {
    return this.listAccounts(query);
  }

  async *streamAccountSnapshots(
    query: PlatformAccountSnapshotQueryDto = {},
    batchSize = 1000,
  ): AsyncGenerator<AccountResourceSnapshot[]> {
    const normalizedBatchSize = toPositiveInt(batchSize, 1000);

    // 主循环数据源是墨西哥 user 表，userId 即账号 id
    for await (const cuplayerUserIds of this.iterCuplayerUserIdBatches(
      normalizedBatchSize,
    )) {
      const rows = await this.fetchCcUserSnapshotRowsForCuplayerUserIds(
        cuplayerUserIds,
        query,
      );
      if (rows.length === 0) {
        continue;
      }
      yield await this.buildSnapshotsFromRows(rows, new Date());
    }
  }

  async getAccountSnapshotsByUserIds(
    userIds: string[],
  ): Promise<Map<string, AccountResourceSnapshot>> {
    return this.getBatchAccountSnapshots(userIds);
  }

  async getBatchAccountSnapshots(
    userIds: string[],
  ): Promise<Map<string, AccountResourceSnapshot>> {
    const normalizedUserIds = Array.from(
      new Set((userIds ?? []).map((userId) => userId?.trim()).filter(Boolean)),
    );
    if (normalizedUserIds.length === 0) {
      return new Map<string, AccountResourceSnapshot>();
    }

    const rows = await this.fetchCcUserSnapshotRowsByVodUserIds(
      normalizedUserIds,
      {},
    );
    const snapshots = await this.buildSnapshotsFromRows(rows, new Date());

    return snapshots.reduce((acc, snapshot) => {
      acc.set(snapshot.userid, snapshot);
      return acc;
    }, new Map<string, AccountResourceSnapshot>());
  }

  aggregateHealthCounts(
    snapshots: Iterable<AccountResourceSnapshot>,
  ): PlatformAccountHealthCounts {
    const counts: PlatformAccountHealthCounts = {
      good: 0,
      warn: 0,
      bad: 0,
      total: 0,
    };
    for (const snapshot of snapshots) {
      if (snapshot.health === HealthRuleSeverity.BAD) {
        counts.bad += 1;
      } else if (snapshot.health === HealthRuleSeverity.WARN) {
        counts.warn += 1;
      } else {
        counts.good += 1;
      }
      counts.total += 1;
    }
    return counts;
  }

  private async buildSnapshotsFromRows(
    rows: AccountBaseRawRow[],
    now: Date,
  ): Promise<AccountResourceSnapshot[]> {
    const userIds = rows.map((row) => row.userid).filter(Boolean);
    if (userIds.length === 0) {
      return [];
    }
    const [
      columnCountMap,
      customPageCountMap,
      videoCountMap,
      spaceStatUsageMap,
      availableTrafficMap,
    ] = await Promise.all([
      this.queryColumnCountsByUserIds(userIds),
      this.queryCustomPageCountsByUserIds(userIds),
      this.queryVideoCountsByUserIds(userIds),
      this.querySpaceStatUsageByUserIds(userIds),
      this.queryAvailableTrafficByUserIds(userIds),
    ]);

    return rows.map((row) =>
      mapPlatformAccountSnapshotRow(row, {
        now,
        healthRuleEngine: this.healthRuleEngine,
        columnCount: columnCountMap.get(row.userid) ?? 0,
        customPageCount: customPageCountMap.get(row.userid) ?? 0,
        videoCount: videoCountMap.get(row.userid) ?? 0,
        spaceStatUsage: spaceStatUsageMap.get(row.userid) ?? null,
        availableTraffic: availableTrafficMap.get(row.userid) ?? null,
      }),
    );
  }

  private buildSnapshotSelect(qb: SelectQueryBuilder<User>) {
    return qb.select([
      'u.userId AS userid',
      'u.company AS company',
      'u.name AS ownerName',
      'u.packagetypeId AS packagetypeid',
      'NULL AS usedspace',
      'NULL AS space',
      'NULL AS usedflow',
      'NULL AS flowsize',
      'NULL AS expirationtime',
      'NULL AS validtime',
      'NULL AS planName',
      'NULL AS planSpaceLimit',
      'NULL AS planFlowLimit',
    ]);
  }

  /** 统计范围：酷播库 user（unionid = userId） */
  private buildCuplayerUserScopeQuery(): SelectQueryBuilder<User> {
    return this.cuplayerDataSource
      .getRepository(User)
      .createQueryBuilder('cu')
      .where(
        "(cu.email IS NULL OR cu.email NOT LIKE 'polyv-default-%@polyv.net')",
      )
      .andWhere(
        "(cu.name IS NULL OR cu.name <> :trialUserName)",
        { trialUserName: '免注册试用用户' },
      )
      .andWhere(
        "(cu.company IS NULL OR cu.company <> :trialUserName)",
        { trialUserName: '免注册试用用户' },
      );
  }

  /** 按批流式读取酷播库 user.userId（与 union_user.unionid 同值，但不查 union_user 表） */
  private async *iterCuplayerUserIdBatches(
    batchSize: number,
  ): AsyncGenerator<string[]> {
    const stream = (await this.buildCuplayerUserScopeQuery()
      .select('cu.userId', 'userId')
      .orderBy('cu.lastModified', 'DESC')
      .addOrderBy('cu.userId', 'ASC')
      .stream()) as Readable;

    let batch: string[] = [];
    const queue: Array<{ userId?: string }> = [];
    let ended = false;
    let streamError: unknown = null;
    let wakeUp: (() => void) | null = null;

    const notify = () => {
      if (wakeUp) {
        wakeUp();
        wakeUp = null;
      }
    };

    stream.on('data', (row: { userId?: string }) => {
      queue.push(row);
      notify();
    });
    stream.on('end', () => {
      ended = true;
      notify();
    });
    stream.on('error', (error: unknown) => {
      streamError = error;
      ended = true;
      notify();
    });

    while (!ended || queue.length > 0) {
      if (queue.length === 0) {
        await new Promise<void>((resolve) => {
          wakeUp = resolve;
        });
        continue;
      }

      while (queue.length > 0 && batch.length < batchSize) {
        const row = queue.shift();
        const userId = row?.userId?.trim();
        if (userId) {
          batch.push(userId);
        }
      }

      if (batch.length < batchSize && !ended) {
        continue;
      }

      yield batch;
      batch = [];
    }

    if (streamError) {
      const message =
        streamError instanceof globalThis.Error
          ? streamError.message
          : JSON.stringify(streamError);
      throw new Error(`iterCuplayerUserIdBatches failed: ${message}`);
    }
  }

  /** 从墨西哥 user 读取账号字段。用量另查 available_traffic / space_stat。 */
  private async fetchCcUserSnapshotRowsForCuplayerUserIds(
    cuplayerUserIds: string[],
    query: PlatformAccountSnapshotQueryDto,
  ): Promise<AccountBaseRawRow[]> {
    const vodUserIds =
      await this.resolveVodUserIdsByCuplayerUserIds(cuplayerUserIds);
    return this.fetchCcUserSnapshotRowsByVodUserIds(vodUserIds, query);
  }

  /** 墨西哥 userId 即账号 id，不再查 union_user。 */
  private resolveVodUserIdsByCuplayerUserIds(
    cuplayerUserIds: string[],
  ): Promise<string[]> {
    return Promise.resolve(
      Array.from(
        new Set(cuplayerUserIds.map((id) => id?.trim()).filter(Boolean)),
      ),
    );
  }

  private async fetchCcUserSnapshotRowsByVodUserIds(
    vodUserIds: string[],
    query: PlatformAccountSnapshotQueryDto,
  ): Promise<AccountBaseRawRow[]> {
    const normalizedVodUserIds = Array.from(
      new Set(vodUserIds.map((id) => id?.trim()).filter(Boolean)),
    );
    if (normalizedVodUserIds.length === 0) {
      return [];
    }

    const rows: AccountBaseRawRow[] = [];
    for (const chunk of chunkStrings(
      normalizedVodUserIds,
      CUPLAYER_UNION_ID_IN_CHUNK_SIZE,
    )) {
      const qb = this.buildCcUserSnapshotQuery(query, chunk);
      const chunkRows = await this.buildSnapshotSelect(qb)
        .orderBy('u.lastModified', 'DESC')
        .addOrderBy('u.userId', 'ASC')
        .getRawMany<AccountBaseRawRow>();
      rows.push(...chunkRows);
    }

    return rows;
  }

  /** 从墨西哥 user 读取账号与套餐字段。用量由 available_traffic / space_stat 另查。 */
  private buildCcUserSnapshotQuery(
    query: PlatformAccountSnapshotQueryDto,
    vodUserIds: string[],
  ): SelectQueryBuilder<User> {
    const qb = this.cuplayerDataSource
      .getRepository(User)
      .createQueryBuilder('u')
      .where('u.userId IN (:...vodUserIds)', { vodUserIds })
      .andWhere(
        '(u.packagetypeId IS NULL OR u.packagetypeId != :freePackageTypeId)',
        {
          freePackageTypeId: FREE_PACKAGE_TYPE_ID,
        },
      );

    if (this.accountBlacklist.length > 0) {
      qb.andWhere('u.userId NOT IN (:...blacklist)', {
        blacklist: this.accountBlacklist,
      });
    }

    if (query.keyword?.trim()) {
      qb.andWhere(
        '(u.userId LIKE :keyword OR u.company LIKE :keyword OR u.name LIKE :keyword)',
        {
          keyword: `%${query.keyword.trim()}%`,
        },
      );
    }

    if (query.planType !== undefined) {
      qb.andWhere('u.packagetypeId = :planType', { planType: query.planType });
    }

    return qb;
  }

  private async queryColumnCountsByUserIds(
    userIds: string[],
  ): Promise<Map<string, number>> {
    const rows = await this.cuplayerDataSource
      .getRepository(Classify)
      .createQueryBuilder('classify')
      .select('classify.userId', 'userid')
      .addSelect('COUNT(1)', 'count')
      .where('classify.classifyType = :classifyType', {
        classifyType: 'column',
      })
      .andWhere('classify.userId IN (:...userIds)', { userIds })
      .groupBy('classify.userId')
      .getRawMany<{ userid: string; count: string }>();

    return this.toCountMap(rows);
  }

  private async queryCustomPageCountsByUserIds(
    userIds: string[],
  ): Promise<Map<string, number>> {
    const rows = await this.polyvDataSource
      .getRepository(CustomPage)
      .createQueryBuilder('customPage')
      .select('customPage.userid', 'userid')
      .addSelect('COUNT(1)', 'count')
      .where('customPage.userid IN (:...userIds)', { userIds })
      .groupBy('customPage.userid')
      .getRawMany<{ userid: string; count: string }>();

    return this.toCountMap(rows);
  }

  private async querySpaceStatUsageByUserIds(
    userIds: string[],
  ): Promise<Map<string, number>> {
    const rows = await this.polyvDataSource
      .getRepository(SpaceStat)
      .createQueryBuilder('spaceStat')
      .select('spaceStat.userid', 'userid')
      .addSelect('SUM(spaceStat.diskspace)', 'diskspace')
      .where('spaceStat.userid IN (:...userIds)', { userIds })
      .groupBy('spaceStat.userid')
      .getRawMany<{ userid: string; diskspace: string }>();

    const map = new Map<string, number>();
    for (const row of rows) {
      map.set(row.userid, Number(row.diskspace) || 0);
    }
    return map;
  }

  private async queryAvailableTrafficByUserIds(
    userIds: string[],
  ): Promise<Map<string, AvailableTrafficSnapshotRow>> {
    const rows = await this.polyvDataSource
      .getRepository(AvailableTraffic)
      .createQueryBuilder('availableTraffic')
      .where('availableTraffic.userid IN (:...userIds)', { userIds })
      .andWhere('availableTraffic.del = 0')
      .orderBy('availableTraffic.datetime', 'DESC')
      .addOrderBy('availableTraffic.id', 'DESC')
      .getMany();

    const map = new Map<string, AvailableTrafficSnapshotRow>();
    for (const row of rows) {
      if (!row.userid || map.has(row.userid)) {
        continue;
      }
      map.set(row.userid, {
        space: row.space ?? null,
        flow: row.flow ?? null,
        expirationtime: row.expirationtime ?? null,
      });
    }
    return map;
  }

  private async queryVideoCountsByUserIds(
    userIds: string[],
  ): Promise<Map<string, number>> {
    const userIdsByShard = new Map<string, string[]>();
    for (const userId of userIds) {
      const shard = userId?.charAt(0)?.toLowerCase();
      if (!/^[0-9a-z]$/.test(shard)) {
        continue;
      }
      const grouped = userIdsByShard.get(shard) ?? [];
      grouped.push(userId);
      userIdsByShard.set(shard, grouped);
    }

    const maps = await Promise.all(
      Array.from(userIdsByShard.values()).map(async (bucketUserIds) => {
        const sampleUserId = bucketUserIds[0];
        const rows = await VideoPoolEntityFactory.getRepository(sampleUserId)
          .createQueryBuilder('video')
          .select('video.userid', 'userid')
          .addSelect('COUNT(1)', 'count')
          .where('video.userid IN (:...userIds)', { userIds: bucketUserIds })
          .andWhere('COALESCE(video.status, 0) != :deletedStatus', {
            deletedStatus: -1,
          })
          .groupBy('video.userid')
          .getRawMany<{ userid: string; count: string }>();

        return this.toCountMap(rows);
      }),
    );

    return maps.reduce((acc, cur) => {
      cur.forEach((value, key) => acc.set(key, value));
      return acc;
    }, new Map<string, number>());
  }

  private toCountMap(
    rows: Array<{ userid: string; count: string | number }>,
  ): Map<string, number> {
    const map = new Map<string, number>();
    for (const row of rows) {
      map.set(row.userid, Number(row.count) || 0);
    }
    return map;
  }
}

export function mapPlatformAccountSnapshotRow(
  row: AccountBaseRawRow,
  options: {
    now: Date;
    healthRuleEngine: HealthRuleEngine;
    columnCount: number;
    customPageCount: number;
    videoCount: number;
    spaceStatUsage?: number | null;
    availableTraffic?: AvailableTrafficSnapshotRow | null;
  },
): AccountResourceSnapshot {
  const expirationTime = resolveExpirationTime(
    row,
    options.availableTraffic ?? null,
  );
  const daysUntilExpire = resolveDaysUntilExpire(expirationTime, options.now);
  const isExpired = resolveExpired(expirationTime, options.now);
  const storage = resolveStorageQuota(row, {
    spaceStatUsage: options.spaceStatUsage ?? null,
    availableTraffic: options.availableTraffic ?? null,
  });
  const traffic = resolveTrafficQuota(row, options.availableTraffic ?? null);
  const healthResult = options.healthRuleEngine.evaluate({
    storageUsagePercent: storage.usagePercent ?? 0,
    daysUntilExpire,
    isExpired,
    tempConvertFailed: false,
  });

  return {
    userid: row.userid,
    company: row.company ?? null,
    owner: row.ownerName ?? null,
    planName: row.planName ?? null,
    storageUsed: storage.usage,
    storageLimit: storage.limit,
    storageUsagePercent: storage.usagePercent,
    trafficUsed: traffic.usage,
    trafficLimit: traffic.limit,
    trafficUsagePercent: traffic.usagePercent,
    daysUntilExpire,
    isExpired,
    columnCount: options.columnCount,
    customPageCount: options.customPageCount,
    videoCount: options.videoCount,
    health: healthResult.level,
    triggeredRules: healthResult.triggeredRules,
    advice: healthResult.advice,
    isInternal: toNullableNumber(row.packagetypeid) === FREE_PACKAGE_TYPE_ID,
  };
}

function resolveStorageQuota(
  row: AccountBaseRawRow,
  extras: {
    spaceStatUsage: number | null;
    availableTraffic: AvailableTrafficSnapshotRow | null;
  } | null,
): {
  usage: number;
  limit: number | null;
  usagePercent: number | null;
} {
  const usage =
    extras?.spaceStatUsage !== null && extras?.spaceStatUsage !== undefined
      ? extras.spaceStatUsage
      : Number(row.usedspace) || 0;
  const availableTrafficSpace = extras?.availableTraffic?.space ?? null;
  const userSpaceLimitGb = toNullableNumber(row.space);
  const userSpaceLimit =
    userSpaceLimitGb !== null ? userSpaceLimitGb * GB_IN_BYTES : null;
  const planSpaceLimit = toNullableNumber(row.planSpaceLimit);
  const limit =
    availableTrafficSpace !== null && availableTrafficSpace > 0
      ? availableTrafficSpace
      : (userSpaceLimit ?? planSpaceLimit);

  return {
    usage,
    limit,
    usagePercent: resolveUsagePercent(usage, limit),
  };
}

function resolveTrafficQuota(
  row: AccountBaseRawRow,
  availableTraffic: AvailableTrafficSnapshotRow | null,
): {
  usage: number;
  limit: number | null;
  usagePercent: number | null;
} {
  const usage = Number(row.usedflow) || 0;
  const availableTrafficFlow = availableTraffic?.flow ?? null;
  const userFlowLimit = toNullableNumber(row.flowsize);
  const planFlowLimit = toNullableNumber(row.planFlowLimit);
  const limit =
    availableTrafficFlow !== null && availableTrafficFlow > 0
      ? availableTrafficFlow
      : (userFlowLimit ?? planFlowLimit);

  return {
    usage,
    limit,
    usagePercent: resolveUsagePercent(usage, limit),
  };
}

function resolveExpirationTime(
  row: AccountBaseRawRow,
  availableTraffic: AvailableTrafficSnapshotRow | null,
): Date | string | null {
  return (
    availableTraffic?.expirationtime ??
    row.expirationtime ??
    row.validtime ??
    null
  );
}

function resolveDaysUntilExpire(
  expirationTimeRaw: Date | string | null,
  now: Date,
): number | null {
  if (!expirationTimeRaw) {
    return null;
  }

  const expirationTime = new Date(expirationTimeRaw);
  const diff = expirationTime.getTime() - now.getTime();
  if (diff < 0) {
    return Math.floor(diff / DAY_MS);
  }
  return Math.ceil(diff / DAY_MS);
}

function resolveExpired(
  expirationTimeRaw: Date | string | null,
  now: Date,
): boolean {
  if (!expirationTimeRaw) {
    return false;
  }
  return new Date(expirationTimeRaw).getTime() < now.getTime();
}

function resolveUsagePercent(
  usage: number,
  limit: number | null,
): number | null {
  if (!limit || limit <= 0) {
    return null;
  }

  const percent = (usage / limit) * 100;
  return Math.round(percent * 100) / 100;
}

function toNullableNumber(value: string | number | null): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  const parsed = Number(value);
  if (Number.isNaN(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

function chunkStrings(items: string[], chunkSize: number): string[][] {
  if (items.length === 0) {
    return [];
  }
  const chunks: string[][] = [];
  for (let offset = 0; offset < items.length; offset += chunkSize) {
    chunks.push(items.slice(offset, offset + chunkSize));
  }
  return chunks;
}

export function toPositiveInt(value: unknown, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  const normalized = Math.floor(parsed);
  return normalized > 0 ? normalized : fallback;
}
