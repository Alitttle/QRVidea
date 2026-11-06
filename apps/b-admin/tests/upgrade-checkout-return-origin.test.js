import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildCheckoutRequest } from '../src/pages/account/upgrade-checkout-request.ts';

describe('checkout return origin', () => {
  it('sends the current admin origin so Stripe can redirect back', () => {
    assert.deepEqual(
      buildCheckoutRequest(1, 'es_MX', 'http://localhost:8080/'),
      {
        productId: 1,
        locale: 'es_MX',
        returnOrigin: 'http://localhost:8080'
      }
    );
  });
});
