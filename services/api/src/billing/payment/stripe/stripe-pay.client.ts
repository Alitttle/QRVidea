import { ServiceUnavailableException } from '@nestjs/common';
import Stripe from 'stripe';
import config from '../../../config';
import { createLocalHttpsProxyAgent } from '../../../auth/google-oauth-proxy';
import { CheckoutMetadata } from '../../types/billing.types';
import { resolveStripeCheckoutLocale } from './stripe-checkout-locale';

export function isStripeConfigured(): boolean {
  return Boolean(config.payConfig.privateKey?.trim());
}

export class StripePayClient {
  private stripePromise: Promise<Stripe> | null = null;

  private getStripe(): Promise<Stripe> {
    if (!this.stripePromise) {
      this.stripePromise = this.initStripe();
    }
    return this.stripePromise;
  }

  private async initStripe(): Promise<Stripe> {
    const key = config.payConfig.privateKey?.trim();
    if (!key) {
      throw new ServiceUnavailableException(
        'Stripe is not configured. Set STRIPE_SECRET_KEY in .env (see Stripe Dashboard → API keys).',
      );
    }
    const httpAgent = await createLocalHttpsProxyAgent();
    return new Stripe(key, {
      apiVersion: '2025-02-24.acacia',
      httpAgent: httpAgent ?? undefined,
    });
  }

  async constructWebhookEvent(
    rawBody: Buffer,
    signature: string,
  ): Promise<Stripe.Event> {
    const secret = config.payConfig.endpointSecret?.trim();
    if (!secret) {
      throw new ServiceUnavailableException(
        'Stripe webhook secret not configured. Set STRIPE_WEBHOOK_SECRET in .env.',
      );
    }
    const stripe = await this.getStripe();
    return stripe.webhooks.constructEvent(rawBody, signature, secret);
  }

  async findOrCreateCustomer(email: string, userId: string): Promise<string> {
    const stripe = await this.getStripe();
    const existing = await stripe.customers.list({ email, limit: 1 });
    if (existing.data[0]?.id) {
      return existing.data[0].id;
    }
    const customer = await stripe.customers.create({
      email,
      metadata: { userId },
    });
    return customer.id;
  }

  async createHostedCheckout(options: {
    priceId: string;
    customerId: string;
    successUrl: string;
    cancelUrl: string;
    metadata: CheckoutMetadata;
    locale?: string;
  }): Promise<Stripe.Checkout.Session> {
    const { priceId, customerId, successUrl, cancelUrl, metadata, locale } =
      options;
    const stripe = await this.getStripe();
    const stripeLocale = resolveStripeCheckoutLocale(locale);
    // Mexico annual plans use Stripe recurring prices (interval: year).
    return stripe.checkout.sessions.create({
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      mode: 'subscription',
      success_url: successUrl,
      cancel_url: cancelUrl,
      locale: stripeLocale,
      subscription_data: {
        metadata: metadata as unknown as Stripe.MetadataParam,
      },
      metadata: metadata as unknown as Stripe.MetadataParam,
    });
  }

  async retrieveCheckoutSession(
    sessionId: string,
  ): Promise<Stripe.Checkout.Session> {
    const stripe = await this.getStripe();
    return stripe.checkout.sessions.retrieve(sessionId);
  }
}
