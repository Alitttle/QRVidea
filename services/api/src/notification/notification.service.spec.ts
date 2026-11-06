/**
 * WS5 验收契约测试 —— 到期 / 流量提醒（NotificationService）
 *
 * 🔴 断言口径的唯一来源：docs/execution-plan.md **§11「D15 最终形态」**（取代 §5.3 与 §10.3）
 *    + CONTEXT.md **D19（扫描集合）/ D20（最终形态）** + D9 / D12 / D16。
 *    **不以当前代码现状为准**：本轮 CodingAgent 正在并行把代码改成 §11 的样子。
 *
 * ══ §11 契约（本文件逐条落）══
 *  §11.1 扫描集合（D19）：查 **cuplayer 库 `user` 表**，条件 `status='NORMAL'` + `openId IS NOT NULL`
 *        + `openId <> ''` + `lastLoginTime` 近 180 天；**不得再以 `cc_user`（点播全量账号）为扫描起点**（`cc_user` 只允许出现在
 *        legacy 回退的单点查询里）；用 TypeORM `stream()` 流式读取，**无 take 分页 / 无页数上限**。
 *        实测支撑（research-notes §16）：total=148,265 / NORMAL=144,943 / NORMAL 且 openId 非空=16,080（11.1%）。
 *  §11.2 PCS 批量（D20）：每批 **≤20** 个 id（业财硬上限仍是 100，单次 HTTP 收成 20 以避免 5s 超时）；`user.userId`
 *        **就是** `customerId` → **零映射**（不得先转 ccUserId）；SPACE 与 TRAFFIC **各一轮**；
 *        返回按 `customerId` 归位；PCS 未返回某账号 → 该账号走 legacy，**不影响同批其他账号**。
 *  §11.3 判定口径（沿用 D9）：到期 **+1 天整天差**命中 30/15/7；流量**总口径** ≥80% → flow_80、
 *        ≥95% → 当天**只发** flow_95；`pendingPackage` 有值 → 到期跳过（`skipped_pending_package`）、
 *        **流量照发**；判定必须走 D16 的唯一真源 `resolveMainInfoPendingPackage`。
 *  §11.4 单阶段：一个 cron（`0 3 * * *`，见 src/worker/corn.notification.spec.ts）里
 *        **扫描 + 命中即发 + 写终态记录**一次做完；**没有** `pending` 状态、**没有** `payload` 列、
 *        **没有**第二个发送阶段入口；批内优先级 `expire_7 > expire_15 > expire_30 > flow_95 > flow_80`
 *        （**不需要全局跨账号排序**）；幂等唯一键 `(userid, type, trigger_date)`（1062 静默）；
 *        43101 → `failed_no_quota` 且**只调一次不重试**；20004/其它 → `failed_other`；
 *        模板未配置 → 只扫描判定并记录、不调微信、不报错刷屏；单账号 / 单批异常隔离。
 *
 * ══ 命名无关的三个手法（沿用上一轮验证有效的做法）══
 *  ① 阶段入口：先从 `src/worker/corn.ts` 反查 cron 实际调用的 `notificationService.<entry>`，
 *     再退回候选名列表；都找不到就抛**可执行错误**（说明契约要求的入口）。
 *  ② 用记录型 mock 记下「调了谁、传了什么」，再按语义断言（不绑定实现的方法名）。
 *  ③ 时间用 `jest.useFakeTimers + setSystemTime` 钉时钟，入口**无参**调用
 *     （计划没规定入口的参数形状，钉时钟比传 `{ now }` 稳）。
 *
 * ══ 这些断言在旧代码（两阶段 / cc_user 粗筛版）上会怎么红（自证不是空断言）══
 *  - 「扫描起点是 cuplayer user 表」→ 旧版查 `cc_user`，userStub.fetchCount === 0 → 红；
 *  - 「cc_user 不做扫描式查询」→ 旧版 `findCandidateCcUsers` 带 take(200) + del=0 + 窗口 → 红；
 *  - 「无 coarseExpireWindow / COARSE_* / usedflow / 0.7 / 37 天窗口」→ 旧版全都有 → 红；
 *  - 「批量 ≤100 + SPACE/TRAFFIC 各一轮 + 零映射 + 不退化成逐个调」→ 旧版逐账号调
 *    `getSpaceItemState(ccUser)` 并先做 `getUnionIdByVodUserId` 映射 → 红；
 *  - 「命中即发（同一次执行内 send + 写 sent）」→ 旧版扫描阶段一次都不调渠道、只写 pending → 红；
 *  - 「记录/源码里没有 pending、没有 payload」→ 旧版两者都有 → 红；
 *  - 「不存在独立发送阶段入口」→ 旧版有 `sendPendingNotifications` → 红。
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { Readable } from 'stream';
import moment from 'moment';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotificationService } from './notification.service';
import { NotificationLog } from './entity/notification-log.entity';
import { NOTIFICATION_CHANNEL } from './notification.constants';
import { NotificationChannel } from './channel/notification-channel';
import {
  NOTIFICATION_APPLET_PAGE,
  NOTIFICATION_TYPE_PRIORITY,
} from '../common/apollo/notification-setting';
import { User } from '../user/entity/user.entity';
import { CcUser } from '../user/entity/cc-user.entity';
import { UserService } from '../user/user.service';
import { PackagetypeService } from '../user/packagetype.service';
import { CommonUserUtilsService } from '../common-user-utils/common-user-utils';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { UnionUserManager } from '../resource-check/union-user-manager.service';
import { PCSApiClient } from '../resource-check/pcs-api-client.service';
import { ResourceItemState } from '../resource-check/resource.types';
import { UserStatus } from '../common/enums/user-status.enum';
import { workerLogger } from '../common/initLogger';
import { resolveMainInfoPendingPackage } from '../resource-check/pending-package-main-info.util';

// 实体在装饰阶段就读 apollo 的库名；jest.setup.ts 的全局 mock 没有 getNotificationSetting，
// 这里补齐（factory 会提升、不能引用外部变量，全部就地字面量）。
jest.mock('../config/runtime-settings', () => ({
  __esModule: true,
  default: {
    on: jest.fn(),
    emit: jest.fn(),
    getNotificationSetting: jest.fn(),
    getWxSetting: jest.fn().mockReturnValue({
      appId: 'wx0837b24523f9e860',
      appSecret: 'test-app-secret',
      envVersion: 'release',
      maxQueueSize: 20,
      expireTime: 300,
      page: 'pages/index/index',
    }),
    getRedisSetting: jest.fn().mockReturnValue({ host: '127.0.0.1', port: 6379 }),
    getRedisSettingWaitUpdated: jest
      .fn()
      .mockResolvedValue({ host: '127.0.0.1', port: 6379 }),
    getVodRedisSetting: jest
      .fn()
      .mockReturnValue({ host: '127.0.0.1', port: 6379 }),
    getVodRedisSettingV2: jest
      .fn()
      .mockReturnValue({ host: '127.0.0.1', port: 6379 }),
    getAliyunSetting: jest.fn().mockReturnValue({
      accessKeyId: '',
      accessKeySecret: '',
      roleArn: '',
      bucket: '',
      endpoint: '',
      definedDomain: '',
    }),
    getRegisterEmailDefaultGenerateTemplate: jest
      .fn()
      .mockReturnValue('polyv-default-%s@polyv.net'),
    isDefaultEmail: jest.fn().mockReturnValue(false),
    getVideoDfnNumMap: jest.fn().mockReturnValue({}),
    getForceUseUseridCatatreeStatusIdxUserIds: jest.fn().mockReturnValue([]),
    getLiveMysqlDatabase: jest.fn().mockReturnValue('livedb'),
    getAnalyticsMysqlDatabase: jest.fn().mockReturnValue('polyv_analytics'),
    getPrimaryMysqlDatabase: jest.fn().mockReturnValue('polyv'),
    getCuplayerMysqlDatabase: jest.fn().mockReturnValue('cuplayer'),
  },
}));

/**
 * D16：main-info 与到期提醒共用**独立**的 `pending-package-main-info.util.ts`
 * （支付侧 `pending-package.util.ts` 保持 master 一字不差，红线见
 * test/unit/payment-code-untouched.spec.ts）。
 * mock 成「可观测代理」：行为仍走真实实现，但能断言 notification 侧确实调了它。
 */
jest.mock('../resource-check/pending-package-main-info.util', () => ({
  ...jest.requireActual('../resource-check/pending-package-main-info.util'),
  resolveMainInfoPendingPackage: jest.fn(),
}));

const realResolvePendingPackage = jest.requireActual(
  '../resource-check/pending-package-main-info.util',
).resolveMainInfoPendingPackage as typeof resolveMainInfoPendingPackage;

const pendingPackageSpy = resolveMainInfoPendingPackage as jest.Mock;

const apolloMock = jest.requireMock('../config/runtime-settings').default as {
  getNotificationSetting: jest.Mock;
};

const notificationServiceSource = readFileSync(
  join(__dirname, 'notification.service.ts'),
  'utf8',
);
const cornSource = readFileSync(join(__dirname, '../worker/corn.ts'), 'utf8');

