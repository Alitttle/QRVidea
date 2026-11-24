import { NotFoundException } from '@nestjs/common';
import { BillingController } from './billing.controller';

jest.mock('../config', () => ({
  __esModule: true, env: 'production',
  default: { deployMode: 'cloud', billingEnabled: true },
}));

describe('authenticated checkout status', () => {
  const req = { user: { userid: 'current-user', email: 'current@example.test' } } as never;
  let controller: BillingController;
  let service: { resolveCuplayerUserId: jest.Mock; assertCheckoutOwner: jest.Mock; handleCheckoutCompleted: jest.Mock };
  let provider: { getCheckoutSessionStatus: jest.Mock };
  beforeEach(() => {
    service = {
      resolveCuplayerUserId: jest.fn().mockResolvedValue('owner'),
      assertCheckoutOwner: jest.fn().mockResolvedValue(undefined),
      handleCheckoutCompleted: jest.fn().mockResolvedValue(undefined),
    };
    provider = { getCheckoutSessionStatus: jest.fn().mockResolvedValue({ status: 'complete', paymentStatus: 'paid' }) };
    controller = new BillingController(service as never, { getProvider: () => provider } as never);
  });

  it('checks the owner before querying Stripe or attempting fulfillment', async () => {
    const result = await controller.getCheckoutStatus('cs_owned', req);
    expect(service.resolveCuplayerUserId).toHaveBeenCalledWith((req as any).user);
    expect(service.assertCheckoutOwner).toHaveBeenCalledWith('cs_owned', 'owner');
    expect(service.assertCheckoutOwner.mock.invocationCallOrder[0]).toBeLessThan(provider.getCheckoutSessionStatus.mock.invocationCallOrder[0]);
    expect(service.handleCheckoutCompleted).toHaveBeenCalledWith('cs_owned');
    expect(result.data).toEqual({ status: 'complete', paymentStatus: 'paid' });
  });

  it('returns the same not-found error for missing and another account\'s checkout', async () => {
    service.assertCheckoutOwner.mockRejectedValue(new NotFoundException('Checkout session not found'));
    await expect(controller.getCheckoutStatus('cs_other', req)).rejects.toBeInstanceOf(NotFoundException);
    expect(provider.getCheckoutSessionStatus).not.toHaveBeenCalled();
    expect(service.handleCheckoutCompleted).not.toHaveBeenCalled();
  });

  it('does not attempt fulfillment for an open checkout', async () => {
    provider.getCheckoutSessionStatus.mockResolvedValue({ status: 'open', paymentStatus: 'unpaid' });
    const result = await controller.getCheckoutStatus('cs_open', req);
    expect(result.data).toEqual({ status: 'open', paymentStatus: 'unpaid' });
    expect(service.handleCheckoutCompleted).not.toHaveBeenCalled();
  });
});
