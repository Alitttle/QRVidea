/**
 * WS4 验收契约测试（服务端面）—— `GET /secure/uploadvideo_v2/main-info` 与 `space-check`
 *
 * 手机版首页 / 「我的」页 / 上传前空间校验都吃这两个**现成**接口（docs/execution-plan.md §4、§2.2 步骤②），
 * 所以这里把它们当作手机版的契约锁住：
 *   - main-info 必须给出 spaceUsage / flowUsage（含 periodAvailable 主套餐、tempAvailable 临时、
 *     permanentAvailable 流量包）/ totalVideos / packageType / serviceExpiration / remainingDays / pendingPackage；
 *   - remainingDays 走「到期日 +1 天」口径（D9 第 3 条），负数 = 已过期（小程序三态里的 expired），
 *     非有限数不会出现（无到期日时是 0 → 小程序按 available/未知处理）；
 *   - pendingPackage = 已开通待生效套餐（D9 第 4 条「已续费不打扰」的判定输入）；
 *   - space-check 返回 isExceed 与 residualSpaceFormat（上传前拦截空间不足，D7 三处强制之一）；
 *   - 两个接口都在 ManageAuthGuard 之下（T6：手机版统一 x-auth-token）。
 */
import 'reflect-metadata';
import { readFileSync } from 'fs';
import { join } from 'path';
import { HttpException, RequestMethod } from '@nestjs/common';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { SpaceCheckController } from './space-check.controller';
import { UserResourceAvailableService } from './user-resource-available-service';
import { UserService } from '../user/user.service';
import { PackagetypeService } from '../user/packagetype.service';
import { PCSApiClient } from './pcs-api-client.service';
import { ResourceItemState } from './resource.types';
import { resolveRemainingDays } from './remaining-days.util';
import { RequestWithUser } from '../types/request';

const PATH_METADATA = 'path';
const METHOD_METADATA = 'method';
const GUARDS_METADATA = '__guards__';

/**
 * 钉住的基准时间（Asia/Shanghai 上午 10 点，无夏令时）。
 *
 * ⚠️ 本文件的到期日用例必须钉时钟：main-info 内部用 `new Date()`（真实时钟）算 remainingDays，
 * 而到期日是「当前时间 + n 天」构造的 —— 两次取时间差 1ms，`Math.floor` 口径就会差一天
 * （上一轮的结构性 flaky：期望 7 得到 6、期望 -2 得到 -3）。
 */
const NOW = new Date('2026-09-10T02:00:00.000Z');

const daysFromNow = (days: number, base: Date = NOW): Date => {
  const date = new Date(base);
  date.setDate(date.getDate() + days);
  return date;
};

const GB = 1024 * 1024 * 1024;
/** 500MB（D7 口径：1MB = 1024*1024）—— 这里只是当「待上传文件大小」的入参 */
const FILE_SIZE_500MB = 524288000;

const req = {
  user: { userid: 'user-1', ccUserId: 'cc-user-1', email: 'kubo@polyv.com' },
} as unknown as RequestWithUser;

/**
 * 到期日一律以钉住的 NOW 为基准构造（时钟已用 fake timers 钉死），
 * 这样不管什么时候跑用例，「6 天后到期」都等于「剩余 7 天」（+1 天口径）。
 */
const expireAfterDays = (days: number): Date => daysFromNow(days);

const buildState = (options: {
  total: number;
  available: number;
  expireDate?: Date | null;
  detail?: { periodAvailable: number; tempAvailable: number; permanentAvailable: number };
}): ResourceItemState => {
  const state = new ResourceItemState('cc-user-1');
  state.setTotal(options.total);
  state.setDisplayTotalAvailable(options.available);
  if (options.expireDate) {
    state.setPackageExpireDate(options.expireDate);
  }
  if (options.detail) {
    state.setDisplayDetail({ totalAvailable: options.available, ...options.detail });
  }
  return state;
};

