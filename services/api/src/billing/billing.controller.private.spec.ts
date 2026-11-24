import { NotFoundException } from '@nestjs/common';
import { BillingController } from './billing.controller';
import config from '../config';

jest.mock('../config', () => ({
  __esModule: true,
  default: {
    deployMode: 'private',
    billingEnabled: false,
    frontEndUrl: 'http://localhost',
  },
}));

describe('BillingController private hard-off', () => {
  const billingService = {
    listPackageProducts: jest.fn(),
    getStripePublishableKey: jest.fn(),
    resolveCuplayerUserId: jest.fn(),
    assertUserExists: jest.fn(),
    handleCheckoutCompleted: jest.fn(),
    reconcilePendingOrdersForUser: jest.fn(),
    getUserPackageSummary: jest.fn().mockResolvedValue({
      packagetypeId: 9000,
      packagetypeName: 'private',
      serviceExpiration: null,
    }),
  };
  const paymentProviderFactory = {
    getProvider: jest.fn(() => ({
      createCheckout: jest.fn(),
      getCheckoutSessionStatus: jest.fn(),
      handleWebhook: jest.fn(),
    })),
  };

  let controller: BillingController;

  beforeEach(() => {
    (config as { deployMode: string }).deployMode = 'private';
    (config as { billingEnabled: boolean }).billingEnabled = false;
    controller = new BillingController(
      billingService as never,
      paymentProviderFactory as never,
    );
  });

  it('blocks packages list', () => {
    const res = controller.listPackages();
    expect(res.statusCode).toBe(404);
  });

  it('blocks checkout status', async () => {
    const res = await controller.getCheckoutStatus('sess', { user: { userid: 'u1' } } as never);
    expect(res.statusCode).toBe(404);
  });

  it('blocks reconcile', async () => {
    const res = await controller.reconcilePayments({
      user: { userid: 'u1' },
    } as never);
    expect(res.statusCode).toBe(404);
  });

  it('blocks stripe webhook with NotFoundException', async () => {
    await expect(
      controller.stripeWebhook({} as never),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('allows my-package summary in private', async () => {
    const res = await controller.getMyPackage({
      user: { userid: 'u1' },
    } as never);
    expect(res.statusCode).toBe(200);
    expect(billingService.getUserPackageSummary).toHaveBeenCalled();
  });
});
