import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { DataSource, In, Repository } from 'typeorm';
import { CustomPage } from '../custom-page/entity/custom-page.entity';
import { VideoColumn } from '../video-column/entities/video-column.entity';
import { VideoColumnService } from '../video-column/video-column.service';
import { RedisCache } from '../common/decorators/redisCache';
import { RedisLock } from '../common/redis-lock/redis-lock.decorator';
import {
  WATCH_VISIT_EVENT_QUEUE,
  WATCH_VISIT_QUEUE_CONSUME_LOCK,
} from '../common/redisStaticVal';
import { parseJson } from '../common/utils';
import { getShanghaiHour } from './overview-date.util';
import {
  WatchStatsCount,
  WatchStatsOverview,
  WatchStatsQuery,
  WatchVisitEventInput,
  WatchVisitRecordInput,
  WatchPageType,
} from './watch-stats.types';

const WATCH_EVENT_TABLE_PREFIX = 'watch_visit_event_';
const WATCH_EVENT_SUFFIX_RE = /^\d{6}$/;
const DEFAULT_DETAIL_LIMIT = 10;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const WATCH_UV_DAILY_DEDUP_TABLE = 'watch_uv_daily_dedup';
const WATCH_UV_HOURLY_DEDUP_TABLE = 'watch_uv_hourly_dedup';
const WATCH_VISIT_QUEUE_BATCH_SIZE = 10000;
const WATCH_VISIT_QUEUE_DEPTH_THRESHOLD = 5000;

interface NormalizedWatchEvent
  extends Required<
    Pick<
      WatchVisitEventInput,
      | 'userId'
      | 'pageType'
      | 'resourceId'
      | 'eventType'
      | 'visitorKey'
      | 'currentDay'
    >
  > {
  fromQrcode: 0 | 1;
  visitTime: Date;
  sessionId?: string;
  dwellMs?: number;
  stayTick?: number;
  clickTarget?: string;
  visitPath?: string;
  userAgent?: string;
}

interface DailyRow {
  currentDay: string;
  pageType: string;
  resourceId: string;
  eventType: string;
  fromQrcode: number;
  pv: string | number;
  uv: string | number;
}

interface HourlyRow {
  currentHour: number;
  pageType: string;
  eventType: string;
  fromQrcode: number;
  pv: string | number;
  uv: string | number;
}

interface DateRange {
  startDate: string;
  endDate: string;
  days: string[];
}

interface QueryResultWithAffectedRows {
  affectedRows?: number;
}

@Injectable()
export class WatchVisitService {
  constructor(
    @InjectRedis() private readonly redis: Redis,
    @InjectDataSource('analytics')
    private readonly analyticsDataSource: DataSource,
    @InjectDataSource('default')
    private readonly defaultDataSource: DataSource,
    private readonly videoColumnService: VideoColumnService,
    @InjectRepository(CustomPage, 'polyv')
    private readonly customPageRepository: Repository<CustomPage>,
    @InjectRepository(VideoColumn, 'default')
    private readonly videoColumnRepository: Repository<VideoColumn>,
  ) {}

  private getAffectedRows(result: unknown): number {
    if (
      typeof result === 'object' &&
      result !== null &&
      'affectedRows' in result
    ) {
      const affectedRows = (result as QueryResultWithAffectedRows).affectedRows;
      return typeof affectedRows === 'number' ? affectedRows : 0;
    }
    return 0;
  }

