import { HttpStatus } from '@nestjs/common';
import { PackageServiceContextService } from './package-service-context.service';

describe('PackageServiceContextService', () => {
  const owner = 'obc91664ae';
  const expiration = new Date('2026-12-31T00:00:00.000Z');
  let users: { getUserById: jest.Mock };
  let resources: { getSpaceItemStateByUserId: jest.Mock };
  let service: PackageServiceContextService;
  beforeEach(() => {
    users = { getUserById: jest.fn().mockResolvedValue({ userId: owner }) };
    resources = { getSpaceItemStateByUserId: jest.fn().mockResolvedValue({ getPackageExpireDate: () => expiration }) };
    service = new PackageServiceContextService(resources as never, users as never);
  });
  it('uses the current account package expiration and retains the response fields', async () => {
    expect(await service.getPackageServiceContext(owner, 'ignored@example.test')).toEqual({
      serviceExpiration: expiration, pendingPackage: null, pendingPackageEndDate: null,
    });
    expect(users.getUserById).toHaveBeenCalledWith(owner);
    expect(resources.getSpaceItemStateByUserId).toHaveBeenCalledWith(owner);
  });
  it('keeps a missing expiration null', async () => {
    resources.getSpaceItemStateByUserId.mockResolvedValue({ getPackageExpireDate: () => undefined });
    expect((await service.getPackageServiceContext(owner)).serviceExpiration).toBeNull();
  });
  it('rejects a missing account before querying package usage', async () => {
    users.getUserById.mockResolvedValue(null);
    await expect(service.getPackageServiceContext(owner)).rejects.toMatchObject({ status: HttpStatus.NOT_FOUND });
    expect(resources.getSpaceItemStateByUserId).not.toHaveBeenCalled();
  });
});
