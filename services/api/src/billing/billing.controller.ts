import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
  NotFoundException,
} from '@nestjs/common';
import { Request } from 'express';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { RequestWithUser } from '../types/request';
import { portResult, PortResultType } from '../common/common';
import { BillingService, PackageProductDto } from './billing.service';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { PaymentProviderFactory } from './payment/payment-provider.factory';
import { resolveCheckoutFrontEndBase } from './payment/stripe/stripe-checkout-return-origin';
import config, { env } from '../config';

@Controller('billing')
export class BillingController {
  constructor(
    private readonly billingService: BillingService,
    private readonly paymentProviderFactory: PaymentProviderFactory,
  ) {}

  private assertBillingEnabled(): PortResultType<never> | null {
    if (config.deployMode === 'private' || config.billingEnabled === false) {
      return portResult.info('私有化部署未启用支付功能', 404);
    }
    return null;
  }

  @Get('packages')
  @UseGuards(ManageAuthGuard)
  listPackages(): PortResultType<PackageProductDto[]> {
    const disabled = this.assertBillingEnabled();
    if (disabled) {
      return disabled as PortResultType<PackageProductDto[]>;
    }
    return portResult.success('', this.billingService.listPackageProducts());
  }

  @Get('stripe/publishable-key')
  @UseGuards(ManageAuthGuard)
  getPublishableKey(): PortResultType<{ publishableKey: string }> {
    const disabled = this.assertBillingEnabled();
    if (disabled) {
      return disabled as PortResultType<{ publishableKey: string }>;
    }
    return portResult.success('', {
      publishableKey: this.billingService.getStripePublishableKey(),
    });
  }

  @Post('checkout')
  @UseGuards(ManageAuthGuard)
  async createCheckout(
    @Body() dto: CreateCheckoutDto,
    @Req() req: RequestWithUser,
  ): Promise<PortResultType<{ checkoutUrl: string; sessionId: string }>> {
    const disabled = this.assertBillingEnabled();
    if (disabled) {
      return disabled as PortResultType<{
        checkoutUrl: string;
        sessionId: string;
      }>;
    }
    const base = resolveCheckoutFrontEndBase({
      returnOrigin: dto.returnOrigin,
      allowReferer: config.allowReferer,
      fallback: config.frontEndUrl,
      allowLocalLoopbackPorts: env === 'local',
    });
    const successUrl = `${base}/#/secure/upgrade?payment=success&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${base}/#/secure/upgrade?payment=cancelled`;

    const userId = await this.billingService.resolveCuplayerUserId(req.user);
    await this.billingService.assertUserExists(userId);

    const provider = this.paymentProviderFactory.getProvider('stripe');
    const result = await provider.createCheckout({
      productId: dto.productId,
      userId,
      email: req.user.email ?? userId,
      successUrl,
      cancelUrl,
      locale: dto.locale,
    });

    return portResult.success('', {
      checkoutUrl: result.checkoutUrl,
      sessionId: result.sessionId,
    });
  }

  @Get('checkout/:sessionId/status')
  @UseGuards(ManageAuthGuard)
  async getCheckoutStatus(
    @Param('sessionId') sessionId: string,
    @Req() req: RequestWithUser,
  ): Promise<PortResultType<{ status: string; paymentStatus?: string }>> {
    const disabled = this.assertBillingEnabled();
    if (disabled) {
      return disabled as PortResultType<{
        status: string;
        paymentStatus?: string;
      }>;
    }
    const userId = await this.billingService.resolveCuplayerUserId(req.user);
    await this.billingService.assertCheckoutOwner(sessionId, userId);
    const provider = this.paymentProviderFactory.getProvider('stripe');
    const status = await provider.getCheckoutSessionStatus(sessionId);
    if (status.status === 'complete') {
      await this.billingService.handleCheckoutCompleted(sessionId);
    }
    return portResult.success('', status);
  }

  @Post('payments/reconcile')
  @UseGuards(ManageAuthGuard)
  async reconcilePayments(
    @Req() req: RequestWithUser,
  ): Promise<PortResultType<{ reconciled: boolean }>> {
    const disabled = this.assertBillingEnabled();
    if (disabled) {
      return disabled as PortResultType<{ reconciled: boolean }>;
    }
    const userId = await this.billingService.resolveCuplayerUserId(req.user);
    await this.billingService.reconcilePendingOrdersForUser(userId);
    return portResult.success('', { reconciled: true });
  }

  /** 当前登录用户套餐（本项目 DB：user.packagetypeId + available_traffic） */
  @Get('my-package')
  @UseGuards(ManageAuthGuard)
  async getMyPackage(@Req() req: RequestWithUser): Promise<
    PortResultType<{
      packagetypeId: number;
      packagetypeName: string | null;
      serviceExpiration: Date | null;
    }>
  > {
    // 私有化仍允许查询套餐摘要（买断套餐展示），不走 Stripe
    return portResult.success(
      '',
      await this.billingService.getUserPackageSummary(req.user),
    );
  }

  @Post('webhook/stripe')
  async stripeWebhook(@Req() req: Request): Promise<{ received: boolean }> {
    if (config.deployMode === 'private' || config.billingEnabled === false) {
      // 与其它 billing 路由一致：私有化硬关
      throw new NotFoundException('私有化部署未启用支付功能');
    }
    const provider = this.paymentProviderFactory.getProvider('stripe');
    await provider.handleWebhook(req);
    return { received: true };
  }
}
