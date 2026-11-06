import { HealthRuleEngine } from './health-rule.engine';
import { HealthRuleSeverity } from './health-rule.types';
import {
  AccountBaseRawRow,
  PlatformAccountService,
  mapPlatformAccountSnapshotRow,
  toPositiveInt,
} from './platform-account.service';

describe('PlatformAccountService mapping', () => {
  const now = new Date('2026-05-21T00:00:00.000Z');
  const healthRuleEngine = new HealthRuleEngine();

  const buildRow = (patch: Partial<AccountBaseRawRow> = {}): AccountBaseRawRow => ({
    userid: 'u-1',
    company: 'Demo Co',
    ownerName: 'Alice',
    packagetypeid: 50,
    planName: 'Pro',
    usedspace: 5 * 1024 * 1024 * 1024,
    space: 10,
    planSpaceLimit: null,
    usedflow: 20,
    flowsize: 100,
    planFlowLimit: null,
    expirationtime: '2026-06-05T00:00:00.000Z',
    validtime: null,
    ...patch,
  });

  const buildOptions = (
    patch: Partial<Parameters<typeof mapPlatformAccountSnapshotRow>[1]> = {},
  ) => ({
    now,
    healthRuleEngine,
    columnCount: 0,
    customPageCount: 0,
    videoCount: 0,
    spaceStatUsage: null,
    availableTraffic: null,
    ...patch,
  });

  it('maps quota usage and count aggregates', () => {
    const result = mapPlatformAccountSnapshotRow(
      buildRow(),
      buildOptions({
        columnCount: 3,
        customPageCount: 2,
        videoCount: 9,
      }),
    );

    expect(result.userid).toBe('u-1');
    expect(result.owner).toBe('Alice');
    expect(result.planName).toBe('Pro');
    expect(result.storageLimit).toBe(10 * 1024 * 1024 * 1024);
    expect(result.storageUsagePercent).toBe(50);
    expect(result.trafficUsagePercent).toBe(20);
    expect(result.columnCount).toBe(3);
    expect(result.customPageCount).toBe(2);
    expect(result.videoCount).toBe(9);
    expect(result.isInternal).toBe(false);
  });

  it('prefers SpaceStat diskspace over cc_user.usedspace', () => {
    const result = mapPlatformAccountSnapshotRow(
      buildRow({ usedspace: 1 }),
      buildOptions({
        spaceStatUsage: 8 * 1024 * 1024 * 1024,
      }),
    );

    expect(result.storageUsed).toBe(8 * 1024 * 1024 * 1024);
    expect(result.storageUsagePercent).toBe(80);
    expect(result.health).toBe(HealthRuleSeverity.WARN);
  });

  it('prefers AvailableTraffic limits and expiration', () => {
    const result = mapPlatformAccountSnapshotRow(
      buildRow({
        flowsize: 100,
        expirationtime: '2026-06-05T00:00:00.000Z',
      }),
      buildOptions({
        availableTraffic: {
          space: 20 * 1024 * 1024 * 1024,
          flow: 200,
          expirationtime: '2026-05-22T00:00:00.000Z',
        },
      }),
    );

    expect(result.storageLimit).toBe(20 * 1024 * 1024 * 1024);
    expect(result.trafficLimit).toBe(200);
    expect(result.daysUntilExpire).toBe(1);
    expect(result.health).toBe(HealthRuleSeverity.WARN);
    expect(result.triggeredRules).toContain('expire-soon-warn');
  });

  it('falls back to cc_user.validtime when expirationtime is missing', () => {
    const result = mapPlatformAccountSnapshotRow(
      buildRow({
        expirationtime: null,
        validtime: '2026-05-01T00:00:00.000Z',
      }),
      buildOptions(),
    );

    expect(result.isExpired).toBe(true);
    expect(result.health).toBe(HealthRuleSeverity.BAD);
  });

  it('marks bad for expired accounts via health engine', () => {
    const result = mapPlatformAccountSnapshotRow(
      buildRow({ expirationtime: '2026-05-01T00:00:00.000Z' }),
      buildOptions(),
    );

    expect(result.isExpired).toBe(true);
    expect(result.health).toBe(HealthRuleSeverity.BAD);
    expect(result.triggeredRules).toContain('expired-bad');
    expect(result.advice).toContain('已过期');
  });

  it('aggregates health counts helper', () => {
    const snapshots = [
      { health: HealthRuleSeverity.GOOD },
      { health: HealthRuleSeverity.WARN },
      { health: HealthRuleSeverity.BAD },
      { health: HealthRuleSeverity.WARN },
    ] as any[];

    const result = PlatformAccountService.prototype.aggregateHealthCounts.call(
      {},
      snapshots,
    );

    expect(result).toEqual({
      good: 1,
      warn: 2,
      bad: 1,
      total: 4,
    });
  });

  it('returns empty map for empty batch userIds', async () => {
    const service = Object.create(PlatformAccountService.prototype) as PlatformAccountService;

    const result = await service.getBatchAccountSnapshots([]);

    expect(result.size).toBe(0);
  });

  it('normalizes page and pageSize to positive integers', () => {
    expect(toPositiveInt('20', 10)).toBe(20);
    expect(toPositiveInt('20.9', 10)).toBe(20);
    expect(toPositiveInt(0, 10)).toBe(10);
    expect(toPositiveInt(-3, 10)).toBe(10);
    expect(toPositiveInt('abc', 10)).toBe(10);
    expect(toPositiveInt(undefined, 10)).toBe(10);
  });

  it('resolveVodUserIdsByCuplayerUserIds keeps cuplayer userIds directly', async () => {
    const service = Object.create(PlatformAccountService.prototype) as PlatformAccountService;

    const vodUserIds = await (service as any).resolveVodUserIdsByCuplayerUserIds([
      'union-1',
      'union-2',
    ]);

    expect(vodUserIds).toEqual(['union-1', 'union-2']);
  });

  it('buildCcUserSnapshotQuery scopes packagetype lookup by vod_userid', () => {
    const andWhere = jest.fn().mockReturnThis();
    const leftJoin = jest.fn().mockReturnThis();
    const where = jest.fn().mockReturnThis();
    const qb = { andWhere, leftJoin, where };
    const service = Object.create(PlatformAccountService.prototype) as PlatformAccountService;
    Object.assign(service, {
      accountBlacklist: [],
      cuplayerDataSource: {
        getRepository: jest.fn().mockReturnValue({
          createQueryBuilder: jest.fn().mockReturnValue(qb),
        }),
      },
    });

    const result = (service as any).buildCcUserSnapshotQuery({}, ['vod-1']);

    expect(result).toBe(qb);
    expect(where).toHaveBeenCalledWith('u.userId IN (:...vodUserIds)', {
      vodUserIds: ['vod-1'],
    });
  });

  it('applies offset/limit pagination on cuplayer user table', async () => {
    const service = Object.create(PlatformAccountService.prototype) as PlatformAccountService;
    const cuplayerQb = {
      getCount: jest.fn().mockResolvedValue(120),
      clone: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      offset: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([{ userId: 'union-1' }]),
    };

    jest
      .spyOn(service as any, 'buildCuplayerUserScopeQuery')
      .mockReturnValue(cuplayerQb);
    jest
      .spyOn(service as any, 'fetchCcUserSnapshotRowsForCuplayerUserIds')
      .mockResolvedValue([]);
    jest.spyOn(service as any, 'buildSnapshotsFromRows').mockResolvedValue([]);

    const result = await service.listAccounts({
      page: '1' as any,
      pageSize: '20' as any,
    });

    expect(cuplayerQb.offset).toHaveBeenCalledWith(0);
    expect(cuplayerQb.limit).toHaveBeenCalledWith(20);
    expect(result.total).toBe(120);
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(20);
    expect(result.list).toEqual([]);
  });

});