/** 源码级断言只看代码行：注释里解释「为什么不再两阶段」是允许的 */
const stripComments = (source: string): string =>
  source
    .split('\n')
    .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
    .join('\n');

const notificationServiceCode = stripComments(notificationServiceSource);
const cornCode = stripComments(cornSource);

/** 固定基准：Asia/Shanghai 2026-09-10 10:00（无夏令时），用 fake timers 钉住 */
const NOW = new Date('2026-09-10T02:00:00.000Z');
const TRIGGER_DATE = '2026-09-10';
/** 单次 PCS HTTP 条数（业财硬上限仍是 100；20 是为了落在 5s 超时内） */
const PCS_BATCH_LIMIT = 20;

/** 单阶段入口的候选名（计划只规定行为，没规定方法名） */
const ENTRY_CANDIDATES = [
  'scanAndSendDailyNotifications',
  'runDailyNotifications',
  'processDailyNotifications',
  'scanAndSendDailyNotifications',
  'handleDailyNotifications',
  'sendDailyNotifications',
  'runUsageAndExpireNotifications',
  'scanDailyNotifications', // 旧名被复用为单阶段入口也可接受（只要行为是一次做完）
  'dailyNotifications',
];

const daysFromNow = (days: number, base: Date = NOW): Date => {
  const date = new Date(base);
  date.setDate(date.getDate() + days);
  return date;
};

const safeStringify = (value: unknown): string => {
  try {
    return (
      JSON.stringify(value, (_key, item) => {
        if (item instanceof Date) {
          return item.toISOString();
        }
        if (item instanceof Map) {
          return Object.fromEntries(item);
        }
        return item;
      }) ?? String(value)
    );
  } catch {
    return String(value);
  }
};

/** 批量方法可能收 `User[]` 也可能收 `string[]`，一律抽成 userId 列表 */
const idsOf = (argument: unknown): string[] => {
  if (!Array.isArray(argument)) {
    return [];
  }
  return argument
    .map((item) =>
      typeof item === 'string'
        ? item
        : String((item as any)?.userId ?? (item as any)?.userid ?? ''),
    )
    .filter(Boolean);
};

/** 单个版方法（`getSpaceItemState(ccUser)` 之类）的第一个参数里抽 id */
const idOf = (args: unknown[]): string => {
  const first = args[0] as any;
  if (typeof first === 'string') {
    return first;
  }
  return String(first?.userId ?? first?.userid ?? '');
};

/**
 * 真 Map + 同名自有属性：实现用 `map.get(id)` / `map[id]` / `for...of map` /
 * `Object.keys(map)` 任一种姿势都能读到（§11.2 只规定「按 customerId 索引」，没规定容器类型）。
 */
const indexedStates = (
  entries: Array<[string, ResourceItemState]>,
): Map<string, ResourceItemState> => {
  const map = new Map<string, ResourceItemState>(entries);
  for (const [key, value] of entries) {
    (map as any)[key] = value;
  }
  return map;
};

const buildSpaceState = (
  userId: string,
  expireDate: Date | null,
): ResourceItemState => {
  const state = new ResourceItemState(userId);
  state.setTotal(10 * 1024 * 1024 * 1024);
  state.setDisplayTotalAvailable(5 * 1024 * 1024 * 1024);
  if (expireDate) {
    state.setPackageExpireDate(expireDate);
  }
  return state;
};

const buildFlowState = (
  userId: string,
  total: number,
  available: number,
  detail?: {
    periodAvailable: number;
    tempAvailable: number;
    permanentAvailable: number;
  },
): ResourceItemState => {
  const state = new ResourceItemState(userId);
  state.setTotal(total);
  state.setDisplayTotalAvailable(available);
  if (detail) {
    state.setDisplayDetail({ totalAvailable: available, ...detail });
  }
  return state;
};

/** 不命中任何档位的共享状态（翻页压测用，避免为几万个账号造对象） */
const NEUTRAL_SPACE = buildSpaceState('neutral', null);
const NEUTRAL_FLOW = buildFlowState('neutral', 0, 0);

/** 一个待扫描账号（= cuplayer 库 `user` 表的一行 + 精判要用的资源状况） */
type GivenUser = {
  /** cuplayer user.userId —— §11.2：它**就是** PCS 的 customerId（零映射） */
  userId: string;
  /** 默认 `openid-{userId}`；空串表示没有 openId */
  openId?: string;
  name?: string;
  email?: string;
  telephone?: string;
  status?: string;
  /** 到期日 = NOW + expireDays 天（+1 天口径下剩余 expireDays+1 天）；null = 无到期日 */
  expireDays?: number | null;
  flowTotal?: number;
  flowAvailable?: number;
  flowDetail?: {
    periodAvailable: number;
    tempAvailable: number;
    permanentAvailable: number;
  };
  /** 空间总量/剩余。不传时空间已用 50%，不触发空间预警。 */
  spaceTotal?: number;
  spaceAvailable?: number;
  /** PCS 待开通记录（pendingPackage 判定的输入） */
  waitOpenRecords?: Array<{
    startDate?: string;
    endDate?: string;
    packageName?: string;
  }>;
  /** PCS 批量结果里**不含**该账号（模拟「PCS 未返回」→ 应由 resource-check 走 legacy 回退） */
  omitFromPcs?: boolean;
};

/** 造 N 个不命中任何档位的账号（只看「怎么调 PCS / 怎么翻页」时用） */
const quietUsers = (count: number, prefix = 'user'): GivenUser[] =>
  Array.from({ length: count }, (_, index) => ({
    userId: `${prefix}-${index}`,
    expireDays: null,
    flowTotal: 0,
    flowAvailable: 0,
  }));

/** 造 N 个都命中 expire_7 的账号（看批间隔离 / 刷屏时用） */
const hittingUsers = (count: number, prefix = 'user'): GivenUser[] =>
  Array.from({ length: count }, (_, index) => ({
    userId: `${prefix}-${index}`,
    expireDays: 6,
  }));

