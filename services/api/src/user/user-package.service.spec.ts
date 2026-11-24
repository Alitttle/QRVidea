import { UserPackageService } from './user-package.service';
import { Packagetype } from './entity/packagetype.entity';
import { EntityManager } from 'typeorm';

describe('UserPackageService', () => {
  const packagetype = {
    id: 49,
    name: '免费版',
    flow: 10 * 1024 * 1024 * 1024,
    space: 5 * 1024 * 1024 * 1024,
    del: 0,
    addtime: new Date(),
    addvalidity: 0,
  } as Packagetype;

  it('buildQuotaView should compute available space and flow', () => {
    const service = new UserPackageService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    const view = service.buildQuotaView({
      userId: 'u1',
      availableTraffic: {
        space: 1000,
        flow: 2000,
        expirationtime: new Date(Date.now() + 86400000),
      } as never,
      usedSpace: 200,
      usedFlow: 300,
      packagetype,
    });
    expect(view.availableSpace).toBe(800);
    expect(view.availableFlow).toBe(1700);
    expect(view.expired).toBe(false);
  });

  it.each([
    { host: 'another-server', port: 23306 },
    { host: '127.0.0.1', port: 3306 },
    { host: '127.0.0.1', port: 23306, replication: {} },
  ])('refuses cross-server or replicated transactions before writes: %o', async quotaOptions => {
    const quotaRepository = { manager: { connection: { options: { type: 'mysql', ...quotaOptions } } } };
    const transaction = {
      connection: { options: { type: 'mysql', host: '127.0.0.1', port: 23306 } },
      getRepository: jest.fn(),
    };
    const service = new UserPackageService(quotaRepository as never, {} as never, {} as never, {} as never);
    await expect(service.applyPackagetypeToUser({
      userId: 'u1', packagetype, amountCny: 1399, manager: transaction as unknown as EntityManager,
    })).rejects.toThrow('same MySQL server');
    expect(transaction.getRepository).not.toHaveBeenCalled();
  });
});
