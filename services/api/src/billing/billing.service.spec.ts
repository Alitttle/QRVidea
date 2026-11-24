import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BillingService } from './billing.service';
import { PaymentOrder } from './entities/payment-order.entity';
import { BillingCustomer } from './entities/billing-customer.entity';
import { User } from '../user/entity/user.entity';
import { PackageFulfillmentService } from './package-fulfillment.service';
import { StripePayClient } from './payment/stripe/stripe-pay.client';
import { UserPackageService } from '../user/user-package.service';
import { PackagetypeService } from '../user/packagetype.service';
import { STRIPE_METADATA_SOURCE } from './types/billing.types';
import config from '../config';

describe('BillingService', () => {
  let service: BillingService;
  const userRepository = {
    findOne: jest.fn(),
  };
  const orderRepository = {
    create: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    findOne: jest.fn(),
  };
  const customerRepository = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };
  const stripeClient = {
    retrieveCheckoutSession: jest.fn(),
    findOrCreateCustomer: jest.fn(),
    createHostedCheckout: jest.fn(),
  };
  const fulfillment = { applyPackagePurchase: jest.fn() };
  const transactionManager = { findOne: jest.fn(), update: jest.fn() };
  const originalPrices = { ...config.payConfig.stripePrices };

  beforeEach(async () => {
    jest.clearAllMocks();
    config.payConfig.stripePrices.standard = 'price_unit_standard';
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingService,
        {
          provide: getRepositoryToken(PaymentOrder, 'default'),
          useValue: orderRepository,
        },
        {
          provide: getRepositoryToken(BillingCustomer, 'default'),
          useValue: customerRepository,
        },
        {
          provide: getRepositoryToken(User, 'default'),
          useValue: userRepository,
        },
        {
          provide: PackageFulfillmentService,
          useValue: fulfillment,
        },
        {
          provide: StripePayClient,
          useValue: stripeClient,
        },
        {
          provide: UserPackageService,
          useValue: {},
        },
        {
          provide: PackagetypeService,
          useValue: {},
        },
      ],
    }).compile();

    service = module.get(BillingService);
  });

  afterEach(() => {
    Object.assign(config.payConfig.stripePrices, originalPrices);
  });

  describe('assertUserExists', () => {
    it('returns user when cuplayer userId exists', async () => {
      userRepository.findOne.mockResolvedValue({ userId: 'tb95619a05' });

      await expect(service.assertUserExists('tb95619a05')).resolves.toEqual({
        userId: 'tb95619a05',
      });
      expect(userRepository.findOne).toHaveBeenCalledWith({
        where: { userId: 'tb95619a05' },
        select: ['userId'],
      });
    });

    it('throws when user does not exist', async () => {
      userRepository.findOne.mockResolvedValue(null);

      await expect(service.assertUserExists('missing-user')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('resolveCuplayerUserId', () => {
    it('prefers userId from email', async () => {
      userRepository.findOne.mockResolvedValueOnce({ userId: 'u-from-email' });

      await expect(
        service.resolveCuplayerUserId({
          userid: 'token-id',
          email: 'a@b.com',
        }),
      ).resolves.toBe('u-from-email');
    });

    it('falls back to token userid', async () => {
      userRepository.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ userId: 'token-id' });

      await expect(
        service.resolveCuplayerUserId({
          userid: 'token-id',
          email: 'a@b.com',
        }),
      ).resolves.toBe('token-id');
    });
  });

  describe('createStripeCheckoutSession', () => {
    it('writes source and string ids onto checkout metadata', async () => {
      customerRepository.findOne.mockResolvedValue({
        providerCustomerId: 'cus_existing',
      });
      orderRepository.create.mockImplementation((row) => row);
      orderRepository.save.mockResolvedValue({ id: 99 });
      stripeClient.createHostedCheckout.mockResolvedValue({
        id: 'cs_test',
        url: 'https://checkout.stripe.test',
      });

      await service.createStripeCheckoutSession(
        {
          productId: 1,
          userId: 'user-1',
          email: 'a@b.com',
          successUrl: 'https://example.com/success',
          cancelUrl: 'https://example.com/cancel',
        },
        stripeClient as unknown as StripePayClient,
      );

      expect(stripeClient.createHostedCheckout).toHaveBeenCalledWith(
        expect.objectContaining({
          priceId: 'price_unit_standard',
          metadata: {
            userId: 'user-1',
            productId: '1',
            packagetypeId: '124',
            orderId: '99',
            source: STRIPE_METADATA_SOURCE,
          },
        }),
      );
    });
  });

  describe('confirmed payment fulfillment', () => {
    const order = {
      id: 99, userId: 'owner', productId: 1, packagetypeId: 124,
      provider: 'stripe', providerSessionId: 'cs_paid', amountCny: 1399, status: 'pending',
    };
    beforeEach(() => {
      orderRepository.findOne.mockResolvedValue({ ...order });
      Object.assign(orderRepository, { manager: { transaction: jest.fn(async action => action(transactionManager)) } });
      transactionManager.findOne.mockImplementation(async entity =>
        entity === PaymentOrder ? { ...order } : { userId: 'owner' });
      stripeClient.retrieveCheckoutSession.mockResolvedValue({
        id: 'cs_paid', status: 'complete', payment_status: 'paid',
        metadata: { source: STRIPE_METADATA_SOURCE, userId: 'owner', productId: '1', packagetypeId: '124', orderId: '99' },
      });
      fulfillment.applyPackagePurchase.mockResolvedValue(undefined);
    });

    it.each(['unpaid', undefined])('does not grant an unpaid or unknown payment (%s)', async payment_status => {
      stripeClient.retrieveCheckoutSession.mockResolvedValue({ id: 'cs_paid', status: 'complete', payment_status });
      await service.handleCheckoutCompleted('cs_paid');
      expect(fulfillment.applyPackagePurchase).not.toHaveBeenCalled();
      expect(transactionManager.update).not.toHaveBeenCalled();
    });

    it('locks the order and user, grants through the same transaction, then marks paid', async () => {
      await service.handleCheckoutCompleted('cs_paid');
      expect(transactionManager.findOne).toHaveBeenCalledWith(PaymentOrder, expect.objectContaining({
        where: { providerSessionId: 'cs_paid', provider: 'stripe' }, lock: { mode: 'pessimistic_write' },
      }));
      expect(transactionManager.findOne).toHaveBeenCalledWith(User, expect.objectContaining({
        where: { userId: 'owner' }, lock: { mode: 'pessimistic_write' },
      }));
      expect(fulfillment.applyPackagePurchase).toHaveBeenCalledWith({ userId: 'owner', packagetypeId: 124, amountCny: 1399 }, transactionManager);
      expect(transactionManager.update).toHaveBeenCalledWith(PaymentOrder, { id: 99 }, { status: 'paid', paidAt: expect.any(Date) });
      expect(fulfillment.applyPackagePurchase.mock.invocationCallOrder[0]).toBeLessThan(transactionManager.update.mock.invocationCallOrder[0]);
      expect(orderRepository.update).not.toHaveBeenCalled();
    });

    it('leaves a failed fulfillment retryable rather than marking it paid first', async () => {
      fulfillment.applyPackagePurchase.mockRejectedValueOnce(new Error('quota unavailable'));
      await expect(service.handleCheckoutCompleted('cs_paid')).rejects.toThrow('quota unavailable');
      expect(transactionManager.update).not.toHaveBeenCalled();
      await service.handleCheckoutCompleted('cs_paid');
      expect(fulfillment.applyPackagePurchase).toHaveBeenCalledTimes(2);
      expect(transactionManager.update).toHaveBeenCalledTimes(1);
    });

    it.each(['paid', 'cancelled', 'refunded'])('does not regrant a locked %s order', async status => {
      transactionManager.findOne.mockResolvedValueOnce({ ...order, status });
      await service.handleCheckoutCompleted('cs_paid');
      expect(fulfillment.applyPackagePurchase).not.toHaveBeenCalled();
    });

    it('rejects mismatched checkout metadata before any grant', async () => {
      stripeClient.retrieveCheckoutSession.mockResolvedValue({
        id: 'cs_paid', status: 'complete', payment_status: 'paid', metadata: { userId: 'other-owner' },
      });
      await expect(service.handleCheckoutCompleted('cs_paid')).rejects.toThrow();
      expect(fulfillment.applyPackagePurchase).not.toHaveBeenCalled();
    });

    it('does not query Stripe for a nonexistent local order', async () => {
      orderRepository.findOne.mockResolvedValue(null);
      await expect(service.handleCheckoutCompleted('cs_missing')).rejects.toBeInstanceOf(NotFoundException);
      expect(stripeClient.retrieveCheckoutSession).not.toHaveBeenCalled();
    });

    it('checks checkout ownership using both session and authenticated user', async () => {
      await service.assertCheckoutOwner('cs_paid', 'owner');
      expect(orderRepository.findOne).toHaveBeenCalledWith({
        where: { providerSessionId: 'cs_paid', userId: 'owner', provider: 'stripe' }, select: ['id'],
      });
      orderRepository.findOne.mockResolvedValue(null);
      await expect(service.assertCheckoutOwner('cs_paid', 'stranger')).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
