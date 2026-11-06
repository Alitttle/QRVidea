import { Injectable } from '@nestjs/common';
import { PaymentProvider } from './payment-provider.interface';
import { StripePaymentProvider } from './stripe/stripe-payment.provider';

@Injectable()
export class PaymentProviderFactory {
  constructor(private readonly stripeProvider: StripePaymentProvider) {}

  getProvider(providerId: string = 'stripe'): PaymentProvider {
    if (providerId === 'stripe') {
      return this.stripeProvider;
    }
    throw new Error(`Unsupported payment provider: ${providerId}`);
  }
}
