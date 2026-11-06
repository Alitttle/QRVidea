import { PaymentProviderFactory } from './payment-provider.factory';
import { StripePaymentProvider } from './stripe/stripe-payment.provider';

describe('PaymentProviderFactory', () => {
  const stripeProvider = {} as StripePaymentProvider;
  const factory = new PaymentProviderFactory(stripeProvider);

  it('returns stripe provider by default', () => {
    expect(factory.getProvider()).toBe(stripeProvider);
  });

  it('throws for unsupported provider', () => {
    expect(() => factory.getProvider('unknown')).toThrow(
      'Unsupported payment provider: unknown',
    );
  });
});
