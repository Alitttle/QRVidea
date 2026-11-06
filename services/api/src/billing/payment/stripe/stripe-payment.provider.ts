import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Request } from 'express';
import { PaymentProvider } from '../payment-provider.interface';
import { StripePayClient } from './stripe-pay.client';
import {
  CheckoutSessionStatus,
  CreateCheckoutParams,
  CreateCheckoutResult,
} from '../../types/billing.types';
import { BillingService } from '../../billing.service';
import { isForeignStripeSource } from './stripe-webhook-source';

type CheckoutSessionObject = {
  id: string;
  metadata?: { source?: string } | null;
};

@Injectable()
export class StripePaymentProvider extends PaymentProvider {
  readonly providerId = 'stripe';
  private readonly logger = new Logger(StripePaymentProvider.name);

  constructor(
    private readonly billingService: BillingService,
    private readonly client: StripePayClient,
  ) {
    super();
  }

  async createCheckout(
    params: CreateCheckoutParams,
  ): Promise<CreateCheckoutResult> {
    return this.billingService.createStripeCheckoutSession(params, this.client);
  }

  async getCheckoutSessionStatus(
    sessionId: string,
  ): Promise<CheckoutSessionStatus> {
    const session = await this.client.retrieveCheckoutSession(sessionId);
    const status = session.status ?? 'unknown';
    if (status === 'open' || status === 'complete' || status === 'expired') {
      return {
        status,
        paymentStatus: session.payment_status ?? undefined,
      };
    }
    return { status: 'unknown', paymentStatus: session.payment_status };
  }

  async handleWebhook(req: Request): Promise<void> {
    const sig = req.headers['stripe-signature'];
    if (typeof sig !== 'string') {
      throw new Error('Missing stripe-signature header');
    }
    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
    if (!rawBody) {
      throw new Error('Missing raw body for Stripe webhook');
    }
    this.logger.error('Stripe webhook received', rawBody.toString());
    const event = await this.client.constructWebhookEvent(rawBody, sig);

    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const session = event.data.object as CheckoutSessionObject;
        if (isForeignStripeSource(session.metadata)) {
          return;
        }
        try {
          await this.billingService.handleCheckoutCompleted(session.id);
        } catch (error) {
          if (error instanceof NotFoundException) {
            this.logger.warn(
              `Ignoring ${event.type} for ${session.id}: no local PaymentOrder`,
            );
            return;
          }
          throw error;
        }
        break;
      }
      case 'checkout.session.expired': {
        const session = event.data.object as CheckoutSessionObject;
        if (isForeignStripeSource(session.metadata)) {
          return;
        }
        await this.billingService.markOrderCancelled(session.id);
        break;
      }
      default:
        break;
    }
  }
}
