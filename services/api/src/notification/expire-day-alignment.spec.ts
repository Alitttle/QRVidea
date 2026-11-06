/**
 * 硬规则 ② —— 「用量页显示的天数」与「提醒触发的天数」必须是同一个数
 *
 * 对齐关系（docs/execution-plan.md §5.4 验收点 2、CONTEXT.md D9 第 3 条、§11.3）：
 *   `GET /secure/uploadvideo_v2/main-info` 的 remainingDays
 *   == `resolveRemainingDays(到期日, now)`（到期日 **+1 天**后与 now 取整天差，对应 Java 逻辑）
 *   == 到期提醒命中的档位（30 / 15 / 7）。
 *
 * 这条测试把两端放在一起跑同一份 `ResourceItemState`，任何一端改了口径都会红：
 * 客户看到「剩余 30 天」却在第 29 天收到提醒（或反过来）就是这里的断言失败。
 *
 * ══ §11.4 之后提醒侧的入口是**单阶段**（03:00 一个 cron 里扫描 + 命中即发）══
 *  - 集合来自 cuplayer 库 `user` 表（§11.1），资源状况来自 **批量** PCS（§11.2
 *    `getMultiSpaceItemState` / `getMultiFlowItemState`），而 main-info 走的仍是**单个版**
 *    `getSpaceItemState` —— 两条路必须给出同一个到期日口径，这正是本文件要守的；
 *  - 命中即发：档位命中时**同一次执行内**就调渠道并落一条终态记录（不再有 pending 中间态）。
 *
 * 入口名不写死：先从 `src/worker/corn.ts` 的 03:00 cron 反查它调用的
 * `notificationService.<entry>`，再退回候选名列表（找不到就抛可执行错误）。
 * 时间用 fake timers 钉住（`doNotFake: ['nextTick','setImmediate']`），入口无参调用。
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { Readable } from 'stream';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SpaceCheckController } from '../resource-check/space-check.controller';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';
import { UserService } from '../user/user.service';
import { PackagetypeService } from '../user/packagetype.service';
import { CommonUserUtilsService } from '../common-user-utils/common-user-utils';
import { PCSApiClient } from '../resource-check/pcs-api-client.service';
import { ResourceItemState } from '../resource-check/resource.types';
import { resolveRemainingDays } from '../resource-check/remaining-days.util';
import { NotificationService } from './notification.service';
import { NotificationLog } from './entity/notification-log.entity';
import { NOTIFICATION_CHANNEL } from './notification.constants';
import { User } from '../user/entity/user.entity';
import { CcUser } from '../user/entity/cc-user.entity';
import { RequestWithUser } from '../types/request';

const NOW = new Date('2026-09-10T02:00:00.000Z'); // Asia/Shanghai 2026-09-10 10:00
const TRIGGER_DATE = '2026-09-10';
const USER_ID = 'user-1';
const CC_USER_ID = 'cc-user-1';

const cornCode = readFileSync(join(__dirname, '../worker/corn.ts'), 'utf8')
  .split('\n')
  .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
  .join('\n');

const ENTRY_CANDIDATES = [
  'scanAndSendDailyNotifications',
  'runDailyNotifications',
  'processDailyNotifications',
  'handleDailyNotifications',
  'sendDailyNotifications',
  'scanDailyNotifications',
];

const daysFromNow = (days: number, base: Date = new Date()): Date => {
  const date = new Date(base);
  date.setDate(date.getDate() + days);
  return date;
};

const buildSpaceState = (expireDate: Date | null): ResourceItemState => {
  const state = new ResourceItemState(CC_USER_ID);
  state.setTotal(10 * 1024 * 1024 * 1024);
  state.setDisplayTotalAvailable(5 * 1024 * 1024 * 1024);
  if (expireDate) {
    state.setPackageExpireDate(expireDate);
  }
  return state;
};

const buildFlowState = (): ResourceItemState => {
  const state = new ResourceItemState(CC_USER_ID);
  state.setTotal(0);
  state.setDisplayTotalAvailable(0);
  return state;
};

const req = {
  user: { userid: USER_ID, ccUserId: CC_USER_ID, email: 'a@b.com' },
} as unknown as RequestWithUser;

describe('到期天数口径：main-info 与到期提醒完全一致（硬规则 ② / §11.3）', () => {
  let spaceCheckController: SpaceCheckController;
  let notificationService: NotificationService;
  /** 两端共用的同一份资源状况（到期日随用例改） */
  let spaceStateRef: { current: ResourceItemState };
  let channelMock: { name: string; isEnabled: jest.Mock; send: jest.Mock };
  let insertedLogs: Record<string, any>[];
  let userRepoMock: { createQueryBuilder: jest.Mock; find: jest.Mock; findOne: jest.Mock };

  /** 提醒侧的单阶段入口（命名无关解析，见文件头） */
  const resolveEntry = (): string => {
    const fromCron = [...cornCode.matchAll(/notificationService\s*\.\s*(\w+)/g)]
      .map((match) => match[1])
      .find((name) => typeof (notificationService as any)[name] === 'function');
    if (fromCron) {
      return fromCron;
    }
    const fromCandidates = ENTRY_CANDIDATES.find(
      (name) => typeof (notificationService as any)[name] === 'function',
    );
    if (fromCandidates) {
      return fromCandidates;
    }
    throw new Error(
      '§11.4 契约缺失：NotificationService 上找不到单阶段（扫描+发送）入口，' +
        '且 src/worker/corn.ts 的 03:00 cron 也没调 notificationService 的任何方法。' +
        `可接受的方法名：${ENTRY_CANDIDATES.join(' / ')}`,
    );
  };

  beforeEach(async () => {
    // main-info 内部用的是 new Date()，把系统时钟钉在 NOW，两端才是同一个基准
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    jest.setSystemTime(NOW);
    spaceStateRef = { current: buildSpaceState(null) };
    insertedLogs = [];

    // main-info 走**单个版**；提醒扫描走**批量版** —— 两者读同一份 spaceStateRef
    const userResourceAvailableService = {
      getSpaceItemState: jest.fn(async () => spaceStateRef.current),
      getFlowItemState: jest.fn(async () => buildFlowState()),
      getResourceItemState: jest.fn(async () => spaceStateRef.current),
      getResourceItemStateWithCache: jest.fn(async () => spaceStateRef.current),
      getMultiSpaceItemState: jest.fn(async () => {
        const map = new Map<string, ResourceItemState>();
        map.set(USER_ID, spaceStateRef.current);
        (map as any)[USER_ID] = spaceStateRef.current;
        return map;
      }),
      getMultiFlowItemState: jest.fn(async () => {
        const map = new Map<string, ResourceItemState>();
        map.set(USER_ID, buildFlowState());
        (map as any)[USER_ID] = buildFlowState();
        return map;
      }),
      countVideoPool: jest.fn().mockResolvedValue(3),
    };

    const userService = {
      getCcUserById: jest
        .fn()
        .mockResolvedValue({ userid: CC_USER_ID, packagetypeid: 3 }),
      getUserById: jest.fn().mockResolvedValue({
        userId: USER_ID,
        email: 'a@b.com',
        openId: 'openid-1',
        name: '张三',
        status: 'NORMAL',
      }),
      findUnionUserByEmail: jest
        .fn()
        .mockResolvedValue({ unionid: USER_ID, vod_userid: CC_USER_ID }),
    };

    channelMock = {
      name: 'applet_subscribe',
      isEnabled: jest.fn().mockReturnValue(true),
      send: jest.fn().mockResolvedValue({ ok: true, errcode: 0, errmsg: 'ok' }),
    };
    const packagetypeService = {
      getPackagetype: jest.fn().mockResolvedValue({ id: 3, name: '专业版' }),
    };
    const pcsApiClient = {
      getCoolPackageWaitOpenRecords: jest.fn().mockResolvedValue([]),
      getResourceItemStateWithRetry: jest.fn().mockResolvedValue(null),
      getMultiResourceItemStateDetail: jest.fn(async () => new Map()),
    };

    // main-info 用真实 controller（只 mock 数据源）
    spaceCheckController = new SpaceCheckController(
      userResourceAvailableService as unknown as UserResourceAvailableService,
      userService as unknown as UserService,
      packagetypeService as unknown as PackagetypeService,
      pcsApiClient as unknown as PCSApiClient,
    );

    // §11.1：提醒扫描的集合来自 cuplayer 库 user 表（stream 流式读取）
    const userRow = () => ({
      id: 1,
      userId: USER_ID,
      openId: 'openid-1',
      name: '张三',
      email: 'a@b.com',
      status: 'NORMAL',
    });
    const createUserQb = () => {
      let fetched = false;
      const qb: Record<string, any> = {};
      for (const method of [
        'select',
        'addSelect',
        'where',
        'andWhere',
        'orWhere',
        'orderBy',
        'addOrderBy',
        'take',
        'skip',
        'limit',
        'offset',
        'setParameter',
        'setParameters',
      ]) {
        qb[method] = jest.fn(() => qb);
      }
      qb.getMany = jest.fn(async () => {
        const rows = fetched ? [] : [userRow()];
        fetched = true;
        return rows;
      });
      qb.getRawMany = qb.getMany;
      qb.stream = jest.fn(async () => {
        const rows = fetched ? [] : [userRow()];
        fetched = true;
        return Readable.from(
          rows.map((row) => ({
            userId: row.userId,
            openId: row.openId,
            status: row.status,
            name: row.name,
          })),
        );
      });
      return qb;
    };
    userRepoMock = {
      createQueryBuilder: jest.fn(() => createUserQb()),
      find: jest.fn(async () => [userRow()]),
      findOne: jest.fn(async () => userRow()),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationService,
        // 集合起点：cuplayer 库 user 表（§11.1）
        { provide: getRepositoryToken(User, 'default'), useValue: userRepoMock },
        // cc_user 只用于 legacy 回退 / 取套餐名的单点查询（§11.2）
        {
          provide: getRepositoryToken(CcUser, 'polyv'),
          useValue: { find: jest.fn().mockResolvedValue([]), findOne: jest.fn().mockResolvedValue(null) },
        },
        {
          provide: getRepositoryToken(NotificationLog, 'default'),
          useValue: {
            count: jest.fn().mockResolvedValue(0),
            insert: jest.fn(async (log: Record<string, unknown>) => {
              insertedLogs.push(log);
              return { identifiers: [{ id: '1' }] };
            }),
            save: jest.fn(async (log: Record<string, unknown>) => {
              insertedLogs.push(log);
              return log;
            }),
            find: jest.fn().mockResolvedValue([]),
            update: jest.fn().mockResolvedValue({ affected: 1 }),
          },
        },
        { provide: UserService, useValue: userService },
        { provide: PackagetypeService, useValue: packagetypeService },
        {
          provide: CommonUserUtilsService,
          useValue: { getCcUserId: jest.fn().mockResolvedValue(CC_USER_ID) },
        },
        { provide: UserResourceAvailableService, useValue: userResourceAvailableService },
        { provide: PCSApiClient, useValue: pcsApiClient },
        { provide: NOTIFICATION_CHANNEL, useValue: channelMock },
      ],
    })
      // 实现若新增依赖（如 UnionUserManager）给个空壳，避免整个 suite 因 DI 编译失败而全红
      .useMocker(() => ({
        find: jest.fn().mockResolvedValue([]),
        findOne: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
        getCcUserId: jest.fn().mockResolvedValue(CC_USER_ID),
        getVodUserIdsByUnionIds: jest.fn(async () => new Map()),
      }))
      .compile();

    notificationService = module.get(NotificationService);
    channelMock.send.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  /**
   * 提醒侧命中的到期档位（没命中返回 null）。
   * §11.4 单阶段：命中就当轮发出去 + 落一条终态记录，所以这里顺带守住「不是 pending」。
   */
  const notificationExpireType = async (): Promise<string | null> => {
    insertedLogs.length = 0;
    channelMock.send.mockClear();

    await (notificationService as any)[resolveEntry()]();

    const expireLog = insertedLogs.find((log) =>
      String(log.type).startsWith('expire_'),
    );
    if (expireLog) {
      // 单阶段：命中即发 → 状态是终态，绝不是 pending
      expect(expireLog.status).not.toBe('pending');
      expect(expireLog.status).toBe('sent');
      expect(expireLog.triggerDate).toBe(TRIGGER_DATE);
      expect(channelMock.send).toHaveBeenCalledTimes(1);
    } else {
      expect(channelMock.send).not.toHaveBeenCalled();
    }
    return expireLog?.type ?? null;
  };

  it.each([
    [29, 30, 'expire_30'],
    [14, 15, 'expire_15'],
    [6, 7, 'expire_7'],
    [28, 29, null],
    [15, 16, null],
    [7, 8, null],
    [13, 14, null],
    [5, 6, null],
    [30, 31, null],
    [0, 1, null],
    [-3, -2, null],
  ])(
    '到期日在 %i 天后 → main-info 剩余 %i 天，提醒命中 %s（三者同口径）',
    async (days, expectedDays, expectedType) => {
      const expireDate = daysFromNow(days as number);
      spaceStateRef.current = buildSpaceState(expireDate);

      // ① 工具函数（唯一真源）
      expect(resolveRemainingDays(expireDate, NOW)).toBe(expectedDays);

      // ② 用量接口显示的天数（走**单个版** getSpaceItemState）
      const mainInfo = await spaceCheckController.getMainInfo(req);
      expect((mainInfo.data as { remainingDays: number }).remainingDays).toBe(
        expectedDays,
      );

      // ③ 提醒命中的档位（走**批量版** getMultiSpaceItemState + 单阶段发送）
      expect(await notificationExpireType()).toBe(expectedType);
    },
  );

  it('没有到期日时：main-info remainingDays = 0，且不发到期提醒', async () => {
    spaceStateRef.current = buildSpaceState(null);

    const mainInfo = await spaceCheckController.getMainInfo(req);

    expect((mainInfo.data as { remainingDays: number }).remainingDays).toBe(0);
    expect(await notificationExpireType()).toBeNull();
  });

  it('提醒侧读的是**批量** PCS 结果（§11.2），main-info 读的是单个版 —— 两条路同一口径', async () => {
    spaceStateRef.current = buildSpaceState(daysFromNow(6));

    expect(await notificationExpireType()).toBe('expire_7');
    expect(resolveRemainingDays(spaceStateRef.current.getPackageExpireDate(), NOW)).toBe(7);

    const mainInfo = await spaceCheckController.getMainInfo(req);
    expect((mainInfo.data as { remainingDays: number }).remainingDays).toBe(7);
  });
});
