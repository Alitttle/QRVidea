import Stripe from 'stripe';
import config from '../../../config';
import { createLocalHttpsProxyAgent } from '../../../auth/google-oauth-proxy';
import { StripePayClient } from './stripe-pay.client';

jest.mock('../../../auth/google-oauth-proxy', () => ({
  createLocalHttpsProxyAgent: jest.fn(),
}));

jest.mock('stripe');

const MockedStripe = Stripe as jest.MockedClass<typeof Stripe>;
const mockCreateLocalHttpsProxyAgent =
  createLocalHttpsProxyAgent as jest.MockedFunction<
    typeof createLocalHttpsProxyAgent
  >;

describe('StripePayClient', () => {
  let sessionsCreate: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    config.payConfig.privateKey = 'sk_test_mock';
    mockCreateLocalHttpsProxyAgent.mockResolvedValue({
      proxy: true,
    } as never);
    sessionsCreate = jest
      .fn()
      .mockResolvedValue({ id: 'cs_test', url: 'https://checkout.stripe.test' });
    MockedStripe.mockImplementation(
      () =>
        ({
          customers: {
            list: jest.fn().mockResolvedValue({ data: [] }),
            create: jest.fn().mockResolvedValue({ id: 'cus_mock' }),
          },
          checkout: {
            sessions: { create: sessionsCreate, retrieve: jest.fn() },
          },
          webhooks: { constructEvent: jest.fn() },
        }) as unknown as Stripe,
    );
  });

  it('passes local HTTPS proxy agent to Stripe SDK', async () => {
    const client = new StripePayClient();
    await client.findOrCreateCustomer('a@b.com', 'user-1');

    expect(mockCreateLocalHttpsProxyAgent).toHaveBeenCalled();
    expect(MockedStripe).toHaveBeenCalledWith(
      'sk_test_mock',
      expect.objectContaining({
        httpAgent: { proxy: true },
      }),
    );
  });

  it('creates subscription checkout for annual recurring prices', async () => {
    const client = new StripePayClient();
    const metadata = {
      userId: 'user-1',
      productId: '1',
      packagetypeId: '124',
      orderId: '99',
      source: 'cuplayer-mexico-billing',
    };

    await client.createHostedCheckout({
      priceId: 'price_1TlgToJY5iuEHytJcZVaCkqD',
      customerId: 'cus_mock',
      successUrl: 'https://example.com/success',
      cancelUrl: 'https://example.com/cancel',
      metadata,
      locale: 'es',
    });

    expect(sessionsCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        customer: 'cus_mock',
        line_items: [{ price: 'price_1TlgToJY5iuEHytJcZVaCkqD', quantity: 1 }],
        mode: 'subscription',
        success_url: 'https://example.com/success',
        cancel_url: 'https://example.com/cancel',
        subscription_data: { metadata },
        metadata,
      }),
    );
    expect(sessionsCreate.mock.calls[0][0]).not.toHaveProperty(
      'payment_intent_data',
    );
  });
});
