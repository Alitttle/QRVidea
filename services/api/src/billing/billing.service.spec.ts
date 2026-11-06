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

  beforeEach(async () => {
    jest.clearAllMocks();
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
          useValue: {},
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
});
