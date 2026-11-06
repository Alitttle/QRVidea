/**
 * §11.2 契约测试 —— `UserResourceAvailableService` 的**批量**资源状况（对齐 vod-core
 * `MultiUserResourceAvailableService`），以及 🔴「既有单个版一字未动」的回归守护。
 *
 * 断言口径：docs/execution-plan.md §11.2 + CONTEXT.md D20 + research-notes §14.4（点播侧批量服务的
 * 流程与容错口径：批量取今日变动量 → 批量取 PCS 快照 → 按 customerId 收成 map → 逐个 resolve；
 * **PCS 没返回 / 单账号解析异常 → 塞回 legacy 列表，不影响整批**）。
 *
 * 要锁的事实：
 *  ① **零映射**：`user.userId`（= `union_user.unionid`）直接当 PCS 的 `customerId`；
 *  ② SPACE / TRAFFIC 各一轮（`getMultiSpaceItemState` → space，`getMultiFlowItemState` → traffic）；
 *  ③ 每批 ≤100（业财上限）；
 *  ④ 结果按**传入的 userId** 索引（调用方 = 提醒扫描，拿 user.userId 直接取）；
 *  ⑤ 今日变动量按 `cc_user.userid`（点播库主键）批量查，`isHandleDailyChange=1` 的账号不查；
 *  ⑥ **legacy 回退**：PCS 未返回某账号 / 单账号解析异常 → 该账号走 `cc_user` legacy 口径，
 *     同批其他账号仍是 PCS 口径，整批不抛；
 *  ⑦ 整批 PCS 不可用（抛异常 / 返回空）→ 该批全部走 legacy，不抛给调用方
 *     （§11.4「批量失败 → 该批走 legacy 回退」）；
 *  ⑧ 🔴 既有单个版（`getSpaceItemState` / `getFlowItemState` / `getResourceItemState` /
 *     `getResourceItemStateWithCache`）行为不变：仍走单个版 PCS 接口 + 单账号缓存，**不调批量**。
 *     （方法体与 master 逐字比对的红线守护见 `single-api-untouched.spec.ts`）
 *
 * 在旧代码上会怎么红：master 的 `UserResourceAvailableService` 没有任何 `getMulti*` 方法 →
 * ①~⑦ 全部红（TypeError: not a function）。
 */
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  UserResourceAvailableService,
  MultiResourceUser,
} from './user-resource-available-service';
import { PCSApiClient, PscApiResponseData } from './pcs-api-client.service';
import { ResourceCodeConst, ResourceItemState } from './resource.types';
import { CcUser } from '../user/entity/cc-user.entity';
import { AvailableTraffic } from '../user/entity/available-traffic.entity';
import { SpaceStatManager } from './space-stat-manager.service';
import { FlowManager } from './flow-manager.service';
import { CacheManagerService } from '../cache-manager/cache-manager.service';
import { UnionUserManager } from './union-user-manager.service';
import { UserConfigManager } from './user-config-manager.service';
import { UserService } from '../user/user.service';
import { ApolloConfigFacade } from './apollo-config-facade.service';
import { CommonUserUtilsService } from '../common-user-utils/common-user-utils';
import { workerLogger } from '../common/initLogger';

// 批量失败会走钉钉告警（生产/预发布才发）；mock 掉避免测试真的发告警
jest.mock('../common/alarm', () => ({ alarm: jest.fn().mockResolvedValue(undefined) }));

/** Redis 用 key → value 的 Map mock（不用全局布尔，才能验抑制窗口的 SET NX 语义） */
const createRedisMock = () => {
  const store = new Map<string, string>();
  return {
    store,
    get: jest.fn(async (key: string) => store.get(key) ?? null),
    set: jest.fn(
      async (key: string, value: string, ...args: unknown[]) => {
        const nx = args.some((arg) => String(arg).toUpperCase() === 'NX');
        if (nx && store.has(key)) {
          return null;
        }
        store.set(key, value);
        return 'OK';
      },
    ),
    setex: jest.fn(async (key: string, _ttl: number, value: string) => {
      store.set(key, value);
      return 'OK';
    }),
    del: jest.fn(async (...keys: string[]) => {
      for (const key of keys) {
        store.delete(key);
      }
      return keys.length;
    }),
    zremrangebyscore: jest.fn().mockResolvedValue(0),
    zrem: jest.fn().mockResolvedValue(0),
    zscanStream: jest.fn(),
  };
};

