import { randomUUID } from 'crypto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaymentOrder } from './entities/payment-order.entity';
import { BillingCustomer } from './entities/billing-customer.entity';
import { User } from '../user/entity/user.entity';
import {
  CreateCheckoutParams,
  CreateCheckoutResult,
  PaymentProviderId,
  STRIPE_METADATA_SOURCE,
} from './types/billing.types';
import {
  getPackageProductByProductId,
  PACKAGE_PRODUCTS,
  resolveStripePriceId,
} from './config/package-products.config';
import { StripePayClient } from './payment/stripe/stripe-pay.client';
import { PackageFulfillmentService } from './package-fulfillment.service';
import { UserPackageService } from '../user/user-package.service';
import { PackagetypeService } from '../user/packagetype.service';
import { RequestWithUser } from '../types/request';
import config from '../config';
import { isForeignStripeSource } from './payment/stripe/stripe-webhook-source';

export type PackageProductDto = {
  productId: number;
  packagetypeId: number;
  priceMxn: number;
  originalPriceMxn: number;
  nameKey: string;
  purchasable: boolean;
};

@Injectable()
export class BillingService {
  constructor(
    @InjectRepository(PaymentOrder, 'default')
    private readonly orderRepository: Repository<PaymentOrder>,
    @InjectRepository(BillingCustomer, 'default')
    private readonly customerRepository: Repository<BillingCustomer>,
    @InjectRepository(User, 'default')
    private readonly userRepository: Repository<User>,
    private readonly fulfillmentService: PackageFulfillmentService,
    private readonly stripeClient: StripePayClient,
    private readonly userPackageService: UserPackageService,
    private readonly packagetypeService: PackagetypeService,
  ) {}

  async getUserPackageSummary(session: RequestWithUser['user']): Promise<{
    packagetypeId: number;
    packagetypeName: string | null;
    serviceExpiration: Date | null;
  }> {
    const userId = await this.resolveCuplayerUserId(session);
    const packagetypeId =
      await this.userPackageService.resolvePackagetypeIdForUser(userId);
    const packagetype =
      await this.packagetypeService.getPackagetype(packagetypeId);
    const traffic = await this.userPackageService.getAvailableTraffic(userId);
    return {
      packagetypeId,
      packagetypeName: packagetype?.name ?? null,
      serviceExpiration: traffic?.expirationtime ?? null,
    };
  }

  /** 支付成功回跳或概览刷新时，补偿本地未收到 webhook 的订单。 */
  async reconcilePendingOrdersForUser(userId: string): Promise<void> {
    const pendingOrders = await this.orderRepository.find({
      where: { userId, status: 'pending' },
      order: { id: 'DESC' },
      take: 10,
    });
    for (const order of pendingOrders) {
      const sessionId = order.providerSessionId;
      if (!sessionId.startsWith('cs_')) {
        continue;
      }
      try {
        await this.handleCheckoutCompleted(sessionId);
      } catch {
        // Stripe 不可达时跳过该订单
      }
    }
  }

