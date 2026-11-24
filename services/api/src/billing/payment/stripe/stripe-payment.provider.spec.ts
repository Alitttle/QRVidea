import { Logger, NotFoundException } from '@nestjs/common';
import { Request } from 'express';
import Stripe from 'stripe';
import { StripePaymentProvider } from './stripe-payment.provider';
import { StripePayClient } from './stripe-pay.client';
import { BillingService } from '../../billing.service';
import { STRIPE_METADATA_SOURCE } from '../../types/billing.types';

describe('StripePaymentProvider.handleWebhook', () => {
  let provider: StripePaymentProvider;
  let billingService: {
    handleCheckoutCompleted: jest.Mock;
    markOrderCancelled: jest.Mock;
  };
  let constructWebhookEvent: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    billingService = {
      handleCheckoutCompleted: jest.fn().mockResolvedValue(undefined),
      markOrderCancelled: jest.fn().mockResolvedValue(undefined),
    };
    constructWebhookEvent = jest.fn();
    provider = new StripePaymentProvider(
      billingService as unknown as BillingService,
      {
        constructWebhookEvent,
      } as unknown as StripePayClient,
    );
  });

  function webhookRequest(): Request {
    return {
      headers: { 'stripe-signature': 'sig' },
      rawBody: Buffer.from('{}'),
    } as unknown as Request;
  }

  function sessionEvent(
    type: Stripe.Event['type'],
    metadata: { source?: string } | undefined,
  ): Stripe.Event {
    return {
      type,
      data: {
        object: {
          id: 'cs_test_1',
          metadata,
        },
      },
    } as Stripe.Event;
  }

  it('ignores checkout.session.completed from another source', async () => {
    constructWebhookEvent.mockResolvedValue(
      sessionEvent('checkout.session.completed', { source: 'other-app' }),
    );

    await expect(provider.handleWebhook(webhookRequest())).resolves.toBeUndefined();
    expect(billingService.handleCheckoutCompleted).not.toHaveBeenCalled();
  });

  it('fulfills checkout.session.completed for this billing source', async () => {
    constructWebhookEvent.mockResolvedValue(
      sessionEvent('checkout.session.completed', {
        source: STRIPE_METADATA_SOURCE,
      }),
    );

    await provider.handleWebhook(webhookRequest());
    expect(billingService.handleCheckoutCompleted).toHaveBeenCalledWith(
      'cs_test_1',
    );
  });

  it('ignores missing local PaymentOrder without throwing', async () => {
    constructWebhookEvent.mockResolvedValue(
      sessionEvent('checkout.session.completed', {
        source: STRIPE_METADATA_SOURCE,
      }),
    );
    billingService.handleCheckoutCompleted.mockRejectedValue(
      new NotFoundException('Order not found for session cs_test_1'),
    );

    await expect(provider.handleWebhook(webhookRequest())).resolves.toBeUndefined();
  });

  it('fulfills historic sessions that have no source when a local order exists', async () => {
    constructWebhookEvent.mockResolvedValue(
      sessionEvent('checkout.session.completed', undefined),
    );

    await provider.handleWebhook(webhookRequest());
    expect(billingService.handleCheckoutCompleted).toHaveBeenCalledWith(
      'cs_test_1',
    );
  });

  it('ignores historic sessions with no source and no local order', async () => {
    constructWebhookEvent.mockResolvedValue(
      sessionEvent('checkout.session.completed', undefined),
    );
    billingService.handleCheckoutCompleted.mockRejectedValue(
      new NotFoundException('Order not found for session cs_test_1'),
    );

    await expect(provider.handleWebhook(webhookRequest())).resolves.toBeUndefined();
  });

  it('ignores checkout.session.expired from another source', async () => {
    constructWebhookEvent.mockResolvedValue(
      sessionEvent('checkout.session.expired', { source: 'other-app' }),
    );

    await expect(provider.handleWebhook(webhookRequest())).resolves.toBeUndefined();
    expect(billingService.markOrderCancelled).not.toHaveBeenCalled();
  });

  it('does not log webhook customer data even when signature validation fails', async () => {
    const errorLog = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const req = { ...webhookRequest(), rawBody: Buffer.from('{"customer_email":"private@example.test"}') } as unknown as Request;
    constructWebhookEvent.mockRejectedValue(new Error('invalid signature'));
    try {
      await expect(provider.handleWebhook(req)).rejects.toThrow('invalid signature');
      expect(errorLog).not.toHaveBeenCalled();
      expect(billingService.handleCheckoutCompleted).not.toHaveBeenCalled();
    } finally {
      errorLog.mockRestore();
    }
  });
});
