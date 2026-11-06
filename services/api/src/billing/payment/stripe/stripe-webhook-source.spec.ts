import { STRIPE_METADATA_SOURCE } from '../../types/billing.types';
import { isForeignStripeSource } from './stripe-webhook-source';

describe('isForeignStripeSource', () => {
  it('returns true for a different source', () => {
    expect(isForeignStripeSource({ source: 'other-app' })).toBe(true);
  });

  it('returns false for this billing source', () => {
    expect(isForeignStripeSource({ source: STRIPE_METADATA_SOURCE })).toBe(
      false,
    );
  });

  it('returns false when source is missing so historic sessions can still fulfill', () => {
    expect(isForeignStripeSource({})).toBe(false);
    expect(isForeignStripeSource(undefined)).toBe(false);
    expect(isForeignStripeSource(null)).toBe(false);
  });
});