describe('NotificationService（WS5：§11 单阶段 + user 表集合 + PCS 批量）', () => {
  let service: NotificationService;

  /** 通用仓储桩：记录全部查询痕迹，按「第几次取页」返回行 */
  type RepoStub = {
    traces: unknown[];
    fetchCount: number;
    lastTake: number;
    pageProvider: (
      pageIndex: number,
      pageSize: number,
    ) => Record<string, unknown>[];
    text: () => string;
    repo: Record<string, jest.Mock>;
  };

  const createRepoStub = (): RepoStub => {
    const stub: RepoStub = {
      traces: [],
      fetchCount: 0,
      lastTake: 50,
      pageProvider: () => [],
      text() {
        return this.traces.map(safeStringify).join('\n');
      },
      repo: {},
    };
    const record = (...args: unknown[]) => {
      stub.traces.push(...args);
    };
    const takePage = (askedSize?: number): Record<string, unknown>[] => {
      const size = askedSize && askedSize > 0 ? askedSize : stub.lastTake;
      stub.lastTake = size;
      const pageIndex = stub.fetchCount++;
      return stub.pageProvider(pageIndex, size) ?? [];
    };
    const createQbStub = () => {
      const qb: Record<string, any> = {};
      for (const method of [
        'select',
        'addSelect',
        'from',
        'where',
        'andWhere',
        'orWhere',
        'orderBy',
        'addOrderBy',
        'groupBy',
        'distinct',
        'limit',
        'offset',
      ]) {
        qb[method] = jest.fn((...args: unknown[]) => {
          record(method, ...args);
          return qb;
        });
      }
      qb.take = jest.fn((size: number) => {
        record('take', size);
        stub.lastTake = Number(size) || stub.lastTake;
        return qb;
      });
      qb.skip = jest.fn((size: number) => {
        record('skip', size);
        return qb;
      });
      qb.setParameter = jest.fn((...args: unknown[]) => {
        record('setParameter', ...args);
        return qb;
      });
      qb.setParameters = jest.fn((...args: unknown[]) => {
        record('setParameters', ...args);
        return qb;
      });
      qb.getMany = jest.fn(async () => takePage());
      qb.getRawMany = jest.fn(async () => takePage());
      qb.getManyAndCount = jest.fn(async () => {
        const rows = takePage();
        return [rows, rows.length];
      });
      qb.getCount = jest.fn(async () => takePage().length);
      qb.getOne = jest.fn(async () => takePage()[0] ?? null);
      /**
       * stream：把 pageProvider 能给出的页一次拼成 Readable。
       * 扫描实现改为 stream 后不再走 getMany/take；pageProvider 仍按「第 N 页」造数。
       */
      qb.stream = jest.fn(async () => {
        record('stream');
        const allRows: Record<string, unknown>[] = [];
        const pageSize = stub.lastTake > 0 ? stub.lastTake : 100;
        let pageIndex = 0;
        for (;;) {
          const page = stub.pageProvider(pageIndex, pageSize) ?? [];
          stub.fetchCount = pageIndex + 1;
          if (!page.length) {
            break;
          }
          allRows.push(...page);
          if (page.length < pageSize) {
            break;
          }
          pageIndex++;
        }
        return Readable.from(
          allRows.map((row) => ({
            userId: row.userId,
            openId: row.openId,
            status: row.status,
            name: row.name,
          })),
        );
      });
      return qb;
    };
    stub.repo = {
      find: jest.fn(async (...args: unknown[]) => {
        record('find', ...args);
        return takePage((args[0] as any)?.take);
      }),
      findBy: jest.fn(async (...args: unknown[]) => {
        record('findBy', ...args);
        return takePage();
      }),
      findAndCount: jest.fn(async (...args: unknown[]) => {
        record('findAndCount', ...args);
        const rows = takePage((args[0] as any)?.take);
        return [rows, rows.length];
      }),
      findOne: jest.fn(async (...args: unknown[]) => {
        record('findOne', ...args);
        return takePage()[0] ?? null;
      }),
      findOneBy: jest.fn(async (...args: unknown[]) => {
        record('findOneBy', ...args);
        return takePage()[0] ?? null;
      }),
      count: jest.fn(async (...args: unknown[]) => {
        record('count', ...args);
        return takePage().length;
      }),
      query: jest.fn(async (...args: unknown[]) => {
        record('query', ...args);
        return takePage();
      }),
      createQueryBuilder: jest.fn((...args: unknown[]) => {
        record('createQueryBuilder', ...args);
        return createQbStub();
      }),
    };
    return stub;
  };

  /** 痕迹里出现过的最大 take/limit（用来区分「分页扫描」与「单点查询」） */
  const maxTake = (stub: RepoStub): number => {
    let max = 0;
    stub.traces.forEach((trace, index) => {
      if ((trace === 'take' || trace === 'limit') && typeof stub.traces[index + 1] === 'number') {
        max = Math.max(max, stub.traces[index + 1] as number);
      }
      if (trace && typeof trace === 'object' && typeof (trace as any).take === 'number') {
        max = Math.max(max, (trace as any).take);
      }
    });
    return max;
  };

  let userStub: RepoStub; // cuplayer 库 user 表（§11.1 的扫描起点）
  let ccUserStub: RepoStub; // 点播库 cc_user（只允许 legacy 单点查询）
  /** notification_log：带一个内存「库」，让幂等断言能真的跑两轮 */
  let logStore: Record<string, any>[];
  let logRepoMock: {
    count: jest.Mock;
    insert: jest.Mock;
    save: jest.Mock;
    find: jest.Mock;
    findOne: jest.Mock;
    update: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let userServiceMock: {
    getCcUserById: jest.Mock;
    getUserById: jest.Mock;
    findUnionUserByEmail: jest.Mock;
    getByOpenId: jest.Mock;
    selectUserByUserId: jest.Mock;
  };
  let unionUserManagerMock: { getUnionIdByVodUserId: jest.Mock };
  let commonUserUtilsMock: { getCcUserId: jest.Mock };
  let resourceMock: Record<string, jest.Mock>;
  let packagetypeMock: { getPackagetype: jest.Mock };
  let pcsMock: { getCoolPackageWaitOpenRecords: jest.Mock };
  let channelMock: { name: string; isEnabled: jest.Mock; send: jest.Mock };

  /** 当前用例给定的账号 */
  let users: GivenUser[] = [];
  /** 批量调用痕迹：{ kind: 'space' | 'traffic', ids: string[] } */
  let batchCalls: Array<{ kind: string; ids: string[] }> = [];
  /** 单个版调用痕迹（用来证明「批量路径没有退化成逐个调」） */
  let singleCalls: Array<{ kind: string; id: string }> = [];
  /** 整批 PCS 失败注入：含这些 id 的批次直接 reject */
  let failingBatchIds: string[] = [];

  const userById = (userId: string): GivenUser | undefined =>
    users.find((user) => user.userId === userId);

  const spaceStateFor = (userId: string): ResourceItemState => {
    const user = userById(userId);
    if (!user) {
      return NEUTRAL_SPACE;
    }
    const expireDate =
      user.expireDays === null || user.expireDays === undefined
        ? null
        : daysFromNow(user.expireDays, new Date());
    if (
      (user.expireDays === null || user.expireDays === undefined) &&
      user.spaceTotal === undefined
    ) {
      return NEUTRAL_SPACE;
    }
    const state = buildSpaceState(userId, expireDate);
    if (user.spaceTotal !== undefined) {
      state.setTotal(user.spaceTotal);
      state.setDisplayTotalAvailable(user.spaceAvailable ?? 0);
    }
    return state;
  };

  const flowStateFor = (userId: string): ResourceItemState => {
    const user = userById(userId);
    if (!user) {
      return NEUTRAL_FLOW;
    }
    return buildFlowState(
      userId,
      user.flowTotal ?? 0,
      user.flowAvailable ?? 0,
      user.flowDetail,
    );
  };

  const toUserRow = (user: GivenUser, index = 0) => ({
    id: index + 1,
    userId: user.userId,
    openId: user.openId ?? `openid-${user.userId}`,
    name: user.name ?? '张三',
    email: user.email ?? `${user.userId}@b.com`,
    // 手机号故意放进扫描行：日志/记录里一旦出现它就是 D5 安全口径被破坏
    telephone: user.telephone ?? '13800138000',
    status: user.status ?? UserStatus.NORMAL,
  });

  const givenUsers = (list: GivenUser[]) => {
    users = list;
    userStub.pageProvider = (pageIndex) =>
      pageIndex === 0 ? list.map(toUserRow) : [];
  };

  /** 批量方法的统一实现：按 ids 造 map，可注入「PCS 未返回」与「整批失败」 */
  const multiImplementation =
    (kind: 'space' | 'traffic') =>
    async (...args: unknown[]): Promise<Map<string, ResourceItemState>> => {
      const ids = idsOf(args[0]);
      batchCalls.push({ kind, ids });
      if (failingBatchIds.some((id) => ids.includes(id))) {
        throw new Error(`pcs batch ${kind} unavailable`);
      }
      const entries = ids
        .filter((id) => !userById(id)?.omitFromPcs)
        .map((id) => [
          id,
          kind === 'space' ? spaceStateFor(id) : flowStateFor(id),
        ]) as Array<[string, ResourceItemState]>;
      return indexedStates(entries);
    };

  /** 写入痕迹 ─────────────────────────────────────────────── */
  const writtenRows = (): Record<string, any>[] => {
    const rows: Record<string, any>[] = [];
    for (const call of [
      ...logRepoMock.insert.mock.calls,
      ...logRepoMock.save.mock.calls,
    ]) {
      const argument = call[0];
      if (Array.isArray(argument)) {
        rows.push(...argument);
      } else if (argument && typeof argument === 'object') {
        rows.push(argument as Record<string, any>);
      }
    }
    return rows;
  };

  const allWriteText = (): string =>
    [
      ...logRepoMock.insert.mock.calls,
      ...logRepoMock.save.mock.calls,
      ...logRepoMock.update.mock.calls,
    ]
      .map(safeStringify)
      .join('\n');

  const writtenStatuses = (): string[] => {
    const statuses: string[] = [];
    for (const row of writtenRows()) {
      if (row.status) {
        statuses.push(String(row.status));
      }
    }
    for (const call of logRepoMock.update.mock.calls) {
      const patch = call[1] as Record<string, unknown> | undefined;
      if (patch?.status) {
        statuses.push(String(patch.status));
      }
    }
    return statuses;
  };

  const rowsOf = (userId: string): Record<string, any>[] =>
    writtenRows().filter(
      (row) => String(row.userid ?? row.userId ?? '') === userId,
    );

  /** 日志痕迹（workerLogger 是 jest.setup.ts 全局 mock 的，类型上看不出来 → 取个宽口径） */
  const mockCalls = (logger: unknown): unknown[][] =>
    (logger as { mock?: { calls?: unknown[][] } })?.mock?.calls ?? [];

  const logText = (): string =>
    [...mockCalls(workerLogger.info), ...mockCalls(workerLogger.error)]
      .map(safeStringify)
      .join('\n');

  /** 单阶段入口解析：① 从 cron 反查 ② 候选名 ③ 抛可执行错误 */
  const resolveEntry = (): string => {
    const fromCron = [...cornCode.matchAll(/notificationService\s*\.\s*(\w+)/g)]
      .map((match) => match[1])
      .find((name) => typeof (service as any)[name] === 'function');
    if (fromCron) {
      return fromCron;
    }
    const fromCandidates = ENTRY_CANDIDATES.find(
      (name) => typeof (service as any)[name] === 'function',
    );
    if (fromCandidates) {
      return fromCandidates;
    }
    throw new Error(
      '§11.4 契约缺失：NotificationService 上找不到「单阶段（扫描+发送一次做完）」入口，' +
        '且 src/worker/corn.ts 的 03:00 cron 也没有调用 notificationService 的任何方法。' +
        `可接受的方法名：${ENTRY_CANDIDATES.join(' / ')}；` +
        '签名不规定参数（本测试用 fake timers 钉时钟后无参调用）。',
    );
  };

  /** 无参调用（时钟已钉在 NOW）：计划没规定入口参数形状，钉时钟比传 { now } 稳 */
  const runTask = async () => (service as any)[resolveEntry()]();

  beforeEach(async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    jest.setSystemTime(NOW);

    users = [];
    batchCalls = [];
    singleCalls = [];
    failingBatchIds = [];
    logStore = [];

    userStub = createRepoStub();
    ccUserStub = createRepoStub();
    // 默认：cc_user 一行都不给（§11.1：它不再是扫描起点；legacy 回退在 resource-check 里）
    ccUserStub.pageProvider = () => [];

    const matchesWhere = (row: Record<string, any>, where: unknown): boolean => {
      if (!where || typeof where !== 'object') {
        return true;
      }
      return Object.entries(where as Record<string, unknown>).every(
        ([key, value]) => {
          const rowValue =
            row[key] ?? row[key === 'triggerDate' ? 'trigger_date' : key];
          return rowValue === value;
        },
      );
    };

    logRepoMock = {
      count: jest.fn(async (options?: any) => {
        const where = options?.where ?? options;
        return logStore.filter((row) => matchesWhere(row, where)).length;
      }),
      insert: jest.fn(async (rows: any) => {
        const list = Array.isArray(rows) ? rows : [rows];
        logStore.push(...list);
        return {
          identifiers: list.map((_row, index) => ({ id: String(index + 1) })),
        };
      }),
      save: jest.fn(async (rows: any) => {
        const list = Array.isArray(rows) ? rows : [rows];
        logStore.push(...list);
        return rows;
      }),
      find: jest.fn(async (options?: any) =>
        logStore.filter((row) => matchesWhere(row, options?.where)),
      ),
      findOne: jest.fn(
        async (options?: any) =>
          logStore.find((row) => matchesWhere(row, options?.where)) ?? null,
      ),
      update: jest.fn(async (criteria: any, patch: any) => {
        for (const row of logStore) {
          if (matchesWhere(row, criteria)) {
            Object.assign(row, patch);
          }
        }
        return { affected: 1 };
      }),
      createQueryBuilder: jest.fn(() => {
        const qb: Record<string, any> = {};
        for (const method of [
          'select',
          'from',
          'where',
          'andWhere',
          'orWhere',
          'orderBy',
          'take',
          'skip',
          'limit',
          'offset',
          'setParameter',
          'setParameters',
        ]) {
          qb[method] = jest.fn(() => qb);
        }
        qb.getMany = jest.fn(async () => logStore);
        qb.getRawMany = jest.fn(async () => logStore);
        qb.getOne = jest.fn(async () => logStore[0] ?? null);
        qb.execute = jest.fn(async () => ({ affected: 1 }));
        return qb;
      }),
    };

    userServiceMock = {
      getCcUserById: jest.fn(async (...args: unknown[]) => ({
        userid: String(args[0] ?? 'cc-user-1'),
        packagetypeid: 3,
      })),
      getUserById: jest.fn(async (...args: unknown[]) => {
        const user = userById(String(args[0] ?? ''));
        return user ? toUserRow(user) : null;
      }),
      findUnionUserByEmail: jest.fn(async (...args: unknown[]) => {
        const email = String(args[0] ?? '');
        const user = users.find((item) => (item.email ?? `${item.userId}@b.com`) === email);
        // §11.2：userId 就是 unionid → 这里回同一个 userId（零映射）
        return user
          ? { unionid: user.userId, vod_userid: `cc-${user.userId}` }
          : null;
      }),
      getByOpenId: jest.fn().mockResolvedValue(null),
      selectUserByUserId: jest.fn(async (...args: unknown[]) => {
        const user = userById(String(args[0] ?? ''));
        return user ? toUserRow(user) : null;
      }),
    };

    unionUserManagerMock = {
      getUnionIdByVodUserId: jest.fn(async (...args: unknown[]) => {
        const ccUserId = String(args[0] ?? '');
        return ccUserId.startsWith('cc-') ? ccUserId.slice(3) : null;
      }),
    };

    commonUserUtilsMock = {
      getCcUserId: jest.fn(
        async (...args: unknown[]) => `cc-${String(args[0] ?? '')}`,
      ),
    };

    resourceMock = {
      // §11.2 新增的批量能力（首选契约名，见计划 §11.2「实现落点」）
      getMultiSpaceItemState: jest.fn(),
      getMultiFlowItemState: jest.fn(),
      getMultiResourceItemState: jest.fn(),
      // 既有单个版：**不得改动其行为**（红线守护见 resource-check/single-api-untouched.spec.ts）
      getSpaceItemState: jest.fn(async (...args: unknown[]) => {
        const id = idOf(args);
        singleCalls.push({ kind: 'space', id });
        return spaceStateFor(id);
      }),
      getFlowItemState: jest.fn(async (...args: unknown[]) => {
        const id = idOf(args);
        singleCalls.push({ kind: 'traffic', id });
        return flowStateFor(id);
      }),
      getResourceItemState: jest.fn(async (...args: unknown[]) => {
        const options = args[0] as any;
        const id = idOf([options?.user ?? options]);
        return options?.resourceCode === 'traffic'
          ? flowStateFor(id)
          : spaceStateFor(id);
      }),
      getResourceItemStateWithCache: jest.fn(async () => NEUTRAL_SPACE),
      countVideoPool: jest.fn().mockResolvedValue(3),
    };

    packagetypeMock = {
      getPackagetype: jest.fn().mockResolvedValue({ id: 3, name: '专业版' }),
    };
    pcsMock = {
      getCoolPackageWaitOpenRecords: jest.fn(async (...args: unknown[]) => {
        const key = String(args[0] ?? '');
        const user = users.find(
          (item) => item.userId === key || item.email === key,
        );
        return user?.waitOpenRecords ?? [];
      }),
    };
    channelMock = {
      name: 'applet_subscribe',
      isEnabled: jest.fn().mockReturnValue(true),
      send: jest.fn().mockResolvedValue({ ok: true, errcode: 0, errmsg: 'ok' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationService,
        // §11.1 扫描起点 = cuplayer 库 user 表；两个连接名都给，避免实现换连接就编译不过
        { provide: getRepositoryToken(User, 'default'), useValue: userStub.repo },
        { provide: getRepositoryToken(User, 'polyv'), useValue: userStub.repo },
        // cc_user 只允许 legacy 单点查询（§11.1 / §11.2）
        { provide: getRepositoryToken(CcUser, 'polyv'), useValue: ccUserStub.repo },
        { provide: getRepositoryToken(CcUser, 'default'), useValue: ccUserStub.repo },
        {
          provide: getRepositoryToken(NotificationLog, 'default'),
          useValue: logRepoMock,
        },
        { provide: UserService, useValue: userServiceMock },
        { provide: UnionUserManager, useValue: unionUserManagerMock },
        { provide: PackagetypeService, useValue: packagetypeMock },
        { provide: CommonUserUtilsService, useValue: commonUserUtilsMock },
        { provide: UserResourceAvailableService, useValue: resourceMock },
        { provide: PCSApiClient, useValue: pcsMock },
        { provide: NOTIFICATION_CHANNEL, useValue: channelMock },
      ],
    })
      // 实现若新增别的依赖，自动给空壳，避免整个 suite 因 DI 编译失败而全红
      .useMocker(() => ({
        find: jest.fn().mockResolvedValue([]),
        findOne: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
        getCcUserId: jest.fn().mockResolvedValue('cc-user-1'),
      }))
      .compile();

    service = module.get(NotificationService);

    // compile() 之后统一复位：DI 阶段的调用不算进断言
    jest.clearAllMocks();
    logStore = [];
    batchCalls = [];
    singleCalls = [];
    failingBatchIds = [];
    userStub.traces = [];
    userStub.fetchCount = 0;
    ccUserStub.traces = [];
    ccUserStub.fetchCount = 0;
    pendingPackageSpy.mockReset();
    pendingPackageSpy.mockImplementation(realResolvePendingPackage);
    apolloMock.getNotificationSetting.mockReturnValue({
      templateId: 'TMPL-1',
      keywordMap: { thing1: 'packageName' },
    });
    channelMock.isEnabled.mockReturnValue(true);
    channelMock.send.mockResolvedValue({ ok: true, errcode: 0, errmsg: 'ok' });
    resourceMock.getMultiSpaceItemState.mockImplementation(
      multiImplementation('space'),
    );
    resourceMock.getMultiFlowItemState.mockImplementation(
      multiImplementation('traffic'),
    );
    resourceMock.getMultiResourceItemState.mockImplementation(
      async (...args: unknown[]) => {
        const resourceCode = String(args[1] ?? '');
        return multiImplementation(
          /traffic/i.test(resourceCode) ? 'traffic' : 'space',
        )(...args);
      },
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  // ─────────────────────────────────────────────────────────────────────────
  // §11.1 扫描集合（D19）
  // ─────────────────────────────────────────────────────────────────────────
  describe('§11.1 扫描集合：cuplayer 库 user 表（status=NORMAL + openId 非空）', () => {
    it('扫描起点是注入的 User 仓储（不是 cc_user）', async () => {
      givenUsers([]);

      await runTask();

      expect(userStub.fetchCount).toBeGreaterThan(0);
    });

    it("查询条件含 status = 'NORMAL'（§11.3：只处理正常主账号）", async () => {
      givenUsers([]);

      await runTask();

      const text = userStub.text();
      expect(text).toMatch(/status/i);
      expect(text).toMatch(/NORMAL/);
    });

    it('只扫描近 180 天内登录过的账号（lastLoginTime 为空或更早的不查 PCS）', async () => {
      givenUsers([]);

      await runTask();

      const text = userStub.text();
      expect(text).toMatch(/lastLoginTime/);
      expect(text).toMatch(/activeSince/);
      const since = moment(NOW).utcOffset('+08:00').subtract(180, 'days');
      expect(text).toContain(since.toISOString());
    });

    it("查询条件含 openId IS NOT NULL 与 openId <> ''（没 openId 根本发不出，D19）", async () => {
      givenUsers([]);

      await runTask();

      const text = userStub.text();
      expect(text).toMatch(/openId/i);
      // IS NOT NULL：QueryBuilder 写法或 find({ where: { openId: Not(IsNull()) } }) 都接受
      expect(text).toMatch(/IS NOT NULL|IsNull|isnotnull/i);
      // <> ''：SQL 写法或 TypeORM 的 Not('') 都接受
      expect(text).toMatch(/<>|!=|Not\(|"_type":\s*"not"/i);
    });

    it('cc_user 不再是扫描起点：happy path 下一次都不查它', async () => {
      givenUsers([
        { userId: 'user-1', expireDays: 6, flowTotal: 1000, flowAvailable: 500 },
      ]);

      await runTask();

      expect(ccUserStub.fetchCount).toBe(0);
    });

    it('cc_user 即使被查也只能是**单点**查询（不得出现粗筛式分页 / 窗口 / 流量比值）', async () => {
      givenUsers([
        { userId: 'user-1', expireDays: 6, flowTotal: 1000, flowAvailable: 500 },
      ]);

      await runTask();

      const text = ccUserStub.text();
      expect(text).not.toMatch(/\bdel\b\s*(=|:)\s*0/i);
      expect(text).not.toMatch(/expirationtime/i);
      expect(text).not.toMatch(/usedflow/i);
      expect(text).not.toMatch(/flowsize/i);
      expect(maxTake(ccUserStub)).toBeLessThanOrEqual(1);
    });

    it('源码里不再有粗筛（coarseExpireWindow / COARSE_* / 流量比值 0.7 / 37 天窗口）', () => {
      expect(notificationServiceCode).not.toMatch(/coarseExpireWindow/i);
      expect(notificationServiceCode).not.toMatch(/COARSE_/);
      expect(notificationServiceCode).not.toMatch(/usedflow/i);
      expect(notificationServiceCode).not.toMatch(/flowsize/i);
      expect(notificationServiceCode).not.toMatch(/0\.7\b/);
      expect(notificationServiceCode).not.toMatch(/\b37\b/);
    });

    it('用 QueryBuilder.stream 流式读取，不使用 take/limit 分页', async () => {
      givenUsers([
        { userId: 'user-1', expireDays: 6, flowTotal: 1000, flowAvailable: 500 },
      ]);

      await runTask();

      const text = userStub.text();
      expect(text).toMatch(/\bstream\b/);
      expect(text).not.toMatch(/\btake\b/);
      expect(text).not.toMatch(/\blimit\b/);
      expect(text).not.toMatch(/cursorOpenId/);
    });

    it('流式结果按批处理：满批继续、尾批不满也处理完（不是一次全捞进内存）', async () => {
      let askedSize = 0;
      userStub.pageProvider = (pageIndex, pageSize) => {
        askedSize = pageSize;
        // stream mock 会把多页拼成一条流；造「满页 + 尾页」验证批处理覆盖全部
        if (pageIndex === 0) {
          return Array.from({ length: pageSize }, (_, index) => ({
            id: index + 1,
            userId: `u-full-${index}`,
            openId: `openid-${index}`,
            status: 'NORMAL',
          }));
        }
        if (pageIndex === 1) {
          return [
            {
              id: 9999,
              userId: 'u-partial',
              openId: 'openid-partial',
              status: 'NORMAL',
            },
          ];
        }
        return [];
      };

      await runTask();

      expect(askedSize).toBeGreaterThan(1);
      // stream 拼了 2 页数据；PCS 按批上限再切
      const spaceBatches = batchCalls.filter((call) => call.kind === 'space');
      const covered = new Set(spaceBatches.flatMap((call) => call.ids));
      expect(covered.size).toBe(askedSize + 1);
      expect(spaceBatches.every((call) => call.ids.length <= PCS_BATCH_LIMIT)).toBe(true);
    });

    it('流式扫描无页数上限：一次 stream 覆盖大量账号（2 万熔断已作废）', async () => {
      const TOTAL = 450;
      userStub.pageProvider = (pageIndex, pageSize) => {
        if (pageIndex > 0) {
          return [];
        }
        return Array.from({ length: TOTAL }, (_, index) => ({
          id: index + 1,
          userId: `u-stream-${index}`,
          openId: `openid-stream-${index}`,
          status: 'NORMAL',
        }));
      };

      await runTask();

      const spaceBatches = batchCalls.filter((call) => call.kind === 'space');
      expect(spaceBatches.length).toBe(Math.ceil(TOTAL / PCS_BATCH_LIMIT));
      const covered = new Set(spaceBatches.flatMap((call) => call.ids));
      expect(covered.size).toBe(TOTAL);
    }, 180_000);

    it('源码里不再有页数上限 / 2 万熔断的**代码**（注释里写「已去掉」是允许的）', () => {
      expect(notificationServiceCode).not.toMatch(
        /SCAN_MAX_PAGES|MAX_SCAN_PAGES|SCAN_PAGE_LIMIT|MAX_PAGES|PAGE_CAP/,
      );
      expect(notificationServiceCode).not.toMatch(
        /(?:const|let|static\s+readonly)\s+\w*(?:MAX|LIMIT|CAP)\w*\s*=\s*(?:400|20000)\b/,
      );
      expect(notificationServiceCode).not.toMatch(
        /(?:>=|>|===)\s*(?:400|20000)\b/,
      );
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // §11.2 PCS 批量（D20）
  // ─────────────────────────────────────────────────────────────────────────
  describe('§11.2 PCS 批量：每批 ≤20、零映射、SPACE 与 TRAFFIC 各一轮、按 customerId 归位', () => {
    it('每批 ≤20 个 id，且 250 个账号全部被覆盖', async () => {
      givenUsers(quietUsers(250));

      await runTask();

      const spaceBatches = batchCalls.filter((call) => call.kind === 'space');
      expect(spaceBatches.length).toBeGreaterThan(0);
      for (const batch of spaceBatches) {
        expect(batch.ids.length).toBeGreaterThan(0);
        expect(batch.ids.length).toBeLessThanOrEqual(PCS_BATCH_LIMIT);
      }
      const covered = new Set(spaceBatches.flatMap((batch) => batch.ids));
      expect(covered.size).toBe(250);
    });

    it('SPACE 与 TRAFFIC 各一轮：同一批账号要调两次（两个不同 resourceCode）', async () => {
      givenUsers(quietUsers(3));

      await runTask();

      const kinds = batchCalls.map((call) => call.kind);
      expect(kinds).toContain('space');
      expect(kinds).toContain('traffic');
      const idsOfKind = (kind: string) =>
        batchCalls
          .filter((call) => call.kind === kind)
          .flatMap((call) => call.ids)
          .sort();
      expect(idsOfKind('space')).toEqual(['user-0', 'user-1', 'user-2']);
      expect(idsOfKind('traffic')).toEqual(['user-0', 'user-1', 'user-2']);
    });

    it('零映射：传给批量的就是 user.userId（不先转 ccUserId、不查 union_user）', async () => {
      givenUsers(quietUsers(3));

      await runTask();

      const ids = batchCalls.flatMap((call) => call.ids);
      expect(ids).toEqual(
        expect.arrayContaining(['user-0', 'user-1', 'user-2']),
      );
      expect(ids.some((id) => id.startsWith('cc-'))).toBe(false);
      expect(commonUserUtilsMock.getCcUserId).not.toHaveBeenCalled();
      expect(unionUserManagerMock.getUnionIdByVodUserId).not.toHaveBeenCalled();
    });

    it('批量路径不退化成逐个调单个版（否则 §11.2 的 322 次/天 又变回 3.2 万次/天）', async () => {
      givenUsers(quietUsers(30));

      await runTask();

      expect(batchCalls.length).toBeGreaterThan(0);
      expect(singleCalls).toEqual([]);
    });

    it('返回按 customerId 归位：PCS 乱序返回时每个账号用的是自己的数（不是按下标对齐）', async () => {
      givenUsers([
        // A：到期日 6 天后（+1 天口径 = 剩余 7 天）→ expire_7
        { userId: 'user-a', expireDays: 6 },
        // B：流量 80% → flow_80
        { userId: 'user-b', expireDays: null, flowTotal: 1000, flowAvailable: 200 },
        // C：什么都不命中
        { userId: 'user-c', expireDays: null, flowTotal: 1000, flowAvailable: 1000 },
      ]);
      // 故意把返回顺序倒过来：按下标对齐的实现会串号
      const reversedImplementation =
        (kind: 'space' | 'traffic') => async (...args: unknown[]) => {
          const ids = idsOf(args[0]);
          batchCalls.push({ kind, ids });
          const entries = [...ids]
            .reverse()
            .map((id) => [
              id,
              kind === 'space' ? spaceStateFor(id) : flowStateFor(id),
            ]) as Array<[string, ResourceItemState]>;
          return indexedStates(entries);
        };
      resourceMock.getMultiSpaceItemState.mockImplementation(
        reversedImplementation('space'),
      );
      resourceMock.getMultiFlowItemState.mockImplementation(
        reversedImplementation('traffic'),
      );

      await runTask();

      const written = writtenRows().map((row) => [
        String(row.userid ?? row.userId),
        String(row.type),
      ]);
      expect(written).toContainEqual(['user-a', 'expire_7']);
      expect(written).toContainEqual(['user-b', 'flow_80']);
      expect(written.some((row) => row[0] === 'user-c')).toBe(false);
      // 归位错了就会出现「user-b 收到 expire_7 / user-a 收到 flow_80」这种串号
      expect(written.some((row) => row[0] === 'user-b' && row[1] === 'expire_7')).toBe(
        false,
      );
      expect(written.some((row) => row[0] === 'user-a' && row[1] === 'flow_80')).toBe(
        false,
      );
    });

    it('PCS 未返回某账号：不影响同批其他账号（该账号由 resource-check 走 legacy 回退）', async () => {
      givenUsers([
        { userId: 'user-missing', expireDays: 6, omitFromPcs: true },
        { userId: 'user-ok', expireDays: 6 },
      ]);

      await expect(runTask()).resolves.not.toThrow();

      expect(rowsOf('user-ok').map((row) => row.type)).toContain('expire_7');
      expect(
        channelMock.send.mock.calls.some(
          (call) => (call[0] as { openId: string }).openId === 'openid-user-ok',
        ),
      ).toBe(true);
      // 缺数的账号最多是「不命中 / 跳过」，绝不能让整批崩掉
      expect(logText()).not.toMatch(
        /Cannot read propert|is not a function|undefined is not/,
      );
    });

    it('整批 PCS 失败：异常被吞 + 记 error 日志，不抛到任务外层', async () => {
      givenUsers([{ userId: 'user-1', expireDays: 6 }]);
      failingBatchIds = ['user-1'];

      await expect(runTask()).resolves.not.toThrow();

      expect(workerLogger.error).toHaveBeenCalled();
      expect(channelMock.send).not.toHaveBeenCalledWith(
        expect.objectContaining({ openId: 'openid-user-1' }),
      );
    });

    it('批间隔离：一批 PCS 失败不影响其它批（250 个账号里只有第一批失败）', async () => {
      const list = hittingUsers(250);
      givenUsers(list);
      // user-0 一定落在第一批（每批 ≤100）→ 只有那一批失败；user-249 一定在别的批
      failingBatchIds = ['user-0'];

      await expect(runTask()).resolves.not.toThrow();

      expect(workerLogger.error).toHaveBeenCalled();
      expect(rowsOf('user-249').map((row) => row.type)).toContain('expire_7');
      expect(rowsOf('user-0')).toEqual([]);
    }, 60_000);
  });

  // ─────────────────────────────────────────────────────────────────────────
  // §11.3 判定口径（沿用 D9）
  // ─────────────────────────────────────────────────────────────────────────
  describe('§11.3 判定口径：+1 天整天差命中 30/15/7；流量总口径 80%/95%', () => {
    it.each([
      [29, 'expire_30'],
      [14, 'expire_15'],
      [6, 'expire_7'],
    ])('到期日在 %i 天后 → 命中 %s 并**当轮就发出去**（单阶段）', async (days, type) => {
      givenUsers([{ userId: 'user-1', expireDays: days as number }]);

      await runTask();

      expect(rowsOf('user-1')).toEqual([
        expect.objectContaining({ type, triggerDate: TRIGGER_DATE }),
      ]);
      expect(channelMock.send).toHaveBeenCalledTimes(1);
    });

    it.each([
      [28, 29],
      [15, 16],
      [7, 8],
      [13, 14],
      [5, 6],
      [30, 31],
      [0, 1],
      [-5, -4],
    ])(
      '到期日在 %i 天后（剩余 %i 天）→ 不命中任何档，不发也不写记录',
      async (days) => {
        givenUsers([{ userId: 'user-1', expireDays: days as number }]);

        await runTask();

        expect(channelMock.send).not.toHaveBeenCalled();
        expect(writtenRows()).toEqual([]);
      },
    );

    it('没有到期日 → 不发到期提醒', async () => {
      givenUsers([{ userId: 'user-1', expireDays: null }]);

      await runTask();

      expect(channelMock.send).not.toHaveBeenCalled();
    });

    it.each([
      [1000, 201, 79.9],
      [1000, 210, 79],
      [1000, 500, 50],
      [1000, 1000, 0],
      [0, 0, 0],
    ])(
      '流量总量 %i、剩余 %i（已用 %p%%）→ 不发流量提醒（79.9% 向下取整不算 80%）',
      async (total, available) => {
        givenUsers([
          {
            userId: 'user-1',
            expireDays: null,
            flowTotal: total as number,
            flowAvailable: available as number,
          },
        ]);

        await runTask();

        expect(
          writtenRows().filter((row) => String(row.type).startsWith('flow_')),
        ).toEqual([]);
      },
    );

    it.each([
      [1000, 200, 'flow_80'], // 80%
      [1000, 199, 'flow_80'], // 80.1%
      [1000, 50, 'flow_95'], // 95%
      [1000, 5, 'flow_95'], // 99.5%
      [1000, 0, 'flow_95'], // 100%
    ])(
      '流量总量 %i、剩余 %i → 发一条 %s（95% 当天只发最高档，不叠加 flow_80）',
      async (total, available, type) => {
        givenUsers([
          {
            userId: 'user-1',
            expireDays: null,
            flowTotal: total as number,
            flowAvailable: available as number,
          },
        ]);

        await runTask();

        expect(writtenRows()).toEqual([expect.objectContaining({ type })]);
        expect(channelMock.send).toHaveBeenCalledTimes(1);
      },
    );

    it.each([
      [1000, 201],
      [1000, 500],
      [0, 0],
    ])(
      '空间总量 %i、剩余 %i → 不发空间提醒（未到 80%，总量为 0 也不算用满）',
      async (total, available) => {
        givenUsers([
          {
            userId: 'user-1',
            expireDays: null,
            spaceTotal: total as number,
            spaceAvailable: available as number,
          },
        ]);

        await runTask();

        expect(
          writtenRows().filter((row) => String(row.type).startsWith('space_')),
        ).toEqual([]);
      },
    );

    it.each([
      [1000, 200, 'space_80'],
      [1000, 50, 'space_95'],
      [1000, 0, 'space_95'],
    ])(
      '空间总量 %i、剩余 %i → 发一条 %s（95% 当天只发最高档，不叠加 space_80）',
      async (total, available, type) => {
        givenUsers([
          {
            userId: 'user-1',
            expireDays: null,
            spaceTotal: total as number,
            spaceAvailable: available as number,
          },
        ]);

        await runTask();

        expect(writtenRows()).toEqual([expect.objectContaining({ type })]);
        expect(channelMock.send).toHaveBeenCalledTimes(1);
        const fields = (channelMock.send.mock.calls[0][0] as { fields: { tip: string } })
          .fields;
        expect(fields.tip).toBe(
          type === 'space_95'
            ? `空间已用${total === 0 ? 0 : Math.floor(((total - available) / total) * 100)}%`
            : '空间已用80%',
        );
      },
    );

    it('流量用**总口径**：主套餐流量用完但还有临时/流量包余额 → 不误报 95%', async () => {
      givenUsers([
        {
          userId: 'user-1',
          expireDays: null,
          flowTotal: 1000,
          flowAvailable: 200,
          flowDetail: {
            periodAvailable: 0,
            tempAvailable: 100,
            permanentAvailable: 100,
          },
        },
      ]);

      await runTask();

      expect(writtenRows()).toEqual([expect.objectContaining({ type: 'flow_80' })]);
    });

    it('同一账号同时命中到期与流量 → 两条记录、两次发送（各自独立幂等）', async () => {
      givenUsers([
        { userId: 'user-1', expireDays: 6, flowTotal: 1000, flowAvailable: 200 },
      ]);

      await runTask();

      expect(rowsOf('user-1').map((row) => row.type).sort()).toEqual([
        'expire_7',
        'flow_80',
      ]);
      expect(channelMock.send).toHaveBeenCalledTimes(2);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // §11.3 pendingPackage（D16 唯一真源）
  // ─────────────────────────────────────────────────────────────────────────
  describe('§11.3 pendingPackage：到期跳过（skipped_pending_package），流量照发', () => {
    const withPendingPackage = (
      records: Array<{
        startDate?: string;
        endDate?: string;
        packageName?: string;
      }>,
    ) => {
      givenUsers([
        {
          userId: 'user-1',
          expireDays: 6,
          flowTotal: 1000,
          flowAvailable: 200,
          waitOpenRecords: records,
        },
      ]);
    };

    it('有待生效套餐 → 到期提醒记 skipped_pending_package 且不发那一条', async () => {
      withPendingPackage([
        { startDate: '2026-09-17', endDate: '2027-09-17', packageName: '专业版续费' },
      ]);

      await runTask();

      const expireRow = rowsOf('user-1').find((row) =>
        String(row.type).startsWith('expire_'),
      );
      expect(expireRow).toBeDefined();
      expect(expireRow?.status).toBe('skipped_pending_package');
      // 只有流量那条被发出去（到期那条的文案里会有到期日 2026-09-16）
      expect(channelMock.send).toHaveBeenCalledTimes(1);
      expect(safeStringify(channelMock.send.mock.calls[0][0])).not.toMatch(
        /2026-09-16/,
      );
    });

    it('已续费只挡到期提醒，流量提醒照发（流量是当期事实）', async () => {
      withPendingPackage([
        { startDate: '2026-09-17', endDate: '2027-09-17', packageName: '续费包' },
      ]);

      await runTask();

      const rows = rowsOf('user-1').map((row) => [
        String(row.type),
        String(row.status),
      ]);
      expect(rows).toContainEqual(['expire_7', 'skipped_pending_package']);
      expect(rows).toContainEqual(['flow_80', 'sent']);
      expect(channelMock.send).toHaveBeenCalledTimes(1);
    });

    it('待生效套餐缺 packageName → 不算已续费（D16：口径以 main-info 为准）', async () => {
      withPendingPackage([{ startDate: '2026-09-17', endDate: '2027-09-17' }]);

      await runTask();

      expect(rowsOf('user-1').map((row) => row.status)).toContain('sent');
    });

    it('待生效套餐缺 endDate → 不算已续费，照常发送', async () => {
      withPendingPackage([{ startDate: '2026-09-17', packageName: '专业版续费' }]);

      await runTask();

      expect(rowsOf('user-1').map((row) => row.status)).toContain('sent');
    });

    it('D16：判定走 resolveMainInfoPendingPackage（唯一真源）', async () => {
      const records = [
        { startDate: '2026-09-17', endDate: '2027-09-17', packageName: '专业版续费' },
      ];
      withPendingPackage(records);

      await runTask();

      expect(pendingPackageSpy).toHaveBeenCalledWith(records);
    });

    it('D16 源码级：从 pending-package-main-info.util 引入，且不自己写 startDate/endDate 组合判断', () => {
      expect(notificationServiceCode).toMatch(
        /resource-check\/pending-package-main-info\.util/,
      );
      expect(notificationServiceCode).toMatch(/resolveMainInfoPendingPackage/);
      expect(notificationServiceCode).not.toMatch(
        /startDate\s*&&\s*\w*\.?endDate/,
      );
      expect(notificationServiceCode).not.toMatch(
        /endDate\s*&&\s*\w*\.?startDate/,
      );
    });

    it('D16 源码级：不依赖支付侧的 pending-package.util（支付代码本期一字不动）', () => {
      expect(notificationServiceCode).not.toMatch(/pending-package\.util/);
      expect(notificationServiceCode).not.toMatch(
        /resolvePendingPackageFromWaitOpenRecords/,
      );
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // §11.4 单阶段：命中即发、无 pending、无 payload、批内优先级
  // ─────────────────────────────────────────────────────────────────────────
  describe('§11.4 单阶段：03:00 一次执行内「扫描 + 命中即发 + 写终态记录」', () => {
    it('命中即发：同一次执行里既调渠道又写记录，且记录状态是终态 sent', async () => {
      givenUsers([{ userId: 'user-1', expireDays: 6 }]);

      await runTask();

      expect(channelMock.send).toHaveBeenCalledTimes(1);
      expect(writtenStatuses()).toContain('sent');
    });

    it('记录里绝不出现 status=pending（两阶段作废）', async () => {
      givenUsers([
        { userId: 'user-1', expireDays: 6, flowTotal: 1000, flowAvailable: 200 },
      ]);

      await runTask();

      expect(writtenStatuses()).not.toContain('pending');
      expect(allWriteText().replace(/skipped_pending_package/g, '')).not.toMatch(
        /pending/i,
      );
    });

    it('记录里没有 payload 字段（列已删除：单阶段内存里就有数据，不需要快照）', async () => {
      givenUsers([{ userId: 'user-1', expireDays: 6 }]);

      await runTask();

      const rows = writtenRows();
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.payload).toBeUndefined();
      }
      expect(allWriteText()).not.toMatch(/payload/i);
    });

    it('源码级：不再有 pending 字面量 / payload / 独立的发送阶段入口', () => {
      expect(notificationServiceCode).not.toMatch(/'pending'/);
      expect(notificationServiceCode).not.toMatch(/payload/i);
      expect(notificationServiceCode).not.toMatch(
        /sendPendingNotifications|dispatchPending|findPendingLogs/,
      );
      const methodNames = Object.getOwnPropertyNames(NotificationService.prototype);
      // hasPendingPackage 是 D16 的合法方法（pendingPackage = 待生效套餐），不算两阶段残留
      expect(
        methodNames.filter(
          (name) => /pending/i.test(name) && !/pendingpackage/i.test(name),
        ),
      ).toEqual([]);
      expect(methodNames.filter((name) => /payload/i.test(name))).toEqual([]);
    });

    it('不再从 notification_log 捞 pending 行来发（发送对象来自本轮扫描的内存数据）', async () => {
      givenUsers([{ userId: 'user-1', expireDays: 6 }]);
      // 库里放一条「上一版遗留」的 pending 行：单阶段实现不该去捞它补发
      logStore.push({
        id: 'legacy-1',
        userid: 'user-legacy',
        type: 'expire_7',
        triggerDate: TRIGGER_DATE,
        status: 'pending',
      });

      await runTask();

      expect(channelMock.send).toHaveBeenCalledTimes(1);
      expect(channelMock.send).not.toHaveBeenCalledWith(
        expect.objectContaining({ openId: 'openid-user-legacy' }),
      );
      expect(allWriteText()).not.toMatch(/user-legacy/);
    });

    it('批内优先级：同一账号命中多条时按 expire_7 > flow_80 发（§11.4：批内排序即可）', async () => {
      givenUsers([
        { userId: 'user-1', expireDays: 6, flowTotal: 1000, flowAvailable: 200 },
      ]);

      await runTask();

      expect(channelMock.send).toHaveBeenCalledTimes(2);
      // ① 写库顺序（单阶段里发送与写记录同序）
      expect(rowsOf('user-1').map((row) => row.type)).toEqual([
        'expire_7',
        'flow_80',
      ]);
      // ② 发送顺序：到期那条带到期日 2026-09-16、流量那条带 80%（能区分时才断言）
      const kinds = channelMock.send.mock.calls.map((call) => {
        const text = safeStringify((call[0] as { fields: unknown }).fields);
        if (text.includes('2026-09-16')) {
          return 'expire';
        }
        if (text.includes('80')) {
          return 'flow';
        }
        return 'unknown';
      });
      if (!kinds.includes('unknown')) {
        expect(kinds).toEqual(['expire', 'flow']);
      }
    });

    it('优先级常量本身就是契约顺序（D12：额度先发先吃）', () => {
      expect([...NOTIFICATION_TYPE_PRIORITY]).toEqual([
        'expire_7',
        'expire_15',
        'expire_30',
        'flow_95',
        'space_95',
        'flow_80',
        'space_80',
      ]);
    });

    it('§11.4 明写**不需要全局跨账号排序**：两个账号各命中一条，任意顺序都算通过', async () => {
      givenUsers([
        { userId: 'user-flow', expireDays: null, flowTotal: 1000, flowAvailable: 200 },
        { userId: 'user-expire', expireDays: 6 },
      ]);

      await runTask();

      expect(channelMock.send).toHaveBeenCalledTimes(2);
      expect(
        channelMock.send.mock.calls
          .map((call) => (call[0] as { openId: string }).openId)
          .sort(),
      ).toEqual(['openid-user-expire', 'openid-user-flow']);
    });

    it('发送带订阅消息落地页 pages/index/index（D11：手机版首页）', async () => {
      givenUsers([{ userId: 'user-1', expireDays: 6 }]);

      await runTask();

      expect(channelMock.send).toHaveBeenCalledWith(
        expect.objectContaining({ page: NOTIFICATION_APPLET_PAGE }),
      );
      expect(NOTIFICATION_APPLET_PAGE).toBe('pages/index/index');
    });

    it('发送的业务字段带「剩余天数 + 到期日」（到期）与「已用比例」（流量）', async () => {
      givenUsers([
        { userId: 'user-1', expireDays: 6, flowTotal: 1000, flowAvailable: 200 },
      ]);

      await runTask();

      const fieldsTexts = channelMock.send.mock.calls.map((call) =>
        safeStringify((call[0] as { fields: unknown }).fields),
      );
      // 字段**名**由 Apollo keywordMap 决定（计划没规定），这里只断言**值**
      const expireFields = fieldsTexts.find((text) => text.includes('2026-09-16'));
      expect(expireFields).toBeDefined();
      expect(expireFields).toMatch(/\b7\b/);
      // amount 位 balance 必须是数字（微信 amount1 不能收「剩余N天」字符串）
      expect(expireFields).toMatch(/"balance":\s*7\b/);
      const flowFields = fieldsTexts.find((text) => !text.includes('2026-09-16'));
      expect(flowFields).toBeDefined();
      expect(flowFields).toMatch(/80/);
      expect(flowFields).toMatch(/"balance":\s*80\b/);
    });

    it('触发日按 Asia/Shanghai（UTC 容器里 17:00Z 已经是次日 01:00）', async () => {
      jest.setSystemTime(new Date('2026-09-10T17:00:00.000Z'));
      givenUsers([{ userId: 'user-1', expireDays: 6 }]);

      await runTask();

      expect(rowsOf('user-1').map((row) => row.triggerDate)).toEqual([
        '2026-09-11',
      ]);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // §11.4 幂等 / 错误码 / 模板未配置 / 异常隔离 / 安全口径
  // ─────────────────────────────────────────────────────────────────────────
  describe('§11.4 幂等、43101/20004、模板未配置、异常隔离', () => {
    it('幂等：同一天重复执行任务，第二轮不再发送（唯一键 userid+type+trigger_date）', async () => {
      givenUsers([{ userId: 'user-1', expireDays: 6 }]);

      await runTask();
      expect(channelMock.send).toHaveBeenCalledTimes(1);

      await runTask();

      expect(channelMock.send).toHaveBeenCalledTimes(1);
      expect(logStore.filter((row) => row.userid === 'user-1')).toHaveLength(1);
    });

    it('幂等：insert 撞唯一键（errno 1062）时静默忽略，不抛错、不重试', async () => {
      givenUsers([{ userId: 'user-1', expireDays: 6 }]);
      logRepoMock.insert.mockRejectedValue(
        Object.assign(new Error('ER_DUP_ENTRY'), { errno: 1062 }),
      );

      await expect(runTask()).resolves.not.toThrow();

      expect(logRepoMock.insert).toHaveBeenCalledTimes(1);
    });

    it('写记录必带唯一键三要素（userid / type / trigger_date）', async () => {
      givenUsers([{ userId: 'user-1', expireDays: 6 }]);

      await runTask();

      const row = writtenRows()[0];
      expect(row.userid ?? row.userId).toBe('user-1');
      expect(row.type).toBe('expire_7');
      expect(row.triggerDate ?? row.trigger_date).toBe(TRIGGER_DATE);
    });

    it('43101（无配额/用户拒绝）→ failed_no_quota + wx_errcode=43101，且只调一次不重试', async () => {
      givenUsers([{ userId: 'user-1', expireDays: 6 }]);
      channelMock.send.mockResolvedValue({
        ok: false,
        errcode: 43101,
        errmsg: 'user refuse to accept the msg',
      });

      await runTask();

      expect(channelMock.send).toHaveBeenCalledTimes(1);
      const text = allWriteText();
      expect(text).toMatch(/failed_no_quota/);
      expect(text).toMatch(/43101/);
      expect(text).not.toMatch(/failed_other/);
    });

    it('20004（主开关关闭）→ failed_other + wx_errcode=20004，同样不重试', async () => {
      givenUsers([{ userId: 'user-1', expireDays: 6 }]);
      channelMock.send.mockResolvedValue({
        ok: false,
        errcode: 20004,
        errmsg: 'user switch off',
      });

      await runTask();

      expect(channelMock.send).toHaveBeenCalledTimes(1);
      const text = allWriteText();
      expect(text).toMatch(/failed_other/);
      expect(text).toMatch(/20004/);
      expect(text).not.toMatch(/failed_no_quota/);
    });

    it('其它 errcode → failed_other，且不重试', async () => {
      givenUsers([{ userId: 'user-1', expireDays: 6 }]);
      channelMock.send.mockResolvedValue({
        ok: false,
        errcode: 40003,
        errmsg: 'invalid openid',
      });

      await runTask();

      expect(channelMock.send).toHaveBeenCalledTimes(1);
      expect(allWriteText()).toMatch(/failed_other/);
    });

    it('渠道抛异常 → 单账号隔离，不影响同批其他账号', async () => {
      givenUsers([
        { userId: 'user-1', expireDays: 6 },
        { userId: 'user-2', expireDays: 6 },
      ]);
      channelMock.send.mockImplementation(async (input: { openId: string }) => {
        if (input.openId === 'openid-user-1') {
          throw new Error('network down');
        }
        return { ok: true, errcode: 0, errmsg: 'ok' };
      });

      await expect(runTask()).resolves.not.toThrow();

      expect(channelMock.send).toHaveBeenCalledTimes(2);
      expect(rowsOf('user-2').map((row) => row.status)).toContain('sent');
    });

    it('模板未配置 → 只扫描判定并记录，不调微信、不记成 sent、不报错刷屏', async () => {
      givenUsers([
        { userId: 'user-1', expireDays: 6, flowTotal: 1000, flowAvailable: 200 },
      ]);
      // 两处开关都关掉：渠道 isEnabled() 与 Apollo templateId（实现读哪一处都覆盖）
      channelMock.isEnabled.mockReturnValue(false);
      apolloMock.getNotificationSetting.mockReturnValue({
        templateId: '',
        keywordMap: {},
      });

      await expect(runTask()).resolves.not.toThrow();

      expect(channelMock.send).not.toHaveBeenCalled();
      expect(workerLogger.error).not.toHaveBeenCalled();
      expect(writtenStatuses()).not.toContain('sent');
      expect(writtenStatuses()).not.toContain('pending');
    });

    it('模板未配置 + 20 个账号全命中 → error 日志一条都不打（不刷屏）', async () => {
      givenUsers(hittingUsers(20));
      channelMock.isEnabled.mockReturnValue(false);
      apolloMock.getNotificationSetting.mockReturnValue({
        templateId: '',
        keywordMap: {},
      });

      await runTask();

      expect(channelMock.send).not.toHaveBeenCalled();
      expect(workerLogger.error).not.toHaveBeenCalled();
      expect(mockCalls(workerLogger.info).length).toBeLessThanOrEqual(5);
    });

    it('扫描到的账号没有 openId（过滤失效 / 刚解绑）→ 不调微信、不记成 sent', async () => {
      givenUsers([{ userId: 'user-1', openId: '', expireDays: 6 }]);

      await runTask();

      expect(channelMock.send).not.toHaveBeenCalledWith(
        expect.objectContaining({ openId: '' }),
      );
      expect(writtenStatuses()).not.toContain('sent');
    });

    it('记录与日志里不含 openId / 手机号（D5 安全口径）', async () => {
      givenUsers([
        {
          userId: 'user-1',
          openId: 'oSECRET-openid-1',
          telephone: '13800138000',
          expireDays: 6,
        },
      ]);
      channelMock.send.mockResolvedValue({
        ok: false,
        errcode: 43101,
        errmsg: 'user refuse to accept the msg',
      });

      await runTask();

      for (const text of [allWriteText(), logText()]) {
        expect(text).not.toMatch(/oSECRET-openid-1/);
        expect(text).not.toMatch(/1[3-9]\d{9}/);
      }
      // 发送本身当然要带 openId（否则发不出去）
      expect(channelMock.send).toHaveBeenCalledWith(
        expect.objectContaining({ openId: 'oSECRET-openid-1' }),
      );
    });

    it('NotificationService 只依赖 NotificationChannel 抽象，不直接调微信 / live 内部接口', () => {
      const channel: NotificationChannel =
        channelMock as unknown as NotificationChannel;

      expect(channel.name).toBe('applet_subscribe');
      expect(typeof channel.isEnabled).toBe('function');
      expect(typeof channel.send).toBe('function');
      expect(notificationServiceCode).not.toMatch(/api\.weixin\.qq\.com/);
      expect(notificationServiceCode).not.toMatch(/subscribe-msg\/send/);
    });

    it('没有命中任何账号时：不发、不写、不报错', async () => {
      givenUsers([
        { userId: 'user-1', expireDays: null, flowTotal: 0, flowAvailable: 0 },
      ]);

      await expect(runTask()).resolves.not.toThrow();

      expect(channelMock.send).not.toHaveBeenCalled();
      expect(writtenRows()).toEqual([]);
      expect(workerLogger.error).not.toHaveBeenCalled();
    });

    it('集合为空（一页都没有）时正常收尾，且不去调 PCS', async () => {
      givenUsers([]);

      await expect(runTask()).resolves.not.toThrow();

      expect(channelMock.send).not.toHaveBeenCalled();
      expect(batchCalls).toEqual([]);
    });
  });
});
