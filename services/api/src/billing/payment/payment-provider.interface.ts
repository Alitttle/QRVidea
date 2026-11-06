import { Request } from 'express';
import {
  CheckoutSessionStatus,
  CreateCheckoutParams,
  CreateCheckoutResult,
} from '../types/billing.types';

/**
 * 支付渠道抽象：后续可扩展支付宝、微信等实现。
 */
export abstract class PaymentProvider {
  abstract readonly providerId: string;

  abstract createCheckout(
    params: CreateCheckoutParams,
  ): Promise<CreateCheckoutResult>;

  abstract getCheckoutSessionStatus(
    sessionId: string,
  ): Promise<CheckoutSessionStatus>;

  abstract handleWebhook(req: Request): Promise<void>;
}
