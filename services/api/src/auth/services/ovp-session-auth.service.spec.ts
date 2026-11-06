jest.mock('../../common/initRedis', () => ({
  __esModule: true,
  initVodRedis: jest.fn(),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { OvpSessionAuthService } from './ovp-session-auth.service';
import { UserService } from '../../user/user.service';
import { CommonUserUtilsService } from '../../common-user-utils/common-user-utils';
import { initVodRedis } from '../../common/initRedis';

const vodRedisMock = {
  callBuffer: jest.fn(),
};

describe('OvpSessionAuthService', () => {
  let service: OvpSessionAuthService;

  beforeEach(async () => {
    vodRedisMock.callBuffer.mockReset();
    (initVodRedis as jest.Mock).mockResolvedValue(vodRedisMock);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OvpSessionAuthService,
        {
          provide: UserService,
          useValue: {
            getCcUserById: jest.fn().mockResolvedValue({ userid: 'obc91664ae' }),
          },
        },
        {
          provide: CommonUserUtilsService,
          useValue: {
            getCcUserId: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get(OvpSessionAuthService);
  });

  it('reads spring session from vod redis', async () => {
    const useridRaw = Buffer.concat([
      Buffer.from([0xac, 0xed, 0x00, 0x05, 0x74, 0x00, 0x0a]),
      Buffer.from('obc91664ae', 'utf8'),
    ]);
    const emailRaw = Buffer.concat([
      Buffer.from([0xac, 0xed, 0x00, 0x05, 0x74, 0x00, 0x11]),
      Buffer.from('2114405190@qq.com', 'utf8'),
    ]);

    vodRedisMock.callBuffer.mockResolvedValue([
      Buffer.from('sessionAttr:userid'),
      useridRaw,
      Buffer.from('sessionAttr:email'),
      emailRaw,
    ]);

    const user = await service.resolveUserFromSessionId('test-session-id');

    expect(initVodRedis).toHaveBeenCalled();
    expect(vodRedisMock.callBuffer).toHaveBeenCalledWith(
      'HGETALL',
      'spring:session:sessions:test-session-id',
    );
    expect(user).toMatchObject({
      userid: 'obc91664ae',
      ccUserId: 'obc91664ae',
      email: '2114405190@qq.com',
      jwtType: 'ovp-session',
    });
  });

  it('returns null when vod redis session is empty', async () => {
    vodRedisMock.callBuffer.mockResolvedValue([]);

    const user = await service.resolveUserFromSessionId('missing-session');

    expect(user).toBeNull();
  });
});
