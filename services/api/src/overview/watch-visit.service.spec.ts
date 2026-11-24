import { BadRequestException } from '@nestjs/common';
jest.mock('../common/initRedis', () => ({
  __esModule: true,
  default: jest.fn().mockResolvedValue({
    get: jest.fn().mockResolvedValue(null),
    setex: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    status: 'ready',
  }),
}));
import type { DataSource, Repository } from 'typeorm';
import type Redis from 'ioredis';
import type { CustomPage } from '../custom-page/entity/custom-page.entity';
import type { VideoColumn } from '../video-column/entities/video-column.entity';
import type { VideoColumnService } from '../video-column/video-column.service';
import { WatchVisitService } from './watch-visit.service';

describe('WatchVisitService', () => {
  const createQueryBuilderChain = (
    getManyResult: unknown[] = [],
  ): Record<string, jest.Mock> => {
    const chain: Record<string, jest.Mock> = {
      innerJoin: jest.fn(),
      where: jest.fn(),
      andWhere: jest.fn(),
      select: jest.fn(),
      getMany: jest.fn().mockResolvedValue(getManyResult),
    };
    chain.innerJoin.mockReturnValue(chain);
    chain.where.mockReturnValue(chain);
    chain.andWhere.mockReturnValue(chain);
    chain.select.mockReturnValue(chain);
    return chain;
  };

  const createDeps = (
    ownerUserId = 'u1',
    options: {
      customPages?: Array<{ id: string; pageName: string }>;
      columns?: Array<{ rid: string; columnName: string }>;
    } = {},
  ) => {
    const videoColumnService = {
      getUserIdByColumnRid: jest.fn(),
    } as unknown as VideoColumnService;
    const customPageRepository = {
      findOne: jest.fn().mockResolvedValue({ userid: ownerUserId }),
      find: jest
        .fn()
        .mockResolvedValue(
          options.customPages ?? [
            { id: 'page-1', pageName: '落地页 A' },
          ],
        ),
    } as unknown as Repository<CustomPage>;
    const videoColumnRepository = {
      createQueryBuilder: jest.fn(() =>
        createQueryBuilderChain(
          options.columns ?? [{ rid: 'col-1', columnName: '专栏 A' }],
        ),
      ),
    } as unknown as Repository<VideoColumn>;
    return { videoColumnService, customPageRepository, videoColumnRepository };
  };

  const createService = (
    redisClient: Pick<Redis, 'rpush' | 'llen' | 'lrange' | 'ltrim'>,
    analyticsDataSource: Pick<DataSource, 'query'>,
    ownerUserId = 'u1',
    titleOptions?: Parameters<typeof createDeps>[1],
    defaultDataSource: Pick<DataSource, 'query'> = analyticsDataSource,
  ) => {
    const { videoColumnService, customPageRepository, videoColumnRepository } =
      createDeps(ownerUserId, titleOptions);
    return new WatchVisitService(
      redisClient as Redis,
      analyticsDataSource as DataSource,
      defaultDataSource as DataSource,
      videoColumnService,
      customPageRepository,
      videoColumnRepository,
    );
  };

  const createDataSource = (responses: unknown[] = []): Pick<DataSource, 'query'> => {
    const query = jest.fn();
    responses.forEach((response) => query.mockResolvedValueOnce(response));
    query.mockResolvedValue([]);
    return { query };
  };

  const createRedis = (
    responses: { lrange?: string[]; llen?: number; rpush?: number } = {},
  ): Pick<Redis, 'rpush' | 'llen' | 'lrange' | 'ltrim' | 'multi'> => {
    const multiChain = {
      lrange: jest.fn().mockReturnThis(),
      ltrim: jest.fn().mockReturnThis(),
      exec: jest
        .fn()
        .mockResolvedValue([[null, responses.lrange ?? []], [null, 'OK']]),
    };
    return {
      rpush: jest.fn().mockResolvedValue(responses.rpush ?? 1),
      llen: jest.fn().mockResolvedValue(responses.llen ?? 0),
      lrange: jest.fn().mockResolvedValue(responses.lrange ?? []),
      ltrim: jest.fn().mockResolvedValue('OK'),
      multi: jest.fn().mockReturnValue(multiChain),
    } as unknown as Pick<Redis, 'rpush' | 'llen' | 'lrange' | 'ltrim' | 'multi'>;
  };

  it('enqueues normalized event to redis queue on recordVisit', async () => {
    const redis = createRedis();
    const dataSource = createDataSource();
    const service = createService(redis, dataSource);

    const result = await service.recordVisit({
      pageType: 'custom_page',
      resourceId: 'page-1',
      eventType: 'page_view',
      fromQrcode: true,
      visitorKey: 'visitor-1',
      sessionId: 'session-1',
      visitTime: '2026-05-18T08:00:00.000Z',
      currentDay: '2026-05-18',
      visitPath: '/custom-page/a?entry=qrcode',
      userAgent: 'jest',
    });

    expect(result.tableName).toBe('watch_visit_event_202605');
    expect(redis.rpush).toHaveBeenCalledWith(
      expect.stringContaining('watch_visit_event_queue'),
      expect.stringContaining('"userId":"u1"'),
    );
    expect(dataSource.query).not.toHaveBeenCalled();
  });

  it('enqueues video page visit with owner userId from vid prefix', async () => {
    const redis = createRedis();
    const dataSource = createDataSource();
    const service = createService(redis, dataSource);
    const vid = '7fa92d982d94a04aa00e99ef7d5ab613_7';

    const result = await service.recordVisit({
      pageType: 'video',
      resourceId: vid,
      eventType: 'page_view',
      fromQrcode: 1,
      visitorKey: 'visitor-1',
      visitTime: '2026-05-18T08:00:00.000Z',
      currentDay: '2026-05-18',
    });

    expect(result.tableName).toBe('watch_visit_event_202605');
    expect(redis.rpush).toHaveBeenCalledWith(
      expect.stringContaining('watch_visit_event_queue'),
      expect.stringContaining('"userId":"7fa92d982d"'),
    );
    expect(redis.rpush).toHaveBeenCalledWith(
      expect.stringContaining('watch_visit_event_queue'),
      expect.stringContaining(`"resourceId":"${vid}"`),
    );
  });

  it('triggers depth consumption when queue length exceeds threshold', async () => {
    const redis = createRedis({ rpush: 5001 });
    const dataSource = createDataSource();
    const service = createService(redis, dataSource);
    const consumeSpy = jest
      .spyOn(service, 'consumeQueuedVisitsWithLock')
      .mockResolvedValue({ consumed: 0, skippedByLock: true });

    await service.recordVisit({
      pageType: 'custom_page',
      resourceId: 'page-1',
      eventType: 'page_view',
      fromQrcode: true,
      visitorKey: 'visitor-1',
      visitTime: '2026-05-18T08:00:00.000Z',
      currentDay: '2026-05-18',
    });

    expect(consumeSpy).toHaveBeenCalled();
  });

  it('consumes queue and writes L1/L2 stats in batch', async () => {
    const payload = JSON.stringify({
      userId: 'u1',
      pageType: 'custom_page',
      resourceId: 'page-1',
      eventType: 'page_view',
      fromQrcode: 1,
      visitorKey: 'visitor-1',
      currentDay: '2026-05-18',
      visitTime: '2026-05-18T08:01:00.000Z',
    });
    const redis = createRedis({ lrange: [payload] });
    const dataSource = createDataSource([
      undefined,
      undefined,
      { affectedRows: 1 },
      { affectedRows: 1 },
      undefined,
      undefined,
    ]);
    const service = createService(redis, dataSource);

    const result = await service.processQueuedVisits(1000);

    expect(result.consumed).toBe(1);
    const multiChain = (redis.multi as jest.Mock).mock.results[0]
      ?.value as Record<string, jest.Mock>;
    expect(redis.multi).toHaveBeenCalled();
    expect(multiChain.lrange).toHaveBeenCalledWith(
      expect.stringContaining('watch_visit_event_queue'),
      0,
      999,
    );
    expect(multiChain.ltrim).toHaveBeenCalledWith(
      expect.stringContaining('watch_visit_event_queue'),
      1000,
      -1,
    );
    expect(dataSource.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO `watch_visit_event_202605`'),
      expect.any(Array),
    );
    expect(dataSource.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO watch_stats_daily'),
      expect.any(Array),
    );
    expect(dataSource.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO watch_stats_hourly'),
      expect.any(Array),
    );
  });

  it('resolves column owner userId from resourceId', async () => {
    const redis = createRedis();
    const dataSource = createDataSource();
    const { videoColumnService, customPageRepository, videoColumnRepository } =
      createDeps('owner-1');
    (
      videoColumnService.getUserIdByColumnRid as jest.Mock
    ).mockResolvedValue('owner-1');
    const service = new WatchVisitService(
      redis as Redis,
      dataSource as DataSource,
      dataSource as DataSource,
      videoColumnService,
      customPageRepository,
      videoColumnRepository,
    );

    await service.recordVisit({
      pageType: 'column',
      resourceId: 'col-rid-1',
      eventType: 'page_view',
      fromQrcode: 0,
      visitorKey: 'visitor-1',
      visitTime: '2026-05-18T08:00:00.000Z',
      currentDay: '2026-05-18',
    });

    expect((redis.rpush as jest.Mock).mock.calls[0]?.[1]).toContain(
      '"userId":"owner-1"',
    );
  });

  it('ensures next month visit table for worker cron precreate', async () => {
    const redis = createRedis();
    const dataSource = createDataSource([undefined]);
    const service = createService(redis, dataSource);

    const tableName = await service.ensureNextMonthVisitTable(
      new Date('2026-05-31T23:00:00+08:00'),
    );

    expect(tableName).toBe('watch_visit_event_202606');
    expect(dataSource.query).toHaveBeenCalledWith(
      expect.stringContaining('CREATE TABLE IF NOT EXISTS `watch_visit_event_202606`'),
    );
  });

  it('treats growth from zero baseline as 100% for KPI delta percent', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-05-18T10:00:00'));
    const dataSource = createDataSource([
      [
        {
          currentDay: '2026-05-18',
          pageType: 'column',
          resourceId: 'col-1',
          eventType: 'page_view',
          fromQrcode: 1,
          pv: 3,
          uv: 2,
        },
      ],
      [],
    ]);
    const service = createService(createRedis(), dataSource);

    const result = await service.getOverviewStats('u1', { preset: '7d' });

    expect(result.today.qrcodeVisit).toMatchObject({
      pv: 3,
      pvDelta: 3,
      pvDeltaPercent: 100,
      uvDeltaPercent: 100,
    });

    jest.useRealTimers();
  });

  it('rejects unsafe table suffixes', () => {
    expect(() => WatchVisitService.getTableName('202605')).not.toThrow();
    expect(() => WatchVisitService.getTableName('202605;drop')).toThrow(
      BadRequestException,
    );
  });

  it('builds KPI, trend, funnel, conversion detail and ranking from L2 rows', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-05-18T10:00:00'));
    const analyticsDataSource = createDataSource([
      [
        {
          currentDay: '2026-05-18',
          pageType: 'custom_page',
          resourceId: 'page-1',
          eventType: 'page_view',
          fromQrcode: 1,
          pv: 10,
          uv: 5,
        },
        {
          currentDay: '2026-05-18',
          pageType: 'custom_page',
          resourceId: 'page-1',
          eventType: 'page_stay',
          fromQrcode: 1,
          pv: 4,
          uv: 4,
        },
        {
          currentDay: '2026-05-18',
          pageType: 'custom_page',
          resourceId: 'page-1',
          eventType: 'content_click',
          fromQrcode: 1,
          pv: 3,
          uv: 3,
        },
        {
          currentDay: '2026-05-18',
          pageType: 'custom_page',
          resourceId: 'page-1',
          eventType: 'form_submit',
          fromQrcode: 1,
          pv: 2,
          uv: 2,
        },
        {
          currentDay: '2026-05-18',
          pageType: 'column',
          resourceId: 'col-1',
          eventType: 'column_subscribe',
          fromQrcode: 1,
          pv: 2,
          uv: 1,
        },
        {
          currentDay: '2026-05-17',
          pageType: 'custom_page',
          resourceId: 'page-1',
          eventType: 'page_view',
          fromQrcode: 1,
          pv: 6,
          uv: 3,
        },
      ],
      [
        {
          currentHour: 8,
          pageType: 'custom_page',
          eventType: 'page_view',
          fromQrcode: 1,
          pv: 4,
          uv: 2,
        },
        {
          currentHour: 9,
          pageType: 'custom_page',
          eventType: 'page_view',
          fromQrcode: 1,
          pv: 4,
          uv: 2,
        },
        {
          currentHour: 9,
          pageType: 'custom_page',
          eventType: 'form_submit',
          fromQrcode: 1,
          pv: 2,
          uv: 1,
        },
        {
          currentHour: 10,
          pageType: 'column',
          eventType: 'column_subscribe',
          fromQrcode: 0,
          pv: 2,
          uv: 1,
        },
      ],
    ]);
    const defaultDataSource = createDataSource([[{ pv: 3, uv: 2 }]]);
    const service = createService(
      createRedis(),
      analyticsDataSource,
      'u1',
      undefined,
      defaultDataSource,
    );

    const result = await service.getOverviewStats('u1', { preset: '7d' });

    expect(result.qrcodeHourlyToday).toHaveLength(24);
    expect(result.qrcodeHourlyToday[8]).toBe(4);
    expect(result.conversionHourlyToday[9]).toBe(50);
    expect(result.subscribeHourlyToday[10]).toBe(2);
    expect(result.today.qrcodeVisit).toMatchObject({
      pv: 10,
      uv: 5,
      pvDelta: 4,
      uvDelta: 2,
    });
    expect(result.today.customPageConversion.pvRate).toBe(20);
    expect(result.funnel.steps).toHaveLength(5);
    expect(result.funnel.steps[4]).toMatchObject({
      eventType: 'viewer_auth',
      label: '转为用户',
      pv: 3,
      uv: 2,
      percent: 25,
    });
    const funnelQuery = defaultDataSource.query as jest.Mock;
    const funnelSql = String(funnelQuery.mock.calls[0]?.[0]);
    expect(funnelSql).toContain(
      'o.viewer_id = r.viewer_id COLLATE utf8mb4_unicode_ci',
    );
    expect(funnelSql).toContain('t.user_id COLLATE utf8mb4_unicode_ci = ?');
    expect(result.funnel.overallUvRate).toBe(25);
    expect(result.conversionDetails[0]).toMatchObject({
      resourceId: 'page-1',
      title: '落地页 A',
      viewPv: 16,
      submitPv: 2,
    });
    expect(result.qrcodeRanking[0]).toMatchObject({
      resourceId: 'page-1',
      title: '落地页 A',
      qrcodePv: 16,
    });
    expect(result.conversionTrend).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ date: '2026-05-18', pv: 20, uv: 20 }),
      ]),
    );
    expect(result.subscribeTrend).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ date: '2026-05-18', pv: 2, uv: 1 }),
      ]),
    );

    jest.useRealTimers();
  });
});