const PCS_EXPIRE_TS = Date.parse('2026-09-16T00:00:00.000Z');
const LEGACY_EXPIRE = new Date('2026-10-20T00:00:00.000Z');

const snapshotOf = (
  customerId: string,
  overrides: Partial<PscApiResponseData> = {},
): PscApiResponseData => ({
  customerId,
  available: 500,
  permanentAvailable: 100,
  periodAvailable: 300,
  tempAvailable: 100,
  amount: 0,
  hasDeposit: 0,
  univalence: 1,
  total: 1000,
  packageExpireDate: PCS_EXPIRE_TS,
  state: 1,
  isHandleDailyChange: 1,
  ...overrides,
});

/** cuplayer `user` 行（批量入参只需要 userId，但实现也可能收到整个实体） */
const userRow = (userId: string) => ({
  userId,
  openId: `openid-${userId}`,
  name: '张三',
  email: `${userId}@b.com`,
  status: 'NORMAL',
});

/** 点播库 cc_user 行（legacy 回退用） */
const ccUserRow = (vodUserId: string) =>
  ({
    userid: vodUserId,
    space: 2000,
    usedspace: 500,
    flowsize: 1000,
    usedflow: 200,
    expirationtime: LEGACY_EXPIRE,
    packagetypeid: 3,
    del: 0,
  }) as unknown as CcUser;