describe('SpaceCheckController（WS4：手机版用量 / 套餐 / 到期）', () => {
  let controller: SpaceCheckController;
  let resourceMock: {
    getSpaceItemState: jest.Mock;
    getFlowItemState: jest.Mock;
    countVideoPool: jest.Mock;
  };
  let userServiceMock: { getCcUserById: jest.Mock; findUnionUserByEmail: jest.Mock };
  let packagetypeMock: { getPackagetype: jest.Mock };
  let pcsMock: { getCoolPackageWaitOpenRecords: jest.Mock };

  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    jest.setSystemTime(NOW);

    resourceMock = {
      getSpaceItemState: jest.fn().mockResolvedValue(
        buildState({ total: 100 * GB, available: 40 * GB }),
      ),
      getFlowItemState: jest.fn().mockResolvedValue(
        buildState({ total: 1000 * GB, available: 500 * GB }),
      ),
      countVideoPool: jest.fn().mockResolvedValue(12),
    };
    userServiceMock = {
      getCcUserById: jest
        .fn()
        .mockResolvedValue({ userid: 'cc-user-1', packagetypeid: 3 }),
      findUnionUserByEmail: jest.fn().mockResolvedValue(null),
    };
    packagetypeMock = {
      getPackagetype: jest.fn().mockResolvedValue({ id: 3, name: '专业版' }),
    };
    pcsMock = { getCoolPackageWaitOpenRecords: jest.fn().mockResolvedValue([]) };

    controller = new SpaceCheckController(
      resourceMock as unknown as UserResourceAvailableService,
      userServiceMock as unknown as UserService,
      packagetypeMock as unknown as PackagetypeService,
      pcsMock as unknown as PCSApiClient,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('两个接口都在 ManageAuthGuard 之下（手机版统一 x-auth-token，T6）', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, SpaceCheckController) as unknown[];

    expect(guards).toContain(ManageAuthGuard);
    expect(Reflect.getMetadata(PATH_METADATA, SpaceCheckController)).toBe(
      'secure/uploadvideo_v2',
    );
    expect(
      Reflect.getMetadata(METHOD_METADATA, SpaceCheckController.prototype.getMainInfo),
    ).toBe(RequestMethod.GET);
    expect(Reflect.getMetadata(PATH_METADATA, SpaceCheckController.prototype.getMainInfo)).toBe(
      'main-info',
    );
    expect(
      Reflect.getMetadata(PATH_METADATA, SpaceCheckController.prototype.checkAvailSpace),
    ).toBe('space-check');
  });

  describe('main-info 返回结构（手机版首页直接消费）', () => {
    it('字段齐全：spaceUsage / flowUsage / totalVideos / packageType / serviceExpiration / remainingDays / pendingPackage', async () => {
      const result = await controller.getMainInfo(req);
      const data = result.data as Record<string, unknown>;

      expect(result.success).toBe(true);
      expect(Object.keys(data).sort()).toEqual(
        [
          'flowUsage',
          'packageType',
          'pendingPackage',
          'remainingDays',
          'serviceExpiration',
          'spaceUsage',
          'totalVideos',
        ].sort(),
      );
      expect(data.totalVideos).toBe(12);
      expect(data.packageType).toEqual({ id: 3, name: '专业版' });
    });

    it('spaceUsage：已用 = 总量 - PCS 展示可用量（与 Java MainSecureController 一致），并带格式化文案', async () => {
      resourceMock.getSpaceItemState.mockResolvedValue(
        buildState({ total: 100 * GB, available: 40 * GB }),
      );

      const result = await controller.getMainInfo(req);
      const space = (result.data as any).spaceUsage;

      expect(space.total).toBe(100 * GB);
      expect(space.available).toBe(40 * GB);
      expect(space.used).toBe(60 * GB);
      expect(space.totalFormat).toBeTruthy();
      expect(space.usedFormat).toBeTruthy();
      expect(space.availableFormat).toBeTruthy();
    });

    it('flowUsage：总口径 + 主套餐 / 临时 / 流量包三档明细（D9 第 2 条要用总口径判阈值）', async () => {
      resourceMock.getFlowItemState.mockResolvedValue(
        buildState({
          total: 1000 * GB,
          available: 200 * GB,
          detail: {
            periodAvailable: 0,
            tempAvailable: 80 * GB,
            permanentAvailable: 120 * GB,
          },
        }),
      );

      const result = await controller.getMainInfo(req);
      const flow = (result.data as any).flowUsage;

      expect(flow.total).toBe(1000 * GB);
      expect(flow.available).toBe(200 * GB);
      expect(flow.used).toBe(800 * GB);
      expect(flow.periodAvailable).toBe(0);
      expect(flow.tempAvailable).toBe(80 * GB);
      expect(flow.permanentAvailable).toBe(120 * GB);
    });

    it('流量明细缺失时回落 0，不返回 undefined（小程序直接渲染会显示 undefined）', async () => {
      resourceMock.getFlowItemState.mockResolvedValue(
        buildState({ total: 1000 * GB, available: 200 * GB }),
      );

      const result = await controller.getMainInfo(req);
      const flow = (result.data as any).flowUsage;

      expect(flow.periodAvailable).toBe(0);
      expect(flow.tempAvailable).toBe(0);
      expect(flow.permanentAvailable).toBe(0);
    });

    it('套餐不存在时 packageType 为 null（小程序显示「未知套餐」而不是崩）', async () => {
      userServiceMock.getCcUserById.mockResolvedValue({ userid: 'cc-user-1' });

      const result = await controller.getMainInfo(req);

      expect((result.data as any).packageType).toBeNull();
    });
  });

  describe('remainingDays 三态输入（D9 第 7 条：与 PC resolveOverviewRemainingDays 对齐）', () => {
    it('未到期 → 正数（小程序 available：「（剩余N天）」）', async () => {
      const expireDate = expireAfterDays(6);
      resourceMock.getSpaceItemState.mockResolvedValue(
        buildState({ total: 100 * GB, available: 40 * GB, expireDate }),
      );

      const result = await controller.getMainInfo(req);

      expect((result.data as any).remainingDays).toBe(7);
      expect((result.data as any).remainingDays).toBe(
        resolveRemainingDays(expireDate, NOW),
      );
      expect((result.data as any).serviceExpiration).toEqual(expireDate);
    });

    it('已过期 → 负数（小程序 expired）', async () => {
      const expireDate = expireAfterDays(-3);
      resourceMock.getSpaceItemState.mockResolvedValue(
        buildState({ total: 100 * GB, available: 40 * GB, expireDate }),
      );

      const result = await controller.getMainInfo(req);

      expect((result.data as any).remainingDays).toBe(-2);
      expect((result.data as any).remainingDays).toBeLessThan(0);
    });

    it('没有到期日 → remainingDays = 0、serviceExpiration = null（不返回 NaN/undefined）', async () => {
      resourceMock.getSpaceItemState.mockResolvedValue(
        buildState({ total: 100 * GB, available: 40 * GB, expireDate: null }),
      );

      const result = await controller.getMainInfo(req);

      expect((result.data as any).remainingDays).toBe(0);
      expect(Number.isFinite((result.data as any).remainingDays)).toBe(true);
      expect((result.data as any).serviceExpiration).toBeNull();
    });

    it('命中提醒档位的那天，页面显示的天数就是 30 / 15 / 7（与到期提醒同口径，硬规则 ②）', async () => {
      for (const [days, expected] of [
        [29, 30],
        [14, 15],
        [6, 7],
      ] as const) {
        resourceMock.getSpaceItemState.mockResolvedValue(
          buildState({
            total: 100 * GB,
            available: 40 * GB,
            expireDate: expireAfterDays(days),
          }),
        );

        const result = await controller.getMainInfo(req);

        expect((result.data as any).remainingDays).toBe(expected);
      }
    });
  });

  describe('pendingPackage（D9 第 4 条：已续费不打扰的判定输入）', () => {
    it('有已开通待生效套餐 → 返回最早那条的 startDate/endDate/packageName', async () => {
      userServiceMock.findUnionUserByEmail.mockResolvedValue({ unionid: 'union-1' });
      pcsMock.getCoolPackageWaitOpenRecords.mockResolvedValue([
        { startDate: '2026-10-01', endDate: '2027-10-01', packageName: '专业版续费' },
        { startDate: '2026-09-20', endDate: '2027-09-20', packageName: '流量包' },
      ]);

      const result = await controller.getMainInfo(req);

      expect((result.data as any).pendingPackage).toEqual({
        startDate: '2026-09-20',
        endDate: '2027-09-20',
        packageName: '流量包',
      });
    });

    it('没有待生效套餐 → null', async () => {
      userServiceMock.findUnionUserByEmail.mockResolvedValue({ unionid: 'union-1' });
      pcsMock.getCoolPackageWaitOpenRecords.mockResolvedValue([]);

      const result = await controller.getMainInfo(req);

      expect((result.data as any).pendingPackage).toBeNull();
    });

    it('D16：记录只有起止日期、没有 packageName → 也不算已续费（口径的唯一真源是 pending-package-main-info.util）', async () => {
      userServiceMock.findUnionUserByEmail.mockResolvedValue({ unionid: 'union-1' });
      pcsMock.getCoolPackageWaitOpenRecords.mockResolvedValue([
        { startDate: '2026-10-01', endDate: '2027-10-01' },
      ]);

      const result = await controller.getMainInfo(req);

      expect((result.data as any).pendingPackage).toBeNull();
    });

    it('D16：判定走独立函数 resolveMainInfoPendingPackage（不再内联、也不动支付侧的 pending-package.util）', () => {
      // 只看代码行：注释里记录「为什么这么改」是好事，不该被源码级断言误伤
      const source = readFileSync(join(__dirname, 'space-check.controller.ts'), 'utf8')
        .split('\n')
        .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
        .join('\n');

      expect(source).toMatch(/from '\.\/pending-package-main-info\.util'/);
      expect(source).toMatch(/resolveMainInfoPendingPackage\(/);
      // master 里那份内联判断（filter startDate && packageName → sort）已经抽走
      expect(source).not.toMatch(/filter\(\s*\(record\)\s*=>\s*record\.startDate/);
      // 支付侧的 util 本期一字不动（Operator 红线，守护见 test/unit/payment-code-untouched.spec.ts）
      expect(source).not.toMatch(/pending-package\.util/);
      expect(source).not.toMatch(/resolvePendingPackageFromWaitOpenRecords/);
    });

    it('查不到 union_user（没有 unionid）→ null，且不去打 PCS', async () => {
      userServiceMock.findUnionUserByEmail.mockResolvedValue(null);

      const result = await controller.getMainInfo(req);

      expect((result.data as any).pendingPackage).toBeNull();
      expect(pcsMock.getCoolPackageWaitOpenRecords).not.toHaveBeenCalled();
    });
  });

  describe('space-check（上传前的空间校验，D7 三处强制之一）', () => {
    it('空间够 → isExceed=false，并给出剩余空间与文件大小的格式化文案', async () => {
      resourceMock.getSpaceItemState.mockResolvedValue(
        Object.assign(buildState({ total: 100 * GB, available: 40 * GB }), {
          isNoAmountAndOutOfAvailable: () => false,
        }),
      );

      const result = await controller.checkAvailSpace(String(FILE_SIZE_500MB), req);
      const data = result.data as any;

      expect(result.success).toBe(true);
      expect(data.isExceed).toBe(false);
      expect(data.residualSpace).toBe(40 * GB);
      expect(data.videoSize).toBe(FILE_SIZE_500MB);
      expect(data.residualSpaceFormat).toBeTruthy();
      expect(data.videoSizeFormat).toBeTruthy();
    });

    it('空间不足 → isExceed=true（小程序据此阻止上传并展示 residualSpaceFormat）', async () => {
      resourceMock.getSpaceItemState.mockResolvedValue(
        Object.assign(buildState({ total: 100 * GB, available: 0 }), {
          isNoAmountAndOutOfAvailable: () => true,
        }),
      );

      const result = await controller.checkAvailSpace(String(FILE_SIZE_500MB), req);

      expect((result.data as any).isExceed).toBe(true);
    });

    it('size 参数不是数字 → 按 0 处理，不抛异常', async () => {
      resourceMock.getSpaceItemState.mockResolvedValue(
        Object.assign(buildState({ total: 100 * GB, available: 40 * GB }), {
          isNoAmountAndOutOfAvailable: () => false,
        }),
      );

      const result = await controller.checkAvailSpace('abc', req);

      expect((result.data as any).videoSize).toBe(0);
    });

    it('账号查不到 → 抛 HttpException（不把内部错误细节返回给客户端）', async () => {
      userServiceMock.getCcUserById.mockResolvedValue(null);

      await expect(controller.checkAvailSpace('1024', req)).rejects.toBeInstanceOf(
        HttpException,
      );
      await expect(controller.getMainInfo(req)).rejects.toBeInstanceOf(HttpException);
    });
  });
});