  static getTableSuffix(date: Date | string): string {
    const value = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(value.getTime())) {
      throw new BadRequestException('visitTime is invalid');
    }
    const year = value.getFullYear();
    const month = `${value.getMonth() + 1}`.padStart(2, '0');
    return `${year}${month}`;
  }

  static getTableName(suffix: string): string {
    if (!WATCH_EVENT_SUFFIX_RE.test(suffix)) {
      throw new BadRequestException('watch visit table suffix is invalid');
    }
    return `${WATCH_EVENT_TABLE_PREFIX}${suffix}`;
  }

  async recordVisit(
    input: WatchVisitRecordInput,
  ): Promise<{ tableName: string }> {
    const userId = await this.resolveOwnerUserId(
      input.pageType,
      input.resourceId,
    );
    const event = this.normalizeEvent({ ...input, userId });
    const tableName = WatchVisitService.getTableName(
      WatchVisitService.getTableSuffix(event.visitTime),
    );
    const queueLength = await this.redis.rpush(
      WATCH_VISIT_EVENT_QUEUE,
      JSON.stringify(event),
    );
    if (Number(queueLength) > WATCH_VISIT_QUEUE_DEPTH_THRESHOLD) {
      this.consumeQueuedVisitsWithLock();
    }

    return { tableName };
  }

  async processQueuedVisits(
    batchSize = WATCH_VISIT_QUEUE_BATCH_SIZE,
  ): Promise<{ consumed: number }> {
    const txResult = await this.redis
      .multi()
      .lrange(WATCH_VISIT_EVENT_QUEUE, 0, batchSize - 1)
      .ltrim(WATCH_VISIT_EVENT_QUEUE, batchSize, -1)
      .exec();
    const events = (
      txResult?.[0] && Array.isArray(txResult[0][1])
        ? (txResult[0][1] as string[])
        : []
    )
      .map((v) => {
        const obj = parseJson(v) as WatchVisitEventInput | null;
        if (obj) {
          return this.normalizeEvent(obj);
        }
        return null;
      })
      .filter((v) => v !== null);
    if (events.length === 0) {
      return { consumed: 0 };
    }

    const tableBuckets = new Map<string, NormalizedWatchEvent[]>();
    for (const event of events) {
      const tableName = WatchVisitService.getTableName(
        WatchVisitService.getTableSuffix(event.visitTime),
      );
      const bucket = tableBuckets.get(tableName) || [];
      bucket.push(event);
      tableBuckets.set(tableName, bucket);
    }
    for (const [tableName, tableEvents] of tableBuckets.entries()) {
      await this.insertL1EventsBatch(tableName, tableEvents);
    }

    const dailyPvMap = this.buildDailyPvMap(events);
    const hourlyPvMap = this.buildHourlyPvMap(events);
    const dailyUvMap = await this.batchInsertDailyDedup(events);
    const hourlyUvMap = await this.batchInsertHourlyDedup(events);
    await this.batchUpsertDailyStats(dailyPvMap, dailyUvMap);
    await this.batchUpsertHourlyStats(hourlyPvMap, hourlyUvMap);

    return { consumed: events.length };
  }

  @RedisLock({
    key: WATCH_VISIT_QUEUE_CONSUME_LOCK,
    ttl: 60,
    retryTimes: 0,
    errorMessage: 'watch visit queue busy',
  })
  async consumeQueuedVisitsWithLock(): Promise<{
    consumed: number;
    skippedByLock: boolean;
  }> {
    try {
      const result = await this.processQueuedVisits(
        WATCH_VISIT_QUEUE_BATCH_SIZE,
      );
      return { consumed: result.consumed, skippedByLock: false };
    } catch (error: unknown) {
      if (
        error instanceof Error &&
        error.message === 'watch visit queue busy'
      ) {
        return { consumed: 0, skippedByLock: true };
      }
      throw error;
    }
  }

  async ensureNextMonthVisitTable(baseDate = new Date()): Promise<string> {
    const nextMonthDate = new Date(baseDate);
    nextMonthDate.setMonth(nextMonthDate.getMonth() + 1, 1);
    const tableName = WatchVisitService.getTableName(
      WatchVisitService.getTableSuffix(nextMonthDate),
    );
    await this.ensureMonthlyTable(tableName);
    return tableName;
  }

  async getOverviewStats(
    userId: string,
    query: WatchStatsQuery = {},
  ): Promise<WatchStatsOverview> {
    const range = this.resolveDateRange(query);
    const rows: unknown = await this.analyticsDataSource.query(
      `SELECT currentDay, pageType, resourceId, eventType, fromQrcode, pv, uv
       FROM watch_stats_daily
       WHERE userId = ? AND currentDay BETWEEN ? AND ?`,
      [userId, range.startDate, range.endDate],
    );
    const dailyRows = Array.isArray(rows) ? (rows as DailyRow[]) : [];
    const normalizedRows = dailyRows.map((row) => ({
      ...row,
      pv: Number(row.pv) || 0,
      uv: Number(row.uv) || 0,
      fromQrcode: Number(row.fromQrcode) || 0,
    }));
    const titleMap = await this.loadResourceTitleMap(userId, normalizedRows);

    const today = this.formatDay(new Date());
    const yesterday = this.shiftDay(today, -1);
    const qrcodeToday = this.sumRows(normalizedRows, {
      currentDay: today,
      eventType: 'page_view',
      fromQrcode: 1,
    });
    const qrcodeYesterday = this.sumRows(normalizedRows, {
      currentDay: yesterday,
      eventType: 'page_view',
      fromQrcode: 1,
    });
    const subscribeToday = this.sumRows(normalizedRows, {
      currentDay: today,
      pageType: 'column',
      eventType: 'column_subscribe',
    });
    const subscribeYesterday = this.sumRows(normalizedRows, {
      currentDay: yesterday,
      pageType: 'column',
      eventType: 'column_subscribe',
    });
    const viewToday = this.sumRows(normalizedRows, {
      currentDay: today,
      pageType: 'custom_page',
      eventType: 'page_view',
    });
    const submitToday = this.sumRows(normalizedRows, {
      currentDay: today,
      pageType: 'custom_page',
      eventType: 'form_submit',
    });
    const submitYesterday = this.sumRows(normalizedRows, {
      currentDay: yesterday,
      pageType: 'custom_page',
      eventType: 'form_submit',
    });

    const qrcodeTrend = range.days.map((date) => ({
      date,
      ...this.sumRows(normalizedRows, {
        currentDay: date,
        eventType: 'page_view',
        fromQrcode: 1,
      }),
    }));

    const conversionTrend = range.days.map((date) => {
      const view = this.sumRows(normalizedRows, {
        currentDay: date,
        pageType: 'custom_page',
        eventType: 'page_view',
      });
      const submit = this.sumRows(normalizedRows, {
        currentDay: date,
        pageType: 'custom_page',
        eventType: 'form_submit',
      });
      const pvRate = this.rate(submit.pv, view.pv);
      return {
        date,
        pv: pvRate,
        uv: pvRate,
      };
    });

    const subscribeTrend = range.days.map((date) => ({
      date,
      ...this.sumRows(normalizedRows, {
        currentDay: date,
        pageType: 'column',
        eventType: 'column_subscribe',
      }),
    }));

    const funnelEvents = [
      { eventType: 'page_view' as const, label: '扫码访问' },
      { eventType: 'page_stay' as const, label: '页面停留' },
      { eventType: 'content_click' as const, label: '点击内容' },
      { eventType: 'form_submit' as const, label: '提交信息' },
    ];
    const funnelCounts = funnelEvents.map((step) => {
      const count = this.sumRows(normalizedRows, {
        pageType: 'custom_page',
        eventType: step.eventType,
        fromQrcode: 1,
      });
      return {
        ...step,
        ...count,
        percent: 0,
      };
    });
    const convertedUsers = await this.countFormSubmitAuthedViewers(
      userId,
      range,
    );
    const firstStepUv = funnelCounts[0]?.uv || 0;
    const funnelSteps = [
      ...funnelCounts.map((step) => ({
        ...step,
        percent: this.rate(step.uv, firstStepUv),
      })),
      {
        eventType: 'viewer_auth' as const,
        label: '转为用户',
        ...convertedUsers,
        percent: this.rate(convertedUsers.uv, firstStepUv),
      },
    ];

    const hourlyRows = await this.loadHourlyRows(userId, today);
    const qrcodeHourlyToday = this.buildHourlyPvSeries(hourlyRows, {
      eventType: 'page_view',
      fromQrcode: 1,
    });
    const conversionHourlyToday = this.buildHourlyConversionSeries(hourlyRows);
    const subscribeHourlyToday = this.buildHourlyPvSeries(hourlyRows, {
      pageType: 'column',
      eventType: 'column_subscribe',
    });

    return {
      today: {
        qrcodeVisit: this.buildKpi(qrcodeToday, qrcodeYesterday),
        customPageConversion: {
          ...this.buildKpi(submitToday, submitYesterday),
          pvRate: this.rate(submitToday.pv, viewToday.pv),
          uvRate: this.rate(submitToday.uv, viewToday.uv),
        },
        columnSubscribe: this.buildKpi(subscribeToday, subscribeYesterday),
      },
      qrcodeTrend,
      conversionTrend,
      subscribeTrend,
      funnel: {
        overallUvRate: this.rate(
          funnelSteps[funnelSteps.length - 1]?.uv || 0,
          firstStepUv,
        ),
        steps: funnelSteps,
      },
      conversionDetails: this.buildConversionDetails(normalizedRows, titleMap),
      qrcodeRanking: this.buildQrcodeRanking(normalizedRows, titleMap),
      qrcodeHourlyToday,
      conversionHourlyToday,
      subscribeHourlyToday,
    };
  }

  private async loadResourceTitleMap(
    userId: string,
    rows: Array<DailyRow & WatchStatsCount>,
  ): Promise<Map<string, string>> {
    const titleMap = new Map<string, string>();
    const columnRids = new Set<string>();
    const customPageIds = new Set<string>();

    for (const row of rows) {
      if (!row.resourceId) {
        continue;
      }
      if (row.pageType === 'column') {
        columnRids.add(row.resourceId);
      }
      if (row.pageType === 'custom_page') {
        customPageIds.add(row.resourceId);
      }
    }

    if (customPageIds.size > 0) {
      const pages = await this.customPageRepository.find({
        where: {
          id: In([...customPageIds]),
          userid: userId,
        },
        select: ['id', 'pageName'],
      });
      for (const page of pages) {
        titleMap.set(page.id, page.pageName?.trim() || page.id);
      }
    }

    if (columnRids.size > 0) {
      const rids = [...columnRids];
      const columns = await this.videoColumnRepository
        .createQueryBuilder('column')
        .innerJoin('column.classify', 'classify')
        .innerJoin('classify.user', 'user')
        .where('user.userId = :userId', { userId })
        .andWhere('column.rid IN (:...rids)', { rids })
        .select(['column.rid', 'column.columnName'])
        .getMany();

      for (const column of columns) {
        titleMap.set(column.rid, column.columnName?.trim() || column.rid);
      }

      const unresolved = rids.filter((rid) => !titleMap.has(rid));
      const columnIds = unresolved
        .map((id) => Number.parseInt(id, 10))
        .filter((id) => !Number.isNaN(id));
      if (columnIds.length > 0) {
        const columnsById = await this.videoColumnRepository
          .createQueryBuilder('column')
          .innerJoin('column.classify', 'classify')
          .innerJoin('classify.user', 'user')
          .where('user.userId = :userId', { userId })
          .andWhere('column.columnId IN (:...columnIds)', { columnIds })
          .select(['column.columnId', 'column.columnName'])
          .getMany();

        for (const column of columnsById) {
          const key = String(column.columnId);
          titleMap.set(key, column.columnName?.trim() || key);
        }
      }
    }

    return titleMap;
  }

  private resolveResourceTitle(
    titleMap: Map<string, string>,
    resourceId: string,
  ): string {
    return titleMap.get(resourceId) || resourceId;
  }

  @RedisCache({
    ttl: 24 * 60 * 60,
    prefix: 'watch_visit_owner_user_id',
  })
  private async resolveOwnerUserId(
    pageType: WatchPageType,
    resourceId: string,
  ): Promise<string> {
    const id = resourceId?.trim();
    if (!id) {
      throw new BadRequestException('resourceId is required');
    }

    if (pageType === 'column') {
      const userId = await this.videoColumnService.getUserIdByColumnRid(id);
      if (!userId) {
        throw new BadRequestException('column resource not found');
      }
      return userId;
    }

    if (pageType === 'custom_page') {
      const page = await this.customPageRepository.findOne({
        where: { id },
        select: ['userid'],
      });
      if (!page?.userid) {
        throw new BadRequestException('custom page resource not found');
      }
      return page.userid;
    }

    if (pageType === 'video') {
      // vid 前 10 位为账号 userId，与 vod-console share 页一致
      if (id.length < 10) {
        throw new BadRequestException('video resourceId is invalid');
      }
      return id.substring(0, 10);
    }

    throw new BadRequestException('pageType is invalid');
  }

  private normalizeEvent(input: WatchVisitEventInput): NormalizedWatchEvent {
    const visitTime = input.visitTime ? new Date(input.visitTime) : new Date();
    if (Number.isNaN(visitTime.getTime())) {
      throw new BadRequestException('visitTime is invalid');
    }
    const currentDay = input.currentDay || this.formatDay(visitTime);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(currentDay)) {
      throw new BadRequestException('currentDay is invalid');
    }
    if (!input.userId || !input.resourceId || !input.visitorKey) {
      throw new BadRequestException(
        'userId/resourceId/visitorKey are required',
      );
    }

    return {
      ...input,
      currentDay,
      visitTime,
      fromQrcode: input.fromQrcode ? 1 : 0,
    };
  }

  private async ensureMonthlyTable(tableName: string): Promise<void> {
    await this.analyticsDataSource.query(
      `CREATE TABLE IF NOT EXISTS \`${tableName}\` (
        \`id\` bigint(20) NOT NULL AUTO_INCREMENT,
        \`userId\` varchar(64) NOT NULL COMMENT '页面所属账号',
        \`pageType\` varchar(32) NOT NULL COMMENT 'column | custom_page | video',
        \`eventType\` varchar(32) NOT NULL COMMENT 'page_view | page_stay | content_click | form_submit | column_subscribe',
        \`fromQrcode\` tinyint(1) NOT NULL DEFAULT 0 COMMENT '是否 entry=qrcode 进入',
        \`resourceId\` varchar(64) NOT NULL COMMENT '专栏 rid、customPageId 或 vid',
        \`sessionId\` varchar(64) DEFAULT NULL COMMENT '单次访问会话，漏斗归因',
        \`visitorKey\` varchar(128) NOT NULL COMMENT '访客标识，UV 去重',
        \`currentDay\` char(10) NOT NULL COMMENT 'yyyy-MM-dd',
        \`visitTime\` datetime(3) NOT NULL COMMENT '事件发生时间',
        \`dwellMs\` int unsigned DEFAULT NULL COMMENT '累计停留毫秒，page_stay 用',
        \`stayTick\` smallint unsigned DEFAULT NULL COMMENT '第几次60秒心跳',
        \`clickTarget\` varchar(128) DEFAULT NULL COMMENT '点击目标标识，content_click 用',
        \`visitPath\` varchar(512) DEFAULT NULL,
        \`userAgent\` varchar(512) DEFAULT NULL,
        \`createdTime\` datetime DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        KEY \`idx_user_day_event\` (\`userId\`, \`currentDay\`, \`eventType\`),
        KEY \`idx_user_day_qrcode\` (\`userId\`, \`currentDay\`, \`fromQrcode\`, \`eventType\`),
        KEY \`idx_user_resource_day\` (\`userId\`, \`resourceId\`, \`currentDay\`, \`eventType\`),
        KEY \`idx_visit_time\` (\`visitTime\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    );
  }

  private async insertL1EventsBatch(
    tableName: string,
    events: NormalizedWatchEvent[],
  ): Promise<void> {
    if (events.length === 0) return;
    const placeholders: string[] = [];
    const params: Array<string | number | Date | null> = [];
    for (const event of events) {
      placeholders.push('(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
      params.push(
        event.userId,
        event.pageType,
        event.eventType,
        event.fromQrcode,
        event.resourceId,
        event.sessionId || null,
        event.visitorKey,
        event.currentDay,
        event.visitTime,
        event.dwellMs ?? null,
        event.stayTick ?? null,
        event.clickTarget || null,
        event.visitPath || null,
        event.userAgent || null,
      );
    }
    await this.analyticsDataSource.query(
      `INSERT INTO \`${tableName}\`
        (userId, pageType, eventType, fromQrcode, resourceId, sessionId, visitorKey,
         currentDay, visitTime, dwellMs, stayTick, clickTarget, visitPath, userAgent)
       VALUES ${placeholders.join(', ')}`,
      params,
    );
  }

  private isNewUvInsert(result: unknown): boolean {
    if (Array.isArray(result)) {
      return false;
    }
    const row = result as { affectedRows?: unknown };
    return Number(row?.affectedRows || 0) > 0;
  }

  private makeDailyStatsKey(event: NormalizedWatchEvent): string {
    return [
      event.userId,
      event.currentDay,
      event.pageType,
      event.resourceId,
      event.eventType,
      event.fromQrcode,
    ].join('|');
  }

  private makeHourlyStatsKey(event: NormalizedWatchEvent): string {
    return [
      event.userId,
      event.currentDay,
      getShanghaiHour(event.visitTime),
      event.pageType,
      event.eventType,
      event.fromQrcode,
    ].join('|');
  }

  private buildDailyPvMap(events: NormalizedWatchEvent[]): Map<string, number> {
    const map = new Map<string, number>();
    for (const event of events) {
      const key = this.makeDailyStatsKey(event);
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }

  private buildHourlyPvMap(
    events: NormalizedWatchEvent[],
  ): Map<string, number> {
    const map = new Map<string, number>();
    for (const event of events) {
      const key = this.makeHourlyStatsKey(event);
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }

  private async batchInsertDailyDedup(
    events: NormalizedWatchEvent[],
  ): Promise<Map<string, number>> {
    const groups = new Map<
      string,
      Array<[string, string, string, string, string, number, string]>
    >();
    for (const event of events) {
      const groupKey = this.makeDailyStatsKey(event);
      const rows = groups.get(groupKey) || [];
      if (!rows.some((row) => row[6] === event.visitorKey)) {
        rows.push([
          event.userId,
          event.currentDay,
          event.pageType,
          event.resourceId,
          event.eventType,
          event.fromQrcode,
          event.visitorKey,
        ]);
      }
      groups.set(groupKey, rows);
    }

    const uvMap = new Map<string, number>();
    for (const [groupKey, rows] of groups.entries()) {
      const result: unknown = await this.analyticsDataSource.query(
        `INSERT IGNORE INTO \`${WATCH_UV_DAILY_DEDUP_TABLE}\`
          (userId, currentDay, pageType, resourceId, eventType, fromQrcode, visitorKey)
         VALUES ?`,
        [rows],
      );
      uvMap.set(groupKey, this.getAffectedRows(result));
    }
    return uvMap;
  }

  private async batchInsertHourlyDedup(
    events: NormalizedWatchEvent[],
  ): Promise<Map<string, number>> {
    const groups = new Map<
      string,
      Array<[string, string, number, string, string, number, string]>
    >();
    for (const event of events) {
      const groupKey = this.makeHourlyStatsKey(event);
      const rows = groups.get(groupKey) || [];
      if (!rows.some((row) => row[6] === event.visitorKey)) {
        rows.push([
          event.userId,
          event.currentDay,
          getShanghaiHour(event.visitTime),
          event.pageType,
          event.eventType,
          event.fromQrcode,
          event.visitorKey,
        ]);
      }
      groups.set(groupKey, rows);
    }

    const uvMap = new Map<string, number>();
    for (const [groupKey, rows] of groups.entries()) {
      const result: unknown = await this.analyticsDataSource.query(
        `INSERT IGNORE INTO \`${WATCH_UV_HOURLY_DEDUP_TABLE}\`
          (userId, currentDay, currentHour, pageType, eventType, fromQrcode, visitorKey)
         VALUES ?`,
        [rows],
      );
      uvMap.set(groupKey, this.getAffectedRows(result));
    }
    return uvMap;
  }

  private async batchUpsertDailyStats(
    pvMap: Map<string, number>,
    uvMap: Map<string, number>,
  ): Promise<void> {
    if (pvMap.size === 0) return;
    const rows: Array<
      [string, string, string, string, string, number, number, number]
    > = [];
    for (const [key, pv] of pvMap.entries()) {
      const [userId, currentDay, pageType, resourceId, eventType, fromQrcode] =
        key.split('|');
      rows.push([
        userId,
        currentDay,
        pageType,
        resourceId,
        eventType,
        Number(fromQrcode),
        pv,
        uvMap.get(key) || 0,
      ]);
    }
    await this.analyticsDataSource.query(
      `INSERT INTO watch_stats_daily
        (userId, currentDay, pageType, resourceId, eventType, fromQrcode, pv, uv)
       VALUES ?
       ON DUPLICATE KEY UPDATE pv = pv + VALUES(pv), uv = uv + VALUES(uv)`,
      [rows],
    );
  }

  private async batchUpsertHourlyStats(
    pvMap: Map<string, number>,
    uvMap: Map<string, number>,
  ): Promise<void> {
    if (pvMap.size === 0) return;
    const rows: Array<
      [string, string, number, string, string, number, number, number]
    > = [];
    for (const [key, pv] of pvMap.entries()) {
      const [userId, currentDay, currentHour, pageType, eventType, fromQrcode] =
        key.split('|');
      rows.push([
        userId,
        currentDay,
        Number(currentHour),
        pageType,
        eventType,
        Number(fromQrcode),
        pv,
        uvMap.get(key) || 0,
      ]);
    }
    await this.analyticsDataSource.query(
      `INSERT INTO watch_stats_hourly
        (userId, currentDay, currentHour, pageType, eventType, fromQrcode, pv, uv)
       VALUES ?
       ON DUPLICATE KEY UPDATE pv = pv + VALUES(pv), uv = uv + VALUES(uv)`,
      [rows],
    );
  }

  private async loadHourlyRows(
    userId: string,
    currentDay: string,
  ): Promise<HourlyRow[]> {
    const rows: unknown = await this.analyticsDataSource.query(
      `SELECT currentHour, pageType, eventType, fromQrcode, pv, uv
       FROM watch_stats_hourly
       WHERE userId = ? AND currentDay = ?`,
      [userId, currentDay],
    );
    if (!Array.isArray(rows)) {
      return [];
    }
    return (rows as HourlyRow[]).map((row) => ({
      ...row,
      currentHour: Number(row.currentHour) || 0,
      fromQrcode: Number(row.fromQrcode) || 0,
      pv: Number(row.pv) || 0,
      uv: Number(row.uv) || 0,
    }));
  }

  private buildHourlyPvSeries(
    rows: HourlyRow[],
    filter: Partial<Pick<HourlyRow, 'pageType' | 'eventType' | 'fromQrcode'>>,
  ): number[] {
    const series = Array.from({ length: 24 }, () => 0);
    for (const row of rows) {
      if (
        (filter.pageType !== undefined && row.pageType !== filter.pageType) ||
        (filter.eventType !== undefined &&
          row.eventType !== filter.eventType) ||
        (filter.fromQrcode !== undefined &&
          row.fromQrcode !== filter.fromQrcode)
      ) {
        continue;
      }
      if (row.currentHour >= 0 && row.currentHour < 24) {
        series[row.currentHour] += Number(row.pv) || 0;
      }
    }
    return series;
  }

  private buildHourlyConversionSeries(rows: HourlyRow[]): number[] {
    const series = Array.from({ length: 24 }, () => 0);
    for (let hour = 0; hour < 24; hour += 1) {
      let viewPv = 0;
      let submitPv = 0;
      for (const row of rows) {
        if (row.currentHour !== hour || row.pageType !== 'custom_page') {
          continue;
        }
        if (row.eventType === 'page_view') {
          viewPv += Number(row.pv) || 0;
        } else if (row.eventType === 'form_submit') {
          submitPv += Number(row.pv) || 0;
        }
      }
      series[hour] = this.rate(submitPv, viewPv);
    }
    return series;
  }

  private resolveDateRange(query: WatchStatsQuery): DateRange {
    const today = this.formatDay(new Date());
    const daysCount = query.preset === '30d' ? 30 : 7;
    const startDate =
      query.startDate ||
      this.shiftDay(today, query.endDate ? -6 : -(daysCount - 1));
    const endDate = query.endDate || today;
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(endDate)
    ) {
      throw new BadRequestException('date range is invalid');
    }
    const start = new Date(`${startDate}T00:00:00`);
    const end = new Date(`${endDate}T00:00:00`);
    if (start > end) {
      throw new BadRequestException('startDate must be before endDate');
    }
    const span = Math.floor((end.getTime() - start.getTime()) / MS_PER_DAY) + 1;
    if (span > 30) {
      throw new BadRequestException('date range cannot exceed 30 days');
    }
    return {
      startDate,
      endDate,
      days: Array.from({ length: span }, (_, index) =>
        this.formatDay(new Date(start.getTime() + index * MS_PER_DAY)),
      ),
    };
  }

  private sumRows(
    rows: Array<DailyRow & WatchStatsCount>,
    filter: Partial<DailyRow>,
  ): WatchStatsCount {
    return rows.reduce(
      (total, row) => {
        const matched = Object.entries(filter).every(
          ([key, value]) => row[key as keyof DailyRow] === value,
        );
        if (!matched) return total;
        return {
          pv: total.pv + Number(row.pv || 0),
          uv: total.uv + Number(row.uv || 0),
        };
      },
      { pv: 0, uv: 0 },
    );
  }

  private buildKpi(today: WatchStatsCount, yesterday: WatchStatsCount) {
    return {
      ...today,
      pvDelta: today.pv - yesterday.pv,
      uvDelta: today.uv - yesterday.uv,
      pvDeltaPercent: this.growthPercent(today.pv, yesterday.pv),
      uvDeltaPercent: this.growthPercent(today.uv, yesterday.uv),
    };
  }

  /** 较昨日环比；基期为 0 时与播放量 KPI 一致：今日有量记 100%，双方为 0 记 0% */
  private growthPercent(today: number, yesterday: number): number {
    if (yesterday === 0) {
      return today === 0 ? 0 : 100;
    }
    return Number((((today - yesterday) / yesterday) * 100).toFixed(2));
  }

  private buildConversionDetails(
    rows: Array<DailyRow & WatchStatsCount>,
    titleMap: Map<string, string>,
  ) {
    const ids = Array.from(
      new Set(
        rows
          .filter((row) => row.pageType === 'custom_page' && row.resourceId)
          .map((row) => row.resourceId),
      ),
    );

    return ids
      .map((resourceId) => {
        const views = this.sumRows(rows, {
          pageType: 'custom_page',
          resourceId,
          eventType: 'page_view',
        });
        const submits = this.sumRows(rows, {
          pageType: 'custom_page',
          resourceId,
          eventType: 'form_submit',
        });
        return {
          resourceId,
          title: this.resolveResourceTitle(titleMap, resourceId),
          viewPv: views.pv,
          viewUv: views.uv,
          submitPv: submits.pv,
          submitUv: submits.uv,
          pvRate: this.rate(submits.pv, views.pv),
          uvRate: this.rate(submits.uv, views.uv),
        };
      })
      .sort((a, b) => b.submitPv - a.submitPv)
      .slice(0, DEFAULT_DETAIL_LIMIT);
  }

  private buildQrcodeRanking(
    rows: Array<DailyRow & WatchStatsCount>,
    titleMap: Map<string, string>,
  ) {
    const ids = Array.from(
      new Set(
        rows
          .filter(
            (row) => row.fromQrcode === 1 && row.eventType === 'page_view',
          )
          .map((row) => row.resourceId),
      ),
    );
    return ids
      .map((resourceId) => {
        const count = this.sumRows(rows, {
          resourceId,
          eventType: 'page_view',
          fromQrcode: 1,
        });
        return {
          resourceId,
          title: this.resolveResourceTitle(titleMap, resourceId),
          qrcodePv: count.pv,
          qrcodeUv: count.uv,
        };
      })
      .sort((a, b) => b.qrcodePv - a.qrcodePv)
      .slice(0, DEFAULT_DETAIL_LIMIT);
  }

  /**
   * 漏斗「转为用户」：统计周期内已提交信息登记且存在 OAuth 绑定的观众（如微信登录）。
   * 数据来源 viewer_form_record + viewer_oauth，不依赖观看端埋点。
   */
  private async countFormSubmitAuthedViewers(
    userId: string,
    range: DateRange,
  ): Promise<WatchStatsCount> {
    const rangeStart = `${range.startDate} 00:00:00`;
    const rangeEnd = `${range.endDate} 23:59:59`;

    const rows: unknown = await this.defaultDataSource.query(
      `SELECT
         COUNT(*) AS pv,
         COUNT(DISTINCT r.viewer_id) AS uv
       FROM viewer_form_record r
       INNER JOIN viewer_oauth o
         ON o.viewer_id = r.viewer_id COLLATE utf8mb4_unicode_ci
       LEFT JOIN column_form_template t ON t.id = r.form_template_id
       LEFT JOIN video_column vc ON vc.columnId = r.column_id
       LEFT JOIN classify c ON c.classifyId = vc.columnId
       LEFT JOIN user u ON u.userId = c.userId
       WHERE r.created_at >= ? AND r.created_at <= ?
         AND (t.user_id COLLATE utf8mb4_unicode_ci = ? OR u.userId = ?)`,
      [rangeStart, rangeEnd, userId, userId],
    );
    const countRows = Array.isArray(rows)
      ? (rows as Array<{ pv?: string | number; uv?: string | number }>)
      : [];
    const record = countRows[0];

    return {
      pv: Number(record?.pv) || 0,
      uv: Number(record?.uv) || 0,
    };
  }

  private rate(numerator: number, denominator: number): number {
    if (!denominator) return 0;
    return Number(((numerator / denominator) * 100).toFixed(2));
  }

  private formatDay(date: Date): string {
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private shiftDay(day: string, offset: number): string {
    const date = new Date(`${day}T00:00:00`);
    date.setDate(date.getDate() + offset);
    return this.formatDay(date);
  }
}
