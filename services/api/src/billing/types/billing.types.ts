export type PaymentProviderId = 'stripe';

export type PaymentOrderStatus =
  | 'pending'
  | 'paid'
  | 'failed'
  | 'cancelled'
  | 'refunded';

/** Stripe metadata 值：QRVeo Mexico 计费归属。与 Product metadata.source 一致。 */
export const STRIPE_METADATA_SOURCE = 'cuplayer-mexico-billing';

export type CheckoutMetadata = {
  userId: string;
  productId: string;
  packagetypeId: string;
  orderId: string;
  source: string;
};

export type CreateCheckoutParams = {
  productId: number;
  userId: string;
  email: string;
  successUrl: string;
  cancelUrl: string;
  locale?: string;
};

export type CreateCheckoutResult = {
  sessionId: string;
  checkoutUrl: string;
};

export type CheckoutSessionStatus = {
  status: 'open' | 'complete' | 'expired' | 'unknown';
  paymentStatus?: string;
};