  async assertUserExists(userId: string): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { userId },
      select: ['userId'],
    });
    if (!user) {
      throw new NotFoundException(`User not found: ${userId}`);
    }
    return user;
  }

  /** 支付/履约使用的 cuplayer.user.userId（与 get-user 邮箱查库一致） */
  async resolveCuplayerUserId(session: {
    userid: string;
    email?: string;
  }): Promise<string> {
    const email = session.email?.trim();
    if (email) {
      const byEmail = await this.userRepository.findOne({
        where: { email },
        select: ['userId'],
      });
      if (byEmail?.userId) {
        return byEmail.userId;
      }
    }
    const direct = await this.userRepository.findOne({
      where: { userId: session.userid },
      select: ['userId'],
    });
    if (direct?.userId) {
      return direct.userId;
    }
    throw new NotFoundException(`User not found: ${session.userid}`);
  }

  listPackageProducts(): PackageProductDto[] {
    return PACKAGE_PRODUCTS.map((p) => {
      let purchasable = false;
      try {
        resolveStripePriceId(p);
        purchasable = true;
      } catch {
        purchasable = false;
      }
      return {
        productId: p.productId,
        packagetypeId: p.packagetypeId,
        priceMxn: p.priceMxn,
        originalPriceMxn: p.originalPriceMxn,
        nameKey: p.nameKey,
        purchasable,
      };
    });
  }

  async createStripeCheckoutSession(
    params: CreateCheckoutParams,
    client: StripePayClient,
  ): Promise<CreateCheckoutResult> {
    const product = getPackageProductByProductId(params.productId);
    if (!product) {
      throw new NotFoundException(`Unknown productId: ${params.productId}`);
    }

    const priceId = resolveStripePriceId(product);
    const customerId = await this.resolveStripeCustomerId(
      params.userId,
      params.email,
      client,
    );

    const pendingOrder = this.orderRepository.create({
      userId: params.userId,
      productId: product.productId,
      packagetypeId: product.packagetypeId,
      provider: 'stripe' as PaymentProviderId,
      providerSessionId: `pending_${randomUUID()}`,
      amountCny: product.priceMxn,
      status: 'pending',
    });
    const savedOrder = await this.orderRepository.save(pendingOrder);

    const metadata = {
      userId: params.userId,
      productId: String(product.productId),
      packagetypeId: String(product.packagetypeId),
      orderId: String(savedOrder.id),
      source: STRIPE_METADATA_SOURCE,
    };

    try {
      const session = await client.createHostedCheckout({
        priceId,
        customerId,
        successUrl: params.successUrl,
        cancelUrl: params.cancelUrl,
        metadata,
        locale: params.locale,
      });

      if (!session.url) {
        throw new BadRequestException('Stripe checkout session missing url');
      }

      await this.orderRepository.update(
        { id: savedOrder.id },
        { providerSessionId: session.id },
      );

      return {
        sessionId: session.id,
        checkoutUrl: session.url,
      };
    } catch (error) {
      await this.orderRepository.update(
        { id: savedOrder.id },
        { status: 'failed' },
      );
      throw error;
    }
  }

  async handleCheckoutCompleted(sessionId: string): Promise<void> {
    const order = await this.orderRepository.findOne({
      where: { providerSessionId: sessionId, provider: 'stripe' },
    });
    if (!order) {
      throw new NotFoundException(`Order not found for session ${sessionId}`);
    }
    if (order.status === 'paid') {
      return;
    }

    const session = await this.stripeClient.retrieveCheckoutSession(sessionId);
    if (session.id !== sessionId || isForeignStripeSource(session.metadata)) {
      throw new BadRequestException('Checkout session does not match this order');
    }
    if (session.status !== 'complete' ||
      !['paid', 'no_payment_required'].includes(session.payment_status)) {
      return;
    }

    await this.orderRepository.manager.transaction(async manager => {
      const locked = await manager.findOne(PaymentOrder, {
        where: { providerSessionId: sessionId, provider: 'stripe' },
        lock: { mode: 'pessimistic_write' },
      });
      if (!locked) throw new NotFoundException(`Order not found for session ${sessionId}`);
      if (locked.status !== 'pending') return;
      const expectedMetadata = {
        userId: locked.userId, productId: String(locked.productId),
        packagetypeId: String(locked.packagetypeId), orderId: String(locked.id),
      };
      if (Object.entries(expectedMetadata).some(([key, value]) =>
        session.metadata?.[key] !== undefined && session.metadata[key] !== value)) {
        throw new BadRequestException('Checkout metadata does not match this order');
      }
      // Serialize different orders for the same account as well as duplicate callbacks.
      const user = await manager.findOne(User, {
        where: { userId: locked.userId }, lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new NotFoundException(`User not found: ${locked.userId}`);
      await this.fulfillmentService.applyPackagePurchase({
        userId: locked.userId,
        packagetypeId: Number(locked.packagetypeId),
        amountCny: Number(locked.amountCny),
      }, manager);
      await manager.update(PaymentOrder, { id: locked.id }, { status: 'paid', paidAt: new Date() });
    });
  }

  async assertCheckoutOwner(sessionId: string, userId: string): Promise<void> {
    if (!await this.orderRepository.findOne({
      where: { providerSessionId: sessionId, userId, provider: 'stripe' },
      select: ['id'],
    })) {
      throw new NotFoundException('Checkout session not found');
    }
  }

  async markOrderCancelled(sessionId: string): Promise<void> {
    await this.orderRepository.update(
      { providerSessionId: sessionId, status: 'pending' },
      { status: 'cancelled' },
    );
  }

  getStripePublishableKey(): string {
    const key = config.payConfig.publicKey?.trim();
    if (!key) {
      throw new BadRequestException(
        'Stripe publishable key not configured. Set STRIPE_PUBLIC_KEY in .env.',
      );
    }
    return key;
  }

  private async resolveStripeCustomerId(
    userId: string,
    email: string,
    client: StripePayClient,
  ): Promise<string> {
    const existing = await this.customerRepository.findOne({
      where: { userId, provider: 'stripe' },
    });
    if (existing?.providerCustomerId) {
      return existing.providerCustomerId;
    }

    const providerCustomerId = await client.findOrCreateCustomer(email, userId);
    const row = this.customerRepository.create({
      userId,
      provider: 'stripe',
      providerCustomerId,
    });
    await this.customerRepository.save(row);
    return providerCustomerId;
  }
}
