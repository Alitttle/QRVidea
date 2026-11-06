import { PackageServiceContextService } from './package-service-context.service';

describe('PackageServiceContextService', () => {
  it('returns package service fields for payment page', async () => {
    const expiration = new Date('2026-12-31T00:00:00.000Z');
    const userResourceAvailableService = {
      getSpaceItemState: jest.fn().mockResolvedValue({
        getPackageExpireDate: () => expiration,
      }),
    };
    const userService = {
      getCcUserById: jest.fn().mockResolvedValue({ userid: 'obc91664ae' }),
      findUnionUserByEmail: jest.fn().mockResolvedValue({ unionid: 'union-1' }),
    };
    const pcsApiClient = {
      getCoolPackageWaitOpenRecords: jest.fn().mockResolvedValue([
        {
          startDate: '2026-07-01',
          endDate: '2027-06-30',
        },
      ]),
    };

    const service = new PackageServiceContextService(
      userResourceAvailableService as never,
      userService as never,
      pcsApiClient as never,
    );

    const result = await service.getPackageServiceContext(
      'obc91664ae',
      'test@cuplayer.com',
    );

    expect(result.serviceExpiration).toEqual(expiration);
    expect(result.pendingPackage).toEqual({
      startDate: '2026-07-01',
      endDate: '2027-06-30',
    });
    expect(result.pendingPackageEndDate).toBe('2027-06-30');
  });
});