describe('UserResourceAvailableService 批量能力（§11.2 / D20）', () => {
  let service: UserResourceAvailableService;
  let pcsMock: {
    getMultiResourceItemStateDetail: jest.Mock;
    getResourceItemStateWithRetry: jest.Mock;
    getCoolPackageWaitOpenRecords: jest.Mock;
  };
  let unionUserManagerMock: {
    getVodUserIdsByUnionIds: jest.Mock;
    getVodUserIdByUnionId: jest.Mock;
    getUnionIdByVodUserId: jest.Mock;
  };
  let commonUserUtilsMock: { getCcUserId: jest.Mock };
  let ccUserRepoMock: { find: jest.Mock; findOne: jest.Mock };
  let availableTrafficRepoMock: { findOne: jest.Mock };
  let spaceStatMock: { getSumSpaceOfOneDayBatch: jest.Mock; getSumSpaceOfOneDay: jest.Mock };
  let flowMock: { getSumFlowOfOneDayBatch: jest.Mock; getSumFlowOfOneDay: jest.Mock };
  let cacheMock: {
    getResourceItemStateCache: jest.Mock;
    setResourceItemStateCache: jest.Mock;
    clearResourceItemStateCache: jest.Mock;
  };

  /** PCS 批量返回的快照：key = userId；不在里面的账号 = 「PCS 未返回」 */
  let pcsSnapshots: Map<string, PscApiResponseData>;
  /** PCS 批量调用是否整批失败 */
  let pcsBatchError: Error | null;
  /** union_user 映射：unionId(=userId) → vod_userid；不在里面的账号映射不到 */
  let unionToVod: Map<string, string>;
  /** 能查到的 cc_user 行（按 vod_userid） */
  let ccUserRows: Map<string, CcUser>;
  /** available_traffic 行（按 vod_userid） */
  let trafficRows: Map<string, Record<string, unknown>>;

  const multiCalls = (): Array<{ ids: string[]; resourceCode: unknown }> =>
    pcsMock.getMultiResourceItemStateDetail.mock.calls.map((call) => ({
      ids: (call[0] ?? []) as string[],
      resourceCode: call[1],
    }));

  beforeEach(async () => {
    pcsSnapshots = new Map();
    pcsBatchError = null;
    unionToVod = new Map();
    ccUserRows = new Map();
    trafficRows = new Map();

    pcsMock = {
      getMultiResourceItemStateDetail: jest.fn(async (ids: string[]) => {
        if (pcsBatchError) {
          throw pcsBatchError;
        }
        const result = new Map<string, PscApiResponseData>();
        for (const id of ids ?? []) {
          const snapshot = pcsSnapshots.get(id);
          if (snapshot) {
            result.set(id, snapshot);
          }
        }
        return result;
      }),
      getResourceItemStateWithRetry: jest.fn(async (unionId: string) => {
        const snapshot = pcsSnapshots.get(unionId);
        return snapshot ?? null;
      }),
      getCoolPackageWaitOpenRecords: jest.fn().mockResolvedValue([]),
    };

    unionUserManagerMock = {
      getVodUserIdsByUnionIds: jest.fn(async (unionIds: string[]) => {
        const result = new Map<string, string>();
        for (const unionId of unionIds ?? []) {
          const vodUserId = unionToVod.get(unionId);
          if (vodUserId) {
            result.set(unionId, vodUserId);
          }
        }
        return result;
      }),
      getVodUserIdByUnionId: jest.fn(
        async (unionId: string) => unionToVod.get(unionId) ?? null,
      ),
      getUnionIdByVodUserId: jest.fn(async (vodUserId: string) => {
        for (const [unionId, mapped] of unionToVod) {
          if (mapped === vodUserId) {
            return unionId;
          }
        }
        return null;
      }),
    };

    commonUserUtilsMock = {
      getCcUserId: jest.fn(async (userId: string) => unionToVod.get(userId)),
    };

    // `In([...])` 是 TypeORM 的 FindOperator，内部字段名不属于契约 → 几种形状都兼容
    const wantedIds = (options?: any): string[] => {
      const condition = options?.where?.userid;
      if (Array.isArray(condition)) {
        return condition.map(String);
      }
      const inner = condition?._value ?? condition?.value;
      if (Array.isArray(inner)) {
        return inner.map(String);
      }
      return condition === undefined || condition === null ? [] : [String(condition)];
    };

    ccUserRepoMock = {
      find: jest.fn(async (options?: any) => {
        const wanted = wantedIds(options);
        if (wanted.length) {
          return wanted
            .map((vodUserId) => ccUserRows.get(vodUserId))
            .filter(Boolean) as CcUser[];
        }
        return [...ccUserRows.values()];
      }),
      findOne: jest.fn(async (options?: any) => {
        const vodUserId = options?.where?.userid;
        return (vodUserId && ccUserRows.get(vodUserId)) || null;
      }),
    };

    availableTrafficRepoMock = {
      findOne: jest.fn(async (options?: any) => {
        const vodUserId = options?.where?.userid;
        return (vodUserId && trafficRows.get(vodUserId)) || null;
      }),
    };

    spaceStatMock = {
      getSumSpaceOfOneDayBatch: jest.fn().mockResolvedValue([]),
      getSumSpaceOfOneDay: jest.fn().mockResolvedValue(0),
    };
    flowMock = {
      getSumFlowOfOneDayBatch: jest.fn().mockResolvedValue([]),
      getSumFlowOfOneDay: jest.fn().mockResolvedValue(0),
    };
    cacheMock = {
      getResourceItemStateCache: jest.fn().mockResolvedValue(null),
      setResourceItemStateCache: jest.fn().mockResolvedValue(undefined),
      clearResourceItemStateCache: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserResourceAvailableService,
        { provide: getRepositoryToken(CcUser, 'polyv'), useValue: ccUserRepoMock },
        {
          provide: getRepositoryToken(AvailableTraffic, 'polyv'),
          useValue: availableTrafficRepoMock,
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: createRedisMock(),
        },
        { provide: SpaceStatManager, useValue: spaceStatMock },
        { provide: FlowManager, useValue: flowMock },
        { provide: PCSApiClient, useValue: pcsMock },
        { provide: CacheManagerService, useValue: cacheMock },
        { provide: UnionUserManager, useValue: unionUserManagerMock },
        { provide: UserConfigManager, useValue: {} },
        {
          provide: UserService,
          useValue: { isPcsGrayUser: jest.fn().mockReturnValue(true) },
        },
        {
          provide: ApolloConfigFacade,
          useValue: { getMaximumAvailable: jest.fn().mockReturnValue(1000) },
        },
        { provide: CommonUserUtilsService, useValue: commonUserUtilsMock },
      ],
    })
      // 实现若新增别的依赖，给空壳，避免整个 suite 因 DI 编译失败而全红
      .useMocker(() => ({
        find: jest.fn().mockResolvedValue([]),
        findOne: jest.fn().mockResolvedValue(null),
        getCcUserId: jest.fn().mockResolvedValue(undefined),
      }))
      .compile();

    service = module.get(UserResourceAvailableService);
    jest.clearAllMocks();
    // clearAllMocks 会清掉 isPcsGrayUser 的实现返回值？（mockReturnValue 不会丢，只丢调用记录）
  });

  /** 造 N 个账号：PCS 都返回快照，且都能映射到 cc_user（legacy 兜底可用） */
  const givenAccounts = (
    userIds: string[],
    options: {
      pcsReturns?: (userId: string) => PscApiResponseData | null;
      withCcUser?: boolean;
      withTraffic?: boolean;
    } = {},
  ) => {
    const { pcsReturns, withCcUser = true, withTraffic = true } = options;
    for (const userId of userIds) {
      const snapshot = pcsReturns
        ? pcsReturns(userId)
        : snapshotOf(userId);
      if (snapshot) {
        pcsSnapshots.set(userId, snapshot);
      }
      const vodUserId = `cc-${userId}`;
      unionToVod.set(userId, vodUserId);
      if (withCcUser) {
        ccUserRows.set(vodUserId, ccUserRow(vodUserId));
      }
      if (withTraffic) {
        trafficRows.set(vodUserId, {
          userid: vodUserId,
          space: 2000,
          flow: 1000,
          expirationtime: LEGACY_EXPIRE,
        });
      }
    }
  };

  const asUsers = (userIds: string[]): MultiResourceUser[] =>
    userIds.map((userId) => userRow(userId) as unknown as MultiResourceUser);

  // ─────────────────────────────────────────────────────────────────────────
  // ①②③④ 零映射 / 两个资源项各一轮 / 每批 ≤100 / 按 userId 索引
  // ─────────────────────────────────────────────────────────────────────────
  describe('批量取 PCS：零映射、SPACE 与 TRAFFIC 各一轮、每批 ≤100', () => {
    it('① 零映射：传给 PCS 的就是 user.userId（不先转 ccUserId）', async () => {
      givenAccounts(['u1', 'u2']);

      await service.getMultiSpaceItemState(asUsers(['u1', 'u2']));

      const calls = multiCalls();
      expect(calls).toHaveLength(1);
      expect(calls[0].ids).toEqual(['u1', 'u2']);
      expect(calls[0].ids.some((id) => id.startsWith('cc-'))).toBe(false);
      // PCS 调用本身不需要 id 映射（映射只发生在「今日变动量 / legacy 回退」）
      expect(commonUserUtilsMock.getCcUserId).not.toHaveBeenCalled();
    });

    it('② getMultiSpaceItemState → resourceCode=space；getMultiFlowItemState → traffic', async () => {
      givenAccounts(['u1']);

      await service.getMultiSpaceItemState(asUsers(['u1']));
      await service.getMultiFlowItemState(asUsers(['u1']));

      const calls = multiCalls();
      expect(calls).toHaveLength(2);
      expect(calls[0].resourceCode).toBe(ResourceCodeConst.SPACE);
      expect(calls[1].resourceCode).toBe(ResourceCodeConst.TRAFFIC);
      expect(calls[0].ids).toEqual(['u1']);
      expect(calls[1].ids).toEqual(['u1']);
    });

    it('③ 每批 ≤20：250 个账号 → PCS 收到 13 批，每批 ≤20，并集覆盖 250', async () => {
      const ids = Array.from({ length: 250 }, (_, index) => `u${index}`);
      givenAccounts(ids);

      const result = await service.getMultiSpaceItemState(asUsers(ids));

      const calls = multiCalls();
      expect(calls).toHaveLength(13);
      for (const call of calls) {
        expect(call.ids.length).toBeGreaterThan(0);
        expect(call.ids.length).toBeLessThanOrEqual(20);
      }
      expect(new Set(calls.flatMap((call) => call.ids)).size).toBe(250);
      expect(result.size).toBe(250);
    });

    it('④ 结果按**传入的 userId** 索引，值来自 PCS 快照（total / available / packageExpireDate）', async () => {
      givenAccounts(['u1', 'u2']);
      pcsSnapshots.set('u2', snapshotOf('u2', { total: 9000, available: 4000 }));

      const result = await service.getMultiSpaceItemState(asUsers(['u1', 'u2']));

      expect(result).toBeInstanceOf(Map);
      expect([...result.keys()].sort()).toEqual(['u1', 'u2']);
      expect(result.get('u1')?.getTotal()).toBe(1000);
      expect(result.get('u1')?.getDisplayTotalAvailable()).toBe(500);
      expect(result.get('u2')?.getTotal()).toBe(9000);
      expect(result.get('u2')?.getDisplayTotalAvailable()).toBe(4000);
      expect(result.get('u1')?.getPackageExpireDate()?.getTime()).toBe(PCS_EXPIRE_TS);
      // PCS 口径 = 灰度用户
      expect(result.get('u1')?.isGrayUser()).toBe(true);
    });

    it('⑤ 今日变动量：isHandleDailyChange=0 的账号要减掉当天变动量（按 cc_user.userid 批量查）', async () => {
      givenAccounts(['u1']);
      pcsSnapshots.set(
        'u1',
        snapshotOf('u1', { available: 500, isHandleDailyChange: 0 }),
      );
      spaceStatMock.getSumSpaceOfOneDayBatch.mockResolvedValue([
        { userId: 'cc-u1', sumSpace: 100, sumFlow: 0 },
      ]);

      const result = await service.getMultiSpaceItemState(asUsers(['u1']));

      expect(result.get('u1')?.getDisplayTotalAvailable()).toBe(400);
      // 查本地今日变动量用的是**点播库主键**（flow / space_stat 表按 cc_user.userid 存）
      expect(spaceStatMock.getSumSpaceOfOneDayBatch).toHaveBeenCalledWith(
        ['cc-u1'],
        expect.any(Date),
      );
    });

    it('⑤ 今日变动量：isHandleDailyChange=1（PCS 已算好）→ 不查本地库', async () => {
      givenAccounts(['u1']);
      pcsSnapshots.set(
        'u1',
        snapshotOf('u1', { available: 500, isHandleDailyChange: 1 }),
      );

      const result = await service.getMultiSpaceItemState(asUsers(['u1']));

      expect(result.get('u1')?.getDisplayTotalAvailable()).toBe(500);
      expect(spaceStatMock.getSumSpaceOfOneDayBatch).not.toHaveBeenCalled();
    });

    it('⑤ 流量侧同理：isHandleDailyChange=0 → 减掉 flow 表当天用量', async () => {
      givenAccounts(['u1']);
      pcsSnapshots.set(
        'u1',
        snapshotOf('u1', { total: 1000, available: 500, isHandleDailyChange: 0 }),
      );
      flowMock.getSumFlowOfOneDayBatch.mockResolvedValue([
        { userId: 'cc-u1', sumFlow: 50, sumSpace: 0 },
      ]);

      const result = await service.getMultiFlowItemState(asUsers(['u1']));

      expect(result.get('u1')?.getDisplayTotalAvailable()).toBe(450);
      expect(flowMock.getSumFlowOfOneDayBatch).toHaveBeenCalledWith(
        ['cc-u1'],
        expect.any(Date),
      );
    });

    it('空入参 → 不调 PCS，返回空 Map', async () => {
      await expect(service.getMultiSpaceItemState([])).resolves.toEqual(new Map());
      expect(pcsMock.getMultiResourceItemStateDetail).not.toHaveBeenCalled();
    });

    it('重复 userId 只算一个（不白占 100 的额度）', async () => {
      givenAccounts(['u1']);

      const result = await service.getMultiSpaceItemState(
        asUsers(['u1', 'u1']),
      );

      expect(multiCalls()[0].ids).toEqual(['u1']);
      expect(result.size).toBe(1);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // ⑥⑦ legacy 回退（PCS 未返回 / 单账号异常 / 整批失败）
  // ─────────────────────────────────────────────────────────────────────────
  describe('legacy 回退：PCS 缺失 / 单账号异常 / 整批失败都不影响同批其他账号', () => {
    it('⑥ PCS 未返回某账号 → 该账号走 legacy（cc_user 口径），同批其他账号仍是 PCS 口径', async () => {
      givenAccounts(['u1', 'u2', 'u3'], {
        pcsReturns: (userId) => (userId === 'u2' ? null : snapshotOf(userId)),
      });

      const result = await service.getMultiSpaceItemState(
        asUsers(['u1', 'u2', 'u3']),
      );

      expect([...result.keys()].sort()).toEqual(['u1', 'u2', 'u3']);
      // u2 = legacy：非灰度、总量与到期日来自点播库（available_traffic）
      expect(result.get('u2')?.isGrayUser()).toBe(false);
      expect(result.get('u2')?.getTotal()).toBe(2000);
      expect(result.get('u2')?.getPackageExpireDate()?.getTime()).toBe(
        LEGACY_EXPIRE.getTime(),
      );
      // u1 / u3 = PCS：灰度、值来自快照
      expect(result.get('u1')?.isGrayUser()).toBe(true);
      expect(result.get('u1')?.getTotal()).toBe(1000);
      expect(result.get('u3')?.isGrayUser()).toBe(true);
    });

    it('⑥ legacy 回退查的是 cc_user（按映射到的 vod userid），不是又打一次 PCS', async () => {
      givenAccounts(['u1', 'u2'], {
        pcsReturns: (userId) => (userId === 'u2' ? null : snapshotOf(userId)),
      });

      await service.getMultiSpaceItemState(asUsers(['u1', 'u2']));

      expect(ccUserRepoMock.find).toHaveBeenCalled();
      const queriedText = JSON.stringify(
        ccUserRepoMock.find.mock.calls.map((call) => call[0]?.where ?? null),
      );
      expect(queriedText).toMatch(/cc-u2/);
      // PCS 只被调了一次（u2 没有触发第二次 PCS 单点调用）
      expect(multiCalls()).toHaveLength(1);
      expect(pcsMock.getResourceItemStateWithRetry).not.toHaveBeenCalled();
    });

    it('⑥ 流量侧 legacy 回退：总量取 cc_user/available_traffic 的 flow，可用量 = flow - usedflow', async () => {
      givenAccounts(['u1'], { pcsReturns: () => null });

      const result = await service.getMultiFlowItemState(asUsers(['u1']));

      expect(result.get('u1')?.isGrayUser()).toBe(false);
      expect(result.get('u1')?.getTotal()).toBe(1000);
      expect(result.get('u1')?.getDisplayTotalAvailable()).toBe(800);
    });

    it('⑥ 单账号解析异常 → 该账号回退 legacy + 记 error 日志，整批不抛', async () => {
      givenAccounts(['u1', 'u2']);
      // u2 的快照在解析时抛异常（模拟脏数据：读 total 就炸）
      pcsSnapshots.set(
        'u2',
        new Proxy(snapshotOf('u2'), {
          get(target, property) {
            if (property === 'total') {
              throw new Error('dirty pcs payload');
            }
            return (target as any)[property];
          },
        }),
      );

      const result = await service.getMultiSpaceItemState(asUsers(['u1', 'u2']));

      expect(result.get('u1')?.isGrayUser()).toBe(true);
      expect(result.get('u2')?.isGrayUser()).toBe(false);
      expect(result.get('u2')?.getTotal()).toBe(2000);
      expect(workerLogger.error).toHaveBeenCalled();
    });

    it('⑥ 映射不到 cc_user 的账号 → 结果里没有它（调用方按「资源状况未知」跳过），不抛', async () => {
      givenAccounts(['u1', 'u2'], {
        pcsReturns: (userId) => (userId === 'u2' ? null : snapshotOf(userId)),
        withCcUser: false,
      });
      // u1 有 PCS 快照所以不需要 cc_user；u2 既没快照也没 cc_user 行
      ccUserRows.clear();

      const result = await service.getMultiSpaceItemState(asUsers(['u1', 'u2']));

      expect(result.has('u1')).toBe(true);
      expect(result.has('u2')).toBe(false);
    });

    it('⑦ 整批 PCS 抛异常 → 该批全部走 legacy，不抛给调用方', async () => {
      givenAccounts(['u1', 'u2', 'u3']);
      pcsBatchError = new Error('pcs down');

      const result = await service.getMultiSpaceItemState(
        asUsers(['u1', 'u2', 'u3']),
      );

      expect(result.size).toBe(3);
      for (const userId of ['u1', 'u2', 'u3']) {
        expect(result.get(userId)?.isGrayUser()).toBe(false);
        expect(result.get(userId)?.getTotal()).toBe(2000);
      }
    });

    it('⑦ 整批 PCS 返回空 → 同样全部走 legacy（口径与「未返回该账号」一致）', async () => {
      givenAccounts(['u1', 'u2']);
      pcsSnapshots.clear();

      const result = await service.getMultiSpaceItemState(asUsers(['u1', 'u2']));

      expect(result.size).toBe(2);
      expect(result.get('u1')?.isGrayUser()).toBe(false);
      expect(result.get('u2')?.isGrayUser()).toBe(false);
    });

    it('⑦ 一批失败不影响另一批：第一批 PCS 挂、第二批正常', async () => {
      const ids = Array.from({ length: 150 }, (_, index) => `u${index}`);
      givenAccounts(ids);
      pcsMock.getMultiResourceItemStateDetail.mockImplementation(
        async (batchIds: string[]) => {
          if (batchIds.includes('u0')) {
            throw new Error('pcs down for first batch');
          }
          const result = new Map<string, PscApiResponseData>();
          for (const id of batchIds) {
            const snapshot = pcsSnapshots.get(id);
            if (snapshot) {
              result.set(id, snapshot);
            }
          }
          return result;
        },
      );

      const resultMap = await service.getMultiSpaceItemState(asUsers(ids));

      expect(resultMap.size).toBe(150);
      // 第一批（含 u0）走 legacy
      expect(resultMap.get('u0')?.isGrayUser()).toBe(false);
      // 后面批（u100 起）仍是 PCS 口径
      expect(resultMap.get('u149')?.isGrayUser()).toBe(true);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // ⑧ 🔴 既有单个版行为不变（main-info / 上传前 space-check 在用）
  // ─────────────────────────────────────────────────────────────────────────
  describe('⑧ 🔴 既有单个版不受批量新增影响（红线，见 single-api-untouched.spec.ts）', () => {
    const ccUser = ccUserRow('cc-u1');

    it('getSpaceItemState 仍走单个版 PCS 接口（getResourceItemStateWithRetry），不调批量', async () => {
      givenAccounts(['u1']);
      unionToVod.set('cc-u1', 'cc-u1'); // 单个版按 cc_user.userid 反查 unionId
      pcsSnapshots.set('u1', snapshotOf('u1'));
      unionUserManagerMock.getUnionIdByVodUserId.mockResolvedValue('u1');

      const state = await service.getSpaceItemState(ccUser);

      expect(pcsMock.getResourceItemStateWithRetry).toHaveBeenCalledWith(
        'u1',
        ResourceCodeConst.SPACE,
      );
      expect(pcsMock.getMultiResourceItemStateDetail).not.toHaveBeenCalled();
      expect(state).toBeInstanceOf(ResourceItemState);
      expect(state.getTotal()).toBe(1000);
      expect(state.getDisplayTotalAvailable()).toBe(500);
      expect(state.isGrayUser()).toBe(true);
    });

    it('getSpaceItemState 仍读写单账号缓存（key 由 CacheManager 内部构造，格式不得改）', async () => {
      givenAccounts(['u1']);
      unionUserManagerMock.getUnionIdByVodUserId.mockResolvedValue('u1');
      pcsSnapshots.set('u1', snapshotOf('u1'));

      await service.getSpaceItemState(ccUser);

      expect(cacheMock.getResourceItemStateCache).toHaveBeenCalledWith(
        'cc-u1',
        ResourceCodeConst.SPACE,
      );
      expect(cacheMock.setResourceItemStateCache).toHaveBeenCalledWith(
        'cc-u1',
        ResourceCodeConst.SPACE,
        expect.objectContaining({ customerId: 'u1' }),
      );
    });

    it('getFlowItemState 仍走单个版（traffic），不调批量', async () => {
      givenAccounts(['u1']);
      unionUserManagerMock.getUnionIdByVodUserId.mockResolvedValue('u1');
      pcsSnapshots.set('u1', snapshotOf('u1', { total: 1000, available: 300 }));

      const state = await service.getFlowItemState(ccUser);

      expect(pcsMock.getResourceItemStateWithRetry).toHaveBeenCalledWith(
        'u1',
        ResourceCodeConst.TRAFFIC,
      );
      expect(pcsMock.getMultiResourceItemStateDetail).not.toHaveBeenCalled();
      expect(state.getDisplayTotalAvailable()).toBe(300);
    });

    it('getResourceItemState 仍按 options.resourceCode 分流，且不调批量', async () => {
      givenAccounts(['u1']);
      unionUserManagerMock.getUnionIdByVodUserId.mockResolvedValue('u1');
      pcsSnapshots.set('u1', snapshotOf('u1'));

      await service.getResourceItemState({
        user: ccUser,
        resourceCode: ResourceCodeConst.SPACE,
      });

      expect(pcsMock.getResourceItemStateWithRetry).toHaveBeenCalledWith(
        'u1',
        ResourceCodeConst.SPACE,
      );
      expect(pcsMock.getMultiResourceItemStateDetail).not.toHaveBeenCalled();
    });

    it('getResourceItemStateWithCache(forceRefreshCache=true) 仍跳过缓存直接打 PCS 单个版', async () => {
      givenAccounts(['u1']);
      unionUserManagerMock.getUnionIdByVodUserId.mockResolvedValue('u1');
      pcsSnapshots.set('u1', snapshotOf('u1'));

      await service.getResourceItemStateWithCache({
        user: ccUser,
        resourceCode: ResourceCodeConst.SPACE,
        forceRefreshCache: true,
      });

      expect(cacheMock.getResourceItemStateCache).not.toHaveBeenCalled();
      expect(pcsMock.getResourceItemStateWithRetry).toHaveBeenCalledWith(
        'u1',
        ResourceCodeConst.SPACE,
      );
      expect(pcsMock.getMultiResourceItemStateDetail).not.toHaveBeenCalled();
    });

    it('单个版 PCS 拿不到快照时仍回退 legacy（既有容错不变）', async () => {
      unionToVod.set('cc-u1', 'cc-u1');
      trafficRows.set('cc-u1', {
        userid: 'cc-u1',
        space: 2000,
        flow: 1000,
        expirationtime: LEGACY_EXPIRE,
      });
      unionUserManagerMock.getUnionIdByVodUserId.mockResolvedValue('u1');
      pcsSnapshots.clear();

      const state = await service.getSpaceItemState(ccUser);

      expect(state.isGrayUser()).toBe(false);
      expect(state.getTotal()).toBe(2000);
      expect(state.getPackageExpireDate()?.getTime()).toBe(LEGACY_EXPIRE.getTime());
    });
  });
});
