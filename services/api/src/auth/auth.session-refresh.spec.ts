/**
 * Acceptance tests for ticket 23438 D1a/D1b (aligned with Coding AuthService API).
 */
jest.mock('../common/initRedis', () => ({
  __esModule: true,
  initVodRedis: jest.fn(),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Redis } from 'ioredis';
import { AuthService } from './auth.service';
import { AliyunSmsService } from '../aliyun-sms/aliyun-sms.service';
import { UserService } from '../user/user.service';
import { PolyvApiService } from '../polyv-api/polyv-api.service';
import { UnionUser } from '../user/entity/union-user.entity';
import { CommonUserUtilsService } from '../common-user-utils/common-user-utils';
import { initVodRedis } from '../common/initRedis';
import apollo from '../config/runtime-settings';
import { portResult } from '../common/common';

function javaSerializedString(value: string): Buffer {
  const body = Buffer.from(value, 'utf8');
  const header = Buffer.from([0xac, 0xed, 0x00, 0x05, 0x74, 0x00, body.length]);
  return Buffer.concat([header, body]);
}

/** Flat HGETALL buffer reply: [field, value, field, value, ...] */
function hgetallBufferReply(
  attrs: Record<string, string>,
): Buffer[] {
  const out: Buffer[] = [];
  for (const [k, v] of Object.entries(attrs)) {
    out.push(Buffer.from(`sessionAttr:${k}`, 'utf8'));
    out.push(javaSerializedString(v));
  }
  return out;
}

describe('AuthService session refresh (23438 D1a/D1b)', () => {
  let service: AuthService;
  let redisMock: jest.Mocked<Pick<Redis, 'set' | 'get' | 'del'>>;
  let vodRedisMock: {
    exists: jest.Mock;
    del: jest.Mock;
    callBuffer: jest.Mock;
    set: jest.Mock;
    get: jest.Mock;
  };
  let userServiceMock: jest.Mocked<Partial<UserService>>;

  const userid = 'g2f5341d3f';
  const placeholderEmail = `polyv-default-${userid}@polyv.net`;
  const realEmail = 'buyer@example.com';
  const manageToken = 'manage-token-23438';
  const staleSessionId = 'stale-ovp-session-id';

  beforeEach(async () => {
    redisMock = {
      set: jest.fn(),
      get: jest.fn(),
      del: jest.fn(),
    } as any;

    vodRedisMock = {
      exists: jest.fn(),
      del: jest.fn(),
      callBuffer: jest.fn(),
      set: jest.fn(),
      get: jest.fn(),
    };

    (initVodRedis as jest.Mock).mockResolvedValue(vodRedisMock);

    userServiceMock = {
      getUnionUserByUnionId: jest.fn(),
      findUserByEmail: jest.fn(),
      findUnionUserByEmail: jest.fn(),
      updateUser: jest.fn().mockResolvedValue(undefined),
      setPasswordNull: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: JwtService,
          useValue: { sign: jest.fn().mockReturnValue('mock-jwt') },
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: redisMock,
        },
        {
          provide: AliyunSmsService,
          useValue: { sendSingleSms: jest.fn() },
        },
        {
          provide: UserService,
          useValue: userServiceMock,
        },
        {
          provide: PolyvApiService,
          useValue: {},
        },
        {
          provide: getRepositoryToken(UnionUser, 'polyv'),
          useValue: { count: jest.fn() },
        },
        {
          provide: CommonUserUtilsService,
          useValue: { getCcUserId: jest.fn((id: string) => id) },
        },
      ],
    }).compile();

    service = module.get(AuthService);
    jest.clearAllMocks();
    (initVodRedis as jest.Mock).mockResolvedValue(vodRedisMock);
  });

  describe('completeInformation — invalidate Spring session after placeholder bind (D1a)', () => {
    beforeEach(() => {
      redisMock.set.mockResolvedValue('OK' as any);
      redisMock.get.mockResolvedValue(
        JSON.stringify({
          userid,
          email: placeholderEmail,
          jwtType: 'manage',
        }),
      );
      (apollo.isDefaultEmail as jest.Mock).mockImplementation(
        (_uid: string, email?: string) =>
          Boolean(email && email.startsWith('polyv-default-')),
      );
      userServiceMock.getUnionUserByUnionId!.mockResolvedValue({
        unionId: userid,
        email: placeholderEmail,
      } as any);
      userServiceMock.findUserByEmail!.mockResolvedValue(null);
      userServiceMock.findUnionUserByEmail!.mockResolvedValue(null);
      jest
        .spyOn(service, 'completeInformationApi')
        .mockResolvedValue({ data: { code: 200 } } as any);
    });

    it('deletes spring:session:sessions:{sessionId} when binding real email over placeholder', async () => {
      const result = await service.completeInformation({
        body: {
          email: realEmail,
          name: 'Buyer',
          company: 'Acme',
        },
        userid,
        token: manageToken,
        sessionId: staleSessionId,
      });

      expect(result).toEqual(portResult.success('完善信息成功'));
      expect(vodRedisMock.del).toHaveBeenCalledWith(
        `spring:session:sessions:${staleSessionId}`,
      );
    });

    it('clears ovp-sessionid cookie via res when provided', async () => {
      const res: any = { clearCookie: jest.fn() };
      await service.completeInformation({
        body: { email: realEmail, name: 'Buyer', company: 'Acme' },
        userid,
        token: manageToken,
        sessionId: staleSessionId,
        res,
      });
      expect(res.clearCookie).toHaveBeenCalledWith(
        'ovp-sessionid',
        expect.objectContaining({ domain: '.cuplayer.com' }),
      );
    });

    it('still updates manage-token Redis email when replacing placeholder', async () => {
      await service.completeInformation({
        body: { email: realEmail, name: 'Buyer', company: 'Acme' },
        userid,
        token: manageToken,
        sessionId: staleSessionId,
      });

      expect(redisMock.set).toHaveBeenCalledWith(
        manageToken,
        expect.stringContaining(realEmail),
        'EX',
        expect.any(Number),
      );
    });
  });

  describe('redirectToOldUrl — force mint when stale (D1b)', () => {
    const mockRes = () => {
      const res: any = {
        cookie: jest.fn().mockReturnThis(),
        send: jest.fn().mockReturnThis(),
      };
      return res;
    };

    const baseReq = {
      user: { userid, email: realEmail },
      cookies: { 'ovp-sessionid': staleSessionId },
      headers: {},
    } as any;

    beforeEach(() => {
      jest.spyOn(service, 'getCookie').mockResolvedValue('fresh-session-id');
    });

    it('mints a new ovp-sessionid when sessionId is cleared (no early-return)', async () => {
      vodRedisMock.exists.mockResolvedValue(1);
      const res = mockRes();

      await service.redirectToOldUrl({
        req: baseReq,
        res,
        sessionId: undefined,
        ip: '127.0.0.1',
        userAgent: 'jest',
      });

      expect(service.getCookie).toHaveBeenCalled();
      expect(res.cookie).toHaveBeenCalledWith(
        'ovp-sessionid',
        'fresh-session-id',
        expect.objectContaining({ domain: '.cuplayer.com' }),
      );
    });

    it('mints a new ovp-sessionid when forceRefresh is truthy even if Redis session exists', async () => {
      vodRedisMock.exists.mockResolvedValue(1);
      const res = mockRes();

      await service.redirectToOldUrl({
        req: baseReq,
        res,
        sessionId: staleSessionId,
        ip: '127.0.0.1',
        userAgent: 'jest',
        forceRefresh: true,
      });

      expect(service.getCookie).toHaveBeenCalled();
      expect(vodRedisMock.del).toHaveBeenCalledWith(
        `spring:session:sessions:${staleSessionId}`,
      );
      expect(res.cookie).toHaveBeenCalledWith(
        'ovp-sessionid',
        'fresh-session-id',
        expect.any(Object),
      );
    });

    it('mints when manage-token email differs from Spring session email', async () => {
      vodRedisMock.exists.mockResolvedValue(1);
      vodRedisMock.callBuffer.mockResolvedValue(
        hgetallBufferReply({
          email: placeholderEmail,
          userid,
        }),
      );
      const res = mockRes();

      await service.redirectToOldUrl({
        req: baseReq,
        res,
        sessionId: staleSessionId,
        ip: '127.0.0.1',
        userAgent: 'jest',
      });

      expect(vodRedisMock.callBuffer).toHaveBeenCalledWith(
        'HGETALL',
        `spring:session:sessions:${staleSessionId}`,
      );
      expect(service.getCookie).toHaveBeenCalled();
      expect(res.cookie).toHaveBeenCalledWith(
        'ovp-sessionid',
        'fresh-session-id',
        expect.any(Object),
      );
    });

    it('early-returns when session exists and emails match (no forceRefresh)', async () => {
      vodRedisMock.exists.mockResolvedValue(1);
      vodRedisMock.callBuffer.mockResolvedValue(
        hgetallBufferReply({
          email: realEmail,
          userid,
        }),
      );
      const res = mockRes();

      await service.redirectToOldUrl({
        req: { ...baseReq, user: { userid, email: realEmail } },
        res,
        sessionId: staleSessionId,
        ip: '127.0.0.1',
        userAgent: 'jest',
      });

      expect(service.getCookie).not.toHaveBeenCalled();
      expect(res.send).toHaveBeenCalledWith(portResult.success('success'));
    });
  });
});
