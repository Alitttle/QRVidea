/**
 * WS1 验收契约测试 —— `POST /auth/login/weixin/applet-token`（D5 / D6 / T11 静默登录）
 *
 * 对应 docs/execution-plan.md §1.4 验收点 1~5 + §1.1「安全要求（D5 约束，测试必须覆盖）」：
 *   1. openId 命中正常账号 → 返回 { token }，且该 token 能通过 ManageAuthGuard
 *   2. openId 未命中且无 code → 504 语义，响应体不含 openId / 手机号
 *   3. openId 未命中 + code，手机号 0 个账号 → 一键注册（T12：registerType=WX_APPLET、
 *      saleId=901、name='未知'、domainStatus=UNAUDITED）→ 返回 token
 *   4. 手机号 >1 个账号 → 506；账号 status !== NORMAL → 508；注册异常 → 507
 *   5. 锁的并发互斥 + **D17：锁在 finally 释放**（正常/异常/业务失败三条路径都 `redis.del(lockKey)`）
 *   + 只接受 jsCode/code、响应与日志不得出现 openId/手机号/appSecret、不依赖 loginId（不写登录进度）
 *
 * statusCode 口径必须沿用既有 `preHandleWxAppletLogin`：503/504/505/506/507/508。
 *
 * ⚠️ 上一轮踩坑（本轮已修）：redis mock 用**全局布尔** `lockTaken` 模拟 `SET NX`，
 * 结果「不同 jsCode 互不影响」这条永远过不了 —— 任何按 key 分锁的正确实现都会被当成全局锁。
 * 现在改成**按 key 存储的 Map**，与 Redis `SET key value EX 30 NX` 的真实语义一致。
 */
jest.mock('../common/initRedis', () => ({
  __esModule: true,
  initVodRedis: jest.fn().mockReturnValue({
    incrementWithExpiry: jest.fn(),
    set: jest.fn(),
    get: jest.fn(),
    zscore: jest.fn(),
    del: jest.fn(),
  }),
}));

