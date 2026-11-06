import { UserChildrenService } from './user-children.service';
import { ChildUserLevel } from '../common/type';
import { UserForToken } from '../types/request';

describe('UserChildrenService', () => {
  let service: UserChildrenService;
  const childrenRepo = {
    count: jest.fn(),
    createQueryBuilder: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn((x) => x),
    save: jest.fn(async (x) => x),
    delete: jest.fn(),
  };
  const userRepo = { findOne: jest.fn() };
  const userPackageService = {
    resolvePackagetypeIdForUser: jest.fn(),
  };
  const applicationRepo = {
    findOne: jest.fn(),
    create: jest.fn((x) => x),
    save: jest.fn(async (x) => x),
  };
  const areaAccessRepo = {
    create: jest.fn((x) => x),
    save: jest.fn(async (x) => x),
    delete: jest.fn(),
  };

  const main: UserForToken = {
    userid: 'u1',
    ccUserId: 'cc1',
    username: 'main',
    email: 'main@test.com',
    name: 'main',
    isAdministrator: true,
    webDomain: '',
    jwtType: 'manage',
  };

  const childUser: UserForToken = {
    ...main,
    childuserid: 'c1',
    userlevel: '1',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new UserChildrenService(
      childrenRepo as any,
      userRepo as any,
      applicationRepo as any,
      areaAccessRepo as any,
      userPackageService as any,
    );
  });

  it('rejects child managing sub-accounts', async () => {
    const r = await service.getQuota(childUser);
    expect(r.success).toBe(false);
  });

  it('returns quota from package map', async () => {
    childrenRepo.count.mockResolvedValue(1);
    userPackageService.resolvePackagetypeIdForUser.mockResolvedValue(117);
    const r = await service.getQuota(main);
    expect(r.success).toBe(true);
    expect(r.data).toEqual({ used: 1, max: 2 });
  });

  it('blocks create when at quota', async () => {
    childrenRepo.count.mockResolvedValue(2);
    childrenRepo.findOne.mockResolvedValue(null);
    userRepo.findOne.mockResolvedValue(null);
    userPackageService.resolvePackagetypeIdForUser.mockResolvedValue(117);
    const r = await service.create(main, {
      email: 'new@test.com',
      password: 'abc12345',
      childusername: 'n',
      userlevel: ChildUserLevel.OPERATOR,
      expiredate: '2099-01-01',
    });
    expect(r.success).toBe(false);
    expect(r.message).toContain('上限');
  });

  it('rejects live administrator on create', async () => {
    const r = await service.create(main, {
      email: 'new@test.com',
      password: 'abc12345',
      childusername: 'n',
      userlevel: ChildUserLevel.LIVE_ADMINISTRATOR,
      expiredate: '2099-01-01',
    });
    expect(r.success).toBe(false);
    expect(r.message).toContain('直播管理员');
  });

  it('creates child with application and area access', async () => {
    childrenRepo.count.mockResolvedValue(0);
    childrenRepo.findOne.mockImplementation(async (opts: any) => {
      // after save, getOrDefaultApplication looks up by childuserid
      if (opts?.where?.childuserid) {
        return {
          childuserid: opts.where.childuserid,
          userid: 'cc1',
          appId: 'appid12345',
          secretKey: 'sk',
        };
      }
      if (opts?.where?.childemail) return null;
      return null;
    });
    userRepo.findOne.mockImplementation(async (opts: any) => {
      if (opts?.where?.email) return null;
      return { userId: 'cc1', email: 'main@test.com' };
    });
    userPackageService.resolvePackagetypeIdForUser.mockResolvedValue(118);
    applicationRepo.findOne.mockResolvedValue(null);

    const r = await service.create(main, {
      email: 'new@test.com',
      password: 'abc12345',
      childusername: 'n',
      userlevel: ChildUserLevel.OPERATOR,
      expiredate: '2099-01-01',
    });
    expect(r.success).toBe(true);
    expect(childrenRepo.save).toHaveBeenCalled();
    expect(areaAccessRepo.save).toHaveBeenCalled();
    expect(applicationRepo.save).toHaveBeenCalled();
  });
});
