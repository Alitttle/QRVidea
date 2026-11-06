import { PlatformOverviewService } from './platform-overview.service';
import { PlatformAccountService } from './platform-account.service';

jest.mock('../../../common/decorators/redisCache', () => ({
  RedisCache:
    () =>
    (_target: unknown, _propertyKey: string, descriptor: PropertyDescriptor) =>
      descriptor,
}));

jest.mock('../../../common/redis-lock', () => ({
  RedisLock:
    () =>
    (_target: unknown, _propertyKey: string, descriptor: PropertyDescriptor) =>
      descriptor,
  RedisLockAdvanced:
    () =>
    (_target: unknown, _propertyKey: string, descriptor: PropertyDescriptor) =>
      descriptor,
}));

describe('PlatformOverviewService', () => {
  async function* buildChunkStream<T>(items: T[]) {
    yield items;
  }

  const buildDefaultDataSource = (count: number | string) => {
    const qb = {
      select: jest.fn().mockReturnThis(),
      from: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({ count: String(count) }),
    };
    return {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    };
  };

  const buildPolyvDataSource = (monthlyFlow = 0) => {
    const flowQb = {
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getRawOne: jest
        .fn()
        .mockResolvedValue({ sumFlow: String(monthlyFlow) }),
    };
    return {
      getRepository: jest.fn().mockReturnValue({
        createQueryBuilder: jest.fn().mockReturnValue(flowQb),
      }),
    };
  };

  const buildService = (
    list: Array<Record<string, any>>,
    defaultDataSource: Record<string, unknown> = {},
    polyvDataSource: Record<string, unknown> = buildPolyvDataSource(),
  ) => {
    const accountService = {
      listAccounts: jest.fn().mockResolvedValue({
        page: 1,
        pageSize: 5000,
        total: list.length,
        list,
      }),
      streamAccountSnapshots: jest
        .fn()
        .mockImplementation(() => buildChunkStream(list)),
      aggregateHealthCounts: jest.fn().mockReturnValue({
        good: list.filter((item) => item.health === 'good').length,
        warn: list.filter((item) => item.health === 'warn').length,
        bad: list.filter((item) => item.health === 'bad').length,
        total: list.length,
      }),
      getBatchAccountSnapshots: jest.fn().mockResolvedValue(
        new Map(list.map((item) => [item.userid, item])),
      ),
    } as unknown as PlatformAccountService;

    const service = new PlatformOverviewService(
      defaultDataSource as never,
      polyvDataSource as never,
      accountService,
    );
    return { service, accountService };
  };

  it('builds dashboard and health with aggregated metrics', async () => {
    const list = [
      {
        userid: 'u1',
        company: 'A',
        owner: 'n1',
        planName: 'p1',
        storageUsed: 10,
        storageLimit: 100,
        storageUsagePercent: 10,
        trafficUsed: 10,
        trafficLimit: 100,
        trafficUsagePercent: 10,
        daysUntilExpire: 30,
        isExpired: false,
        columnCount: 1,
        customPageCount: 2,
        videoCount: 3,
        health: 'good',
        triggeredRules: [],
        advice: '',
        isInternal: false,
      },
      {
        userid: 'u2',
        company: 'B',
        owner: 'n2',
        planName: 'p2',
        storageUsed: 95,
        storageLimit: 100,
        storageUsagePercent: 95,
        trafficUsed: 90,
        trafficLimit: 100,
        trafficUsagePercent: 90,
        daysUntilExpire: 2,
        isExpired: false,
        columnCount: 3,
        customPageCount: 4,
        videoCount: 5,
        health: 'bad',
        triggeredRules: ['temp-convert-fail-bad'],
        advice: 'check',
        isInternal: false,
      },
    ];
    const { service } = buildService(list);
    jest
      .spyOn(service as any, 'getAssetExtendedSummary')
      .mockResolvedValue({ materialCount: 0, infoCollectionCount: 14 });

    const dashboard = await service.getDashboard();
    expect(dashboard.kpis.find((item) => item.key === 'accountTotal')?.value).toBe(2);
    expect(dashboard.healthDistribution.bad).toBe(1);
    expect(dashboard.topCards).toHaveLength(4);
    expect(dashboard.topCards.find((item) => item.title === '今日内容创建')?.value).toBe(
      '0',
    );
    expect(dashboard.capabilityItems).toHaveLength(5);
    expect(dashboard.capabilityItems[0]).toEqual({
      title: '内容资产治理',
      value: '0',
      label: '今日新增',
      linkText: '内容资产治理',
      linkTo: '/assets',
    });
    expect(dashboard.capabilityItems[3]).toMatchObject({
      title: '观众入口',
      value: '14',
      label: '观众',
      linkTo: '/viewer',
    });
    expect(dashboard.capabilityItems[4]).toMatchObject({
      title: '资源健康',
      value: '1',
      label: '风险',
      linkTo: '/health',
    });

    const riskSignals = await service.getRiskSignals({ page: 1, pageSize: 10 });
    expect(riskSignals.total).toBe(1);
    expect(riskSignals.list).toHaveLength(1);
    expect(riskSignals.list[0].userid).toBe('u2');

    const health = await service.getHealth();
    expect(health.distribution.bad).toBe(1);
    expect(health.miniKpis.find((item) => item.key === 'storageHigh')?.count).toBe(1);
  });

  it('uses video_column total for dashboard column card', async () => {
    const list = [
      {
        userid: 'u1',
        company: 'A',
        owner: 'n1',
        columnCount: 10,
        customPageCount: 0,
        videoCount: 0,
        health: 'good',
        triggeredRules: [],
        advice: '',
      },
      {
        userid: 'u2',
        company: 'B',
        owner: 'n2',
        columnCount: 20,
        customPageCount: 0,
        videoCount: 0,
        health: 'good',
        triggeredRules: [],
        advice: '',
      },
    ];
    const { service } = buildService(list, buildDefaultDataSource(44));
    jest
      .spyOn(service as any, 'getAssetExtendedSummary')
      .mockResolvedValue({ materialCount: 0, infoCollectionCount: 0 });
    jest.spyOn(service as any, 'getTodayCreatedSummary').mockResolvedValue({
      columnCreatedToday: 0,
      customPageCreatedToday: 0,
    });

    const dashboard = await service.getDashboard();
    const columnCard = dashboard.capabilityItems.find(
      (item) => item.title === '专栏列表',
    );

    expect(columnCard?.value).toBe('44');
  });

  it('builds assets summary with material and collection totals', async () => {
    const list = [
      {
        userid: 'u1',
        company: 'A',
        columnCount: 1,
        customPageCount: 2,
        videoCount: 3,
        health: 'good',
      },
      {
        userid: 'u2',
        company: 'B',
        columnCount: 4,
        customPageCount: 5,
        videoCount: 6,
        health: 'warn',
      },
    ];
    const { service } = buildService(list, buildDefaultDataSource(44));
    jest
      .spyOn(service as any, 'getAssetExtendedSummary')
      .mockResolvedValue({ materialCount: 88, infoCollectionCount: 66 });

    const assets = await service.getAssets({});

    expect(assets.summary.columnCount).toBe(44);
    expect(assets.summary.customPageCount).toBe(7);
    expect(assets.summary.videoCount).toBe(9);
    expect(assets.summary.totalAssets).toBe(44 + 7 + 9);
    expect(assets.summary.materialCount).toBe(88);
    expect(assets.summary.infoCollectionCount).toBe(66);
  });

  it('uses video_column total for single-account assets columnCount', async () => {
    const list = [
      {
        userid: 'u1',
        company: 'A',
        columnCount: 2,
        customPageCount: 1,
        videoCount: 3,
        health: 'good',
      },
    ];
    const defaultDataSource = buildDefaultDataSource(7);
    const { service } = buildService(list, defaultDataSource);
    jest
      .spyOn(service as any, 'getAssetExtendedSummary')
      .mockResolvedValue({ materialCount: 0, infoCollectionCount: 0 });

    const assets = await service.getAssets({ userid: 'u1' });

    expect(assets.summary.columnCount).toBe(7);
    const qb = defaultDataSource.createQueryBuilder.mock.results[0].value;
    expect(qb.where).toHaveBeenCalledWith('user.userId = :userId', {
      userId: 'u1',
    });
  });

  it('builds plan usage summary without account list', async () => {
    const list = [
      {
        userid: 'u1',
        company: 'A',
        planName: 'p1',
        storageUsed: 10,
        storageLimit: 100,
        trafficUsed: 20,
        trafficLimit: 200,
      },
      {
        userid: 'u2',
        company: 'B',
        planName: 'p2',
        storageUsed: 30,
        storageLimit: 300,
        trafficUsed: 40,
        trafficLimit: 400,
      },
    ];
    const { service } = buildService(list, {}, buildPolyvDataSource(1820));

    const planUsage = await service.getPlanUsage();

    expect(planUsage.summary.accountCount).toBe(2);
    expect(planUsage.summary.storageUsed).toBe(40);
    expect(planUsage.summary.storageLimit).toBe(400);
    expect(planUsage.summary.trafficUsed).toBe(60);
    expect(planUsage.summary.trafficLimit).toBe(600);
    expect(planUsage.summary.storageCapacityBytes).toBe(40);
    expect(planUsage.summary.monthlyPlaybackFlowBytes).toBe(1820);
    expect(planUsage.metrics).toEqual([
      {
        key: 'storage',
        title: '素材库容量',
        valueBytes: 40,
        tag: '全平台',
      },
      {
        key: 'monthlyFlow',
        title: '视频播放流量',
        valueBytes: 1820,
        tag: '本月',
      },
    ]);
    expect((planUsage as Record<string, unknown>).list).toBeUndefined();
  });

  it('queries monthly platform flow with Shanghai calendar month range', async () => {
    const list = [
      {
        userid: 'u1',
        storageUsed: 10,
        storageLimit: 100,
        trafficUsed: 20,
        trafficLimit: 200,
      },
    ];
    const polyv = buildPolyvDataSource(999);
    const { service } = buildService(list, {}, polyv);

    await service.getPlanUsage();

    const flowQb = polyv.getRepository.mock.results[0].value
      .createQueryBuilder.mock.results[0].value;
    expect(flowQb.where).toHaveBeenCalledWith(
      'flow.indate >= :startDate',
      expect.objectContaining({ startDate: expect.stringMatching(/^\d{4}-\d{2}-01$/) }),
    );
    expect(flowQb.andWhere).toHaveBeenCalledWith(
      'flow.indate <= :endDate',
      expect.objectContaining({ endDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) }),
    );
  });
});