jest.mock('../common/email', () => ({
  sendMsgToEmail: jest.fn().mockResolvedValue({ messageId: 'test-message-id' }),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash } from 'crypto';
import Redis from 'ioredis';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { AliyunSmsService } from '../aliyun-sms/aliyun-sms.service';
import { UserService } from '../user/user.service';
import { PolyvApiService } from '../polyv-api/polyv-api.service';
import { CommonUserUtilsService } from '../common-user-utils/common-user-utils';
import { ManageAuthGuard } from './guards/manage.guard';
import { AppletTokenDto } from './dto/applet-token.dto';
import { User } from '../user/entity/user.entity';
import { UserStatus, getUserStatusByValue } from '../common/enums/user-status.enum';
import { DomainStatus, getDomainStatusByValue } from '../common/enums/domain-status.enum';
import { RegisterTypeEnum } from '../common/enums/register-type.enum';
import { GetUserFrom, getName } from '../common/enums/get-user-from.enum';
import { UnionUser } from '../user/entity/union-user.entity';
import { portResult } from '../common/common';
import { authLogger, outputLogger } from '../common/initLogger';
import { sendMsgToEmail } from '../common/email';

const MOCK_TOKEN = 'mock-manage-token';
const MOCK_OPEN_ID = 'oX9-mock-open-id-do-not-leak';
const MOCK_PHONE = '13800138000';
const MOCK_JS_CODE = 'mock-js-code-0893';
const MOCK_PHONE_CODE = 'mock-getPhoneNumber-code';
/** jest.setup.ts 里 mock 的 wx appSecret，日志里不允许出现 */
const MOCK_APP_SECRET = 'test-app-secret';
const PHONE_REGEXP = /1[3-9]\d{9}/;

/** 把所有 logger mock 的调用参数序列化成一个大字符串，用于「日志不得含敏感字段」断言 */
const dumpLoggerCalls = (): string => {
  const calls: unknown[][] = [];
  for (const logger of [outputLogger, authLogger]) {
    for (const fn of Object.values(logger as Record<string, unknown>)) {
      const mock = (fn as jest.Mock)?.mock;
      if (typeof fn === 'function' && Array.isArray(mock?.calls)) {
        calls.push(...mock.calls);
      }
    }
  }
  return calls
    .map((args) =>
      args
        .map((arg) => {
          if (typeof arg === 'string') {
            return arg;
          }
          try {
            return JSON.stringify(arg);
          } catch {
            return String(arg);
          }
        })
        .join(' '),
    )
    .join('\n');
};

describe('AuthService.appletToken（WS1：小程序 jsCode 换管理端 token）', () => {
  let service: AuthService;
  let redisMock: jest.Mocked<Redis> & {
    set: jest.Mock;
    get: jest.Mock;
    del: jest.Mock;
    expire: jest.Mock;
  };
  let userServiceMock: jest.Mocked<Partial<UserService>>;
  let polyvApiServiceMock: jest.Mocked<Partial<PolyvApiService>>;
  let aliyunSmsServiceMock: jest.Mocked<Partial<AliyunSmsService>>;
  /** 模拟 Redis 真实存储：token → 会话 payload；lockKey → 锁值（**按 key 分锁**，不是全局布尔） */
  let redisStore: Map<string, string>;

  const createMockUser = (overrides: Partial<User> = {}): User =>
    ({
      userId: 'user-normal-1',
      email: 'kubo_dyj001@polyv.com',
      password: '',
      webDomain: 'cuplayer.com',
      createdTime: new Date(),
      lastModified: new Date(),
      name: '未知',
      telephone: MOCK_PHONE,
      openId: MOCK_OPEN_ID,
      status: UserStatus.NORMAL,
      ...overrides,
    }) as User;

  const callAppletToken = (dto: Partial<AppletTokenDto>) =>
    service.appletToken({
      dto: dto as AppletTokenDto,
      req: {} as Request,
      ip: '127.0.0.1',
      referer: 'https://servicewechat.com/wx0837b24523f9e860/',
      ua: 'MicroMessenger/8.0',
    });

  beforeEach(async () => {
    jest.clearAllMocks();
    redisStore = new Map();

    redisMock = {
      // SET key value EX 30 NX：抢锁语义（键已存在 → 返回 null）；同时充当 getToken 的会话写入
      set: jest.fn(async (key: string, value: string, ...args: unknown[]) => {
        const isNx = args.some((arg) => String(arg).toUpperCase() === 'NX');
        if (isNx && redisStore.has(key)) {
          return null;
        }
        redisStore.set(key, value);
        return 'OK';
      }),
      get: jest.fn(async (key: string) => redisStore.get(key) ?? null),
      del: jest.fn(async (...keys: string[]) => {
        let removed = 0;
        for (const key of keys) {
          if (redisStore.delete(key)) {
            removed++;
          }
        }
        return removed;
      }),
      expire: jest.fn(async () => 1),
    } as any;

    userServiceMock = {
      getByOpenId: jest.fn(),
      getUsersByPhone: jest.fn(),
      getUnionUsersByMobile: jest.fn().mockResolvedValue([]),
      syncUserFromSaas: jest.fn(),
      selectUserByUserId: jest.fn(),
      updateUserOpenId: jest.fn().mockResolvedValue(undefined),
      updateUserLoginTime: jest.fn().mockResolvedValue(undefined),
      getTelephoneCount: jest.fn().mockResolvedValue(0),
      userExist: jest.fn().mockResolvedValue(false),
      createUnionUser: jest.fn(),
      createUser: jest.fn().mockResolvedValue(undefined),
    };

    polyvApiServiceMock = {
      addUser: jest.fn().mockResolvedValue({ code: 200, status: 'success', data: {} }),
    };

    aliyunSmsServiceMock = {
      sendSingleSms: jest.fn().mockResolvedValue({ code: 'OK' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: JwtService, useValue: { sign: jest.fn().mockReturnValue(MOCK_TOKEN) } },
        { provide: 'default_IORedisModuleConnectionToken', useValue: redisMock },
        { provide: AliyunSmsService, useValue: aliyunSmsServiceMock },
        { provide: UserService, useValue: userServiceMock },
        { provide: PolyvApiService, useValue: polyvApiServiceMock },
        {
          provide: CommonUserUtilsService,
          useValue: { getCcUserId: jest.fn((userId: string) => `cc-${userId}`) },
        },
      ],
    }).compile();

    service = module.get(AuthService);
    (sendMsgToEmail as jest.Mock).mockResolvedValue({ messageId: 'test-message-id' });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('验收点 1：openId 命中正常账号 → 返回可用的管理端 token', () => {
    beforeEach(() => {
      jest.spyOn(service, 'getWxOpenId').mockResolvedValue(MOCK_OPEN_ID);
      (userServiceMock.getByOpenId as jest.Mock).mockResolvedValue({
        userId: 'user-normal-1',
        telephone: MOCK_PHONE,
      });
      (userServiceMock.selectUserByUserId as jest.Mock).mockResolvedValue(createMockUser());
    });

    it('返回 portResult.success 且 data 只有 token', async () => {
      const result = await callAppletToken({ jsCode: MOCK_JS_CODE });

      expect(result.success).toBe(true);
      expect(result.statusCode).toBe(200);
      expect(result.data).toEqual({ token: MOCK_TOKEN });
    });

    it('签发的是 jwtType=manage 的管理端 token（与 PC 扫码登录同一口径，T6）', async () => {
      await callAppletToken({ jsCode: MOCK_JS_CODE });

      const storedPayload = redisStore.get(MOCK_TOKEN);
      expect(storedPayload).toBeDefined();
      const payload = JSON.parse(storedPayload as string);
      expect(payload.jwtType).toBe('manage');
      expect(payload.userid).toBe('user-normal-1');
      expect(payload.ccUserId).toBe('cc-user-normal-1');
      expect(userServiceMock.updateUserLoginTime).toHaveBeenCalledWith('user-normal-1');
    });

    it('该 token 能通过 ManageAuthGuard（拿它调 main-info 才有意义）', async () => {
      const result = await callAppletToken({ jsCode: MOCK_JS_CODE });
      const token = (result.data as { token: string }).token;

      // 用 DI 构造真实守卫（与生产同一条构造路径），redis 里已存着 getToken 写入的会话
      const guardModule = await Test.createTestingModule({
        providers: [
          ManageAuthGuard,
          { provide: 'default_IORedisModuleConnectionToken', useValue: redisMock },
        ],
      }).compile();
      const guard = guardModule.get(ManageAuthGuard);
      const req = { headers: { 'x-auth-token': token } } as any;
      const context = {
        switchToHttp: () => ({ getRequest: () => req }),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(req.user.jwtType).toBe('manage');
      expect(req.user.userid).toBe('user-normal-1');
      // 每次校验顺延过期（T6）
      expect(redisMock.expire).toHaveBeenCalled();
    });

    it('openId 已绑定时不再调 getPhoneNumber（不花授权手机号的钱）', async () => {
      const bindPhoneSpy = jest.spyOn(service, 'getWxBindPhone');

      await callAppletToken({ jsCode: MOCK_JS_CODE });

      expect(bindPhoneSpy).not.toHaveBeenCalled();
    });

    it('不依赖 loginId：不读也不写扫码登录进度（T11 与 T4 解耦）', async () => {
      const getProgressSpy = jest.spyOn(service as any, 'getProgress');
      const saveProgressSpy = jest.spyOn(service as any, 'saveProgress');
      const updateProgressSpy = jest.spyOn(service, 'updateProgress');

      await callAppletToken({ jsCode: MOCK_JS_CODE });

      expect(getProgressSpy).not.toHaveBeenCalled();
      expect(saveProgressSpy).not.toHaveBeenCalled();
      expect(updateProgressSpy).not.toHaveBeenCalled();
    });
  });

  describe('验收点 2：openId 未命中且无 code → 504，且不泄露 openId / 手机号', () => {
    beforeEach(() => {
      jest.spyOn(service, 'getWxOpenId').mockResolvedValue(MOCK_OPEN_ID);
      (userServiceMock.getByOpenId as jest.Mock).mockResolvedValue(null);
    });

    it('返回 504「需要授权手机号」（沿用 preHandleWxAppletLogin 口径）', async () => {
      const result = await callAppletToken({ jsCode: MOCK_JS_CODE });

      expect(result).toEqual(portResult.info('需要授权手机号', 504));
    });

    it('响应体（含 data / message）不含 openId、手机号、appSecret', async () => {
      const result = await callAppletToken({ jsCode: MOCK_JS_CODE });
      const raw = JSON.stringify(result);

      expect(raw).not.toContain(MOCK_OPEN_ID);
      expect(raw).not.toMatch(PHONE_REGEXP);
      expect(raw).not.toContain(MOCK_APP_SECRET);
      expect(result.data).toBeUndefined();
    });

    it('日志不含 openId、手机号、appSecret（D5 安全要求 ③④）', async () => {
      await callAppletToken({ jsCode: MOCK_JS_CODE });

      const logs = dumpLoggerCalls();
      expect(logs).not.toContain(MOCK_OPEN_ID);
      expect(logs).not.toMatch(PHONE_REGEXP);
      expect(logs).not.toContain(MOCK_APP_SECRET);
    });

    it('只接受 jsCode / code：openId 换取失败时回 503，不继续走后续分支', async () => {
      jest.spyOn(service, 'getWxOpenId').mockResolvedValue(null);

      const result = await callAppletToken({ jsCode: MOCK_JS_CODE });

      expect(result).toEqual(portResult.info('获取微信openId失败', 503));
      expect(userServiceMock.getByOpenId).not.toHaveBeenCalled();
    });
  });

  describe('验收点 3：openId 未命中 + code，手机号 0 个账号 → 一键注册（T12）', () => {
    beforeEach(() => {
      jest.spyOn(service, 'getWxOpenId').mockResolvedValue(MOCK_OPEN_ID);
      jest
        .spyOn(service, 'getWxBindPhone')
        .mockResolvedValue({
          purePhoneNumber: MOCK_PHONE,
          phoneNumber: `+86${MOCK_PHONE}`,
          countryCode: 86,
        } as any);
      (userServiceMock.getByOpenId as jest.Mock).mockResolvedValue(null);
      (userServiceMock.getUsersByPhone as jest.Mock).mockResolvedValue([]);
      (userServiceMock.getUnionUsersByMobile as jest.Mock).mockResolvedValue([]);
      (userServiceMock.selectUserByUserId as jest.Mock).mockResolvedValue(
        createMockUser({ userId: 'user-new-1' }),
      );
    });

    it('复用既有 saveRegisterForWeixin：registerType=WX_APPLET、loginId 为空、带 openId 与手机号', async () => {
      const registerSpy = jest
        .spyOn(service as any, 'saveRegisterForWeixin')
        .mockResolvedValue(portResult.success('注册成功', { userId: 'user-new-1' }));

      const result = await callAppletToken({ jsCode: MOCK_JS_CODE, code: MOCK_PHONE_CODE });

      expect(registerSpy).toHaveBeenCalledTimes(1);
      expect(registerSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          mobile: MOCK_PHONE,
          openId: MOCK_OPEN_ID,
          registerType: RegisterTypeEnum.WX_APPLET,
          loginId: '',
        }),
      );
      expect((result.data as { token: string }).token).toBe(MOCK_TOKEN);
    });

    it('一键注册固定参数：name=未知、saleId=901、fromWhere=KNOW_6（T12 零新写）', async () => {
      const saveRegisterSpy = jest
        .spyOn(service, 'saveRegister')
        .mockResolvedValue(portResult.success('注册成功', { userId: 'user-new-1' }));

      await callAppletToken({ jsCode: MOCK_JS_CODE, code: MOCK_PHONE_CODE });

      expect(saveRegisterSpy).toHaveBeenCalledTimes(1);
      const options = saveRegisterSpy.mock.calls[0][0] as {
        registerType: RegisterTypeEnum;
        openId?: string;
        loginId?: string;
        registerDto: {
          mobile: string;
          name: string;
          saleId: number;
          fromWhere: string;
        };
      };
      expect(options.registerType).toBe(RegisterTypeEnum.WX_APPLET);
      expect(options.openId).toBe(MOCK_OPEN_ID);
      expect(options.loginId).toBe('');
      expect(options.registerDto).toEqual(
        expect.objectContaining({
          mobile: MOCK_PHONE,
          name: '未知',
          saleId: 901,
          fromWhere: GetUserFrom.KNOW_6,
        }),
      );
      expect(getName(options.registerDto.fromWhere)).toBe(getName('6'));
    });

    it('真实走完一键注册：createUser 落 domainStatus=UNAUDITED + openId + telephone', async () => {
      (userServiceMock.createUnionUser as jest.Mock).mockResolvedValue({
        unionid: 'user-new-1',
        live_userid: 'user-new-1',
        email: 'polyv-default-user-new-1@polyv.net',
        mobile: MOCK_PHONE,
      } as UnionUser);

      const result = await callAppletToken({ jsCode: MOCK_JS_CODE, code: MOCK_PHONE_CODE });

      expect(userServiceMock.createUser).toHaveBeenCalledWith(
        expect.objectContaining({
          openId: MOCK_OPEN_ID,
          telephone: MOCK_PHONE,
          name: '未知',
          password: '',
          domainStatus: getDomainStatusByValue(DomainStatus.UNAUDITED),
          status: getUserStatusByValue(UserStatus.NORMAL),
        }),
      );
      expect(polyvApiServiceMock.addUser).toHaveBeenCalledWith(
        expect.objectContaining({ saleId: 901, registerType: RegisterTypeEnum.WX_APPLET }),
      );
      expect((result.data as { token: string }).token).toBe(MOCK_TOKEN);
    });

    it('响应与日志不含手机号 / openId / appSecret', async () => {
      (userServiceMock.createUnionUser as jest.Mock).mockResolvedValue({
        unionid: 'user-new-1',
        live_userid: 'user-new-1',
        email: 'polyv-default-user-new-1@polyv.net',
        mobile: MOCK_PHONE,
      } as UnionUser);

      const result = await callAppletToken({ jsCode: MOCK_JS_CODE, code: MOCK_PHONE_CODE });
      const raw = JSON.stringify(result);

      expect(raw).not.toContain(MOCK_OPEN_ID);
      expect(raw).not.toMatch(PHONE_REGEXP);
      expect(raw).not.toContain(MOCK_APP_SECRET);
    });
  });

  describe('手机号命中 1 个账号：自动补绑 openId 后发 token', () => {
    beforeEach(() => {
      jest.spyOn(service, 'getWxOpenId').mockResolvedValue(MOCK_OPEN_ID);
      jest
        .spyOn(service, 'getWxBindPhone')
        .mockResolvedValue({ purePhoneNumber: MOCK_PHONE } as any);
      (userServiceMock.getByOpenId as jest.Mock).mockResolvedValue(null);
    });

    it('老账号没有 openId → updateUserOpenId(userId, openId) 自动补绑', async () => {
      (userServiceMock.getUsersByPhone as jest.Mock).mockResolvedValue([
        createMockUser({ userId: 'user-old-1', openId: undefined as unknown as string }),
      ]);
      (userServiceMock.selectUserByUserId as jest.Mock).mockResolvedValue(
        createMockUser({ userId: 'user-old-1' }),
      );

      const result = await callAppletToken({ jsCode: MOCK_JS_CODE, code: MOCK_PHONE_CODE });

      expect(userServiceMock.updateUserOpenId).toHaveBeenCalledWith('user-old-1', MOCK_OPEN_ID);
      expect((result.data as { token: string }).token).toBe(MOCK_TOKEN);
    });

    it('openId 命中的账号手机号和本次授权一致 → 直接登录该账号', async () => {
      (userServiceMock.getUsersByPhone as jest.Mock).mockClear();
      (userServiceMock.updateUserOpenId as jest.Mock).mockClear();
      (userServiceMock.getByOpenId as jest.Mock).mockResolvedValue({
        userId: 'user-a',
        telephone: MOCK_PHONE,
      });
      (userServiceMock.selectUserByUserId as jest.Mock).mockResolvedValue(
        createMockUser({ userId: 'user-a', telephone: MOCK_PHONE }),
      );

      const result = await callAppletToken({ jsCode: MOCK_JS_CODE, code: MOCK_PHONE_CODE });

      expect(userServiceMock.getUsersByPhone).not.toHaveBeenCalled();
      expect(userServiceMock.updateUserOpenId).not.toHaveBeenCalled();
      expect(userServiceMock.selectUserByUserId).toHaveBeenCalledWith('user-a');
      expect((result.data as { token: string }).token).toBe(MOCK_TOKEN);
      expect(JSON.stringify(result)).not.toContain(MOCK_OPEN_ID);
      expect(JSON.stringify(result)).not.toMatch(PHONE_REGEXP);
    });

    it('同一个微信已绑账号 A，本次授权了另一个手机号 → 发账号 B 的 token，不改 openId', async () => {
      (userServiceMock.getByOpenId as jest.Mock).mockResolvedValue({
        userId: 'user-a',
        telephone: '13800000001',
      });
      (userServiceMock.getUsersByPhone as jest.Mock).mockResolvedValue([
        createMockUser({
          userId: 'user-b',
          telephone: MOCK_PHONE,
          openId: undefined as unknown as string,
        }),
      ]);
      (userServiceMock.selectUserByUserId as jest.Mock).mockResolvedValue(
        createMockUser({ userId: 'user-b', telephone: MOCK_PHONE }),
      );

      const result = await callAppletToken({ jsCode: MOCK_JS_CODE, code: MOCK_PHONE_CODE });

      expect(service.getWxBindPhone).toHaveBeenCalled();
      expect(userServiceMock.updateUserOpenId).not.toHaveBeenCalled();
      expect(userServiceMock.selectUserByUserId).toHaveBeenCalledWith('user-b');
      expect((result.data as { token: string }).token).toBe(MOCK_TOKEN);
      expect(JSON.stringify(result)).not.toContain(MOCK_OPEN_ID);
      expect(JSON.stringify(result)).not.toMatch(PHONE_REGEXP);
    });
  });

  describe('验收点 4：异常分支的 statusCode 口径（506 / 507 / 508 / 505）', () => {
    beforeEach(() => {
      jest.spyOn(service, 'getWxOpenId').mockResolvedValue(MOCK_OPEN_ID);
      (userServiceMock.getByOpenId as jest.Mock).mockResolvedValue(null);
    });

    it('手机号注册过多个账号 → 506', async () => {
      jest.spyOn(service, 'getWxBindPhone').mockResolvedValue({ purePhoneNumber: MOCK_PHONE } as any);
      (userServiceMock.getUsersByPhone as jest.Mock).mockResolvedValue([
        createMockUser({ userId: 'user-a' }),
        createMockUser({ userId: 'user-b' }),
      ]);

      const result = await callAppletToken({ jsCode: MOCK_JS_CODE, code: MOCK_PHONE_CODE });

      expect(result).toEqual(portResult.info('当前手机号注册过多个账号, 请使用邮箱登录', 506));
      expect(result.data).toBeUndefined();
    });

    it('账号状态异常（openId 命中路径）→ 508，且不发 token', async () => {
      (userServiceMock.getByOpenId as jest.Mock).mockResolvedValue({
        userId: 'user-closed',
        telephone: MOCK_PHONE,
      });
      (userServiceMock.selectUserByUserId as jest.Mock).mockResolvedValue(
        createMockUser({ userId: 'user-closed', status: UserStatus.CLOSED }),
      );

      const result = await callAppletToken({ jsCode: MOCK_JS_CODE });

      expect(result).toEqual(portResult.info('登录失败, 账号状态异常', 508));
      expect(JSON.stringify(result)).not.toContain(MOCK_TOKEN);
    });

    it('账号状态异常（手机号命中路径）→ 508', async () => {
      jest.spyOn(service, 'getWxBindPhone').mockResolvedValue({ purePhoneNumber: MOCK_PHONE } as any);
      (userServiceMock.getUsersByPhone as jest.Mock).mockResolvedValue([
        createMockUser({ userId: 'user-closed', status: UserStatus.CLOSED }),
      ]);
      (userServiceMock.selectUserByUserId as jest.Mock).mockResolvedValue(
        createMockUser({ userId: 'user-closed', status: UserStatus.CLOSED }),
      );

      const result = await callAppletToken({ jsCode: MOCK_JS_CODE, code: MOCK_PHONE_CODE });

      expect(result).toEqual(portResult.info('登录失败, 账号状态异常', 508));
    });

    it('一键注册失败 → 507', async () => {
      jest.spyOn(service, 'getWxBindPhone').mockResolvedValue({ purePhoneNumber: MOCK_PHONE } as any);
      (userServiceMock.getUsersByPhone as jest.Mock).mockResolvedValue([]);
      jest
        .spyOn(service as any, 'saveRegisterForWeixin')
        .mockResolvedValue(portResult.fail('注册异常'));

      const result = await callAppletToken({ jsCode: MOCK_JS_CODE, code: MOCK_PHONE_CODE });

      expect(result).toEqual(portResult.info('注册账号失败', 507));
    });

    it('一键注册抛异常 → 507（异常不外泄给客户端）', async () => {
      jest.spyOn(service, 'getWxBindPhone').mockResolvedValue({ purePhoneNumber: MOCK_PHONE } as any);
      (userServiceMock.getUsersByPhone as jest.Mock).mockResolvedValue([]);
      jest
        .spyOn(service as any, 'saveRegisterForWeixin')
        .mockRejectedValue(new Error(`boom ${MOCK_OPEN_ID} ${MOCK_PHONE}`));

      const result = await callAppletToken({ jsCode: MOCK_JS_CODE, code: MOCK_PHONE_CODE });

      expect(result.statusCode).toBe(507);
      expect(JSON.stringify(result)).not.toContain('boom');
      expect(JSON.stringify(result)).not.toContain(MOCK_OPEN_ID);
    });

    it('getPhoneNumber 换取手机号失败 → 505', async () => {
      jest.spyOn(service, 'getWxBindPhone').mockResolvedValue(null);

      const result = await callAppletToken({ jsCode: MOCK_JS_CODE, code: MOCK_PHONE_CODE });

      expect(result).toEqual(portResult.info('获取手机号失败', 505));
      expect(userServiceMock.getUsersByPhone).not.toHaveBeenCalled();
    });
  });

  describe('验收点 5 + D17：Redis 锁（并发互斥 + finally 释放）', () => {
    /** 锁键契约：`lock:applet-token:{sha256(jsCode)}`（D17：键里不落 jsCode 明文） */
    const lockKeyOf = (jsCode: string) =>
      `lock:applet-token:${createHash('sha256').update(jsCode).digest('hex')}`;

    beforeEach(() => {
      jest.spyOn(service, 'getWxOpenId').mockResolvedValue(MOCK_OPEN_ID);
      (userServiceMock.getByOpenId as jest.Mock).mockResolvedValue({
        userId: 'user-normal-1',
        telephone: MOCK_PHONE,
      });
      (userServiceMock.selectUserByUserId as jest.Mock).mockResolvedValue(createMockUser());
    });

    it('锁键 = lock:applet-token:{sha256(jsCode)}，SET NX EX 30，且键与锁值里都不落 jsCode 明文', async () => {
      await callAppletToken({ jsCode: MOCK_JS_CODE });

      expect(redisMock.set).toHaveBeenCalledWith(
        lockKeyOf(MOCK_JS_CODE),
        expect.any(String),
        'EX',
        30,
        'NX',
      );
      const lockCall = (redisMock.set as jest.Mock).mock.calls.find((call) =>
        String(call[0]).startsWith('lock:applet-token:'),
      ) as unknown[];
      const lockKey = String(lockCall[0]);
      const lockValue = String(lockCall[1]);

      expect(lockKey).toBe(lockKeyOf(MOCK_JS_CODE));
      expect(lockKey).not.toContain(MOCK_JS_CODE);
      expect(lockValue).not.toContain(MOCK_JS_CODE);
      // sha256 摘要（64 位十六进制）
      expect(lockKey.replace('lock:applet-token:', '')).toMatch(/^[0-9a-f]{64}$/);
    });

    it('D17：正常路径也在 finally 里释放锁 → 同一 jsCode 串行重试不再被 30 秒锁死', async () => {
      const first = await callAppletToken({ jsCode: MOCK_JS_CODE });

      expect(first.statusCode).toBe(200);
      expect(redisMock.del).toHaveBeenCalledWith(lockKeyOf(MOCK_JS_CODE));
      // 锁已释放 → 紧接着用同一 jsCode 重试（网络抖动场景）不会被拒
      const second = await callAppletToken({ jsCode: MOCK_JS_CODE });

      expect(second.statusCode).toBe(200);
      expect(second).not.toEqual(portResult.info('操作过于频繁, 请稍后再试', 500));
      expect(redisMock.del).toHaveBeenCalledTimes(2);
    });

    it('D17：业务失败分支（504 需要授权手机号）也释放锁', async () => {
      (userServiceMock.getByOpenId as jest.Mock).mockResolvedValue(null);

      const result = await callAppletToken({ jsCode: MOCK_JS_CODE });

      expect(result).toEqual(portResult.info('需要授权手机号', 504));
      expect(redisMock.del).toHaveBeenCalledWith(lockKeyOf(MOCK_JS_CODE));
    });

    it('D17：业务抛异常路径也释放锁（finally，不是只包成功分支）', async () => {
      jest
        .spyOn(service, 'getWxOpenId')
        .mockRejectedValue(new Error(`inner ${MOCK_OPEN_ID}`));

      const result = await callAppletToken({ jsCode: MOCK_JS_CODE });

      expect(result).toEqual(portResult.info('登录失败', 501));
      expect(redisMock.del).toHaveBeenCalledWith(lockKeyOf(MOCK_JS_CODE));
      // 释放后同一 jsCode 可以再试（不被 30 秒 TTL 卡住）
      const retry = await callAppletToken({ jsCode: MOCK_JS_CODE });

      expect(retry).not.toEqual(portResult.info('操作过于频繁, 请稍后再试', 500));
    });

    it('D17：并发期间锁仍然互斥 —— SET NX 失败 → 回「操作过于频繁」，且不重复换 openId', async () => {
      // 用一道门把第一个请求卡在「已持锁、还没走完业务」的状态，模拟真并发
      let releaseFirst: (openId: string | null) => void = () => {};
      const gate = new Promise<string | null>((resolve) => {
        releaseFirst = resolve;
      });
      jest.spyOn(service, 'getWxOpenId').mockReturnValue(gate);

      const first = callAppletToken({ jsCode: MOCK_JS_CODE });
      const second = await callAppletToken({ jsCode: MOCK_JS_CODE });

      expect(second).toEqual(portResult.info('操作过于频繁, 请稍后再试', 500));
      expect(second.data).toBeUndefined();
      // 并发被挡在换 openId 之前（不花微信接口的钱）
      expect(service.getWxOpenId).toHaveBeenCalledTimes(1);
      // 业务没结束前锁不能提前释放，否则并发互斥是假的
      expect(redisMock.del).not.toHaveBeenCalledWith(lockKeyOf(MOCK_JS_CODE));

      releaseFirst(MOCK_OPEN_ID);
      await expect(first).resolves.toEqual(
        expect.objectContaining({ statusCode: 200 }),
      );
      expect(redisMock.del).toHaveBeenCalledWith(lockKeyOf(MOCK_JS_CODE));
    });

    it('不同 jsCode 互不影响（锁按 key 分，不是全局锁）', async () => {
      const first = await callAppletToken({ jsCode: MOCK_JS_CODE });
      const second = await callAppletToken({ jsCode: 'another-js-code' });

      expect(first.statusCode).toBe(200);
      expect(second.statusCode).toBe(200);
      expect(redisMock.del).toHaveBeenCalledWith(lockKeyOf(MOCK_JS_CODE));
      expect(redisMock.del).toHaveBeenCalledWith(lockKeyOf('another-js-code'));
    });

    it('防重放不再依赖 30 秒自然过期：锁 TTL 仍是 30s（兵卒崩溃时的兑底），但正常路径会主动删', async () => {
      await callAppletToken({ jsCode: MOCK_JS_CODE });

      const setCall = (redisMock.set as jest.Mock).mock.calls.find((call) =>
        String(call[0]).startsWith('lock:applet-token:'),
      ) as unknown[];

      expect(setCall.slice(2)).toEqual(['EX', 30, 'NX']);
      expect(redisStore.has(lockKeyOf(MOCK_JS_CODE))).toBe(false);
    });

    it('业务抛异常时也不会把异常直接抛给调用方（回 501，响应体不含敏感信息）', async () => {
      jest
        .spyOn(service, 'getWxOpenId')
        .mockRejectedValue(new Error(`inner ${MOCK_OPEN_ID}`));

      const result = await callAppletToken({ jsCode: MOCK_JS_CODE });

      expect(result).toEqual(portResult.info('登录失败', 501));
      expect(JSON.stringify(result)).not.toContain(MOCK_OPEN_ID);
    });
  });
});
