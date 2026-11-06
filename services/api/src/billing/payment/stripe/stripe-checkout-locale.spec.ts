import { resolveStripeCheckoutLocale } from './stripe-checkout-locale';

describe('resolveStripeCheckoutLocale', () => {
  it('maps cuplayer admin locales to Stripe Checkout locales', () => {
    expect(resolveStripeCheckoutLocale('zh_CN')).toBe('zh');
    expect(resolveStripeCheckoutLocale('zh_TW')).toBe('zh-TW');
    expect(resolveStripeCheckoutLocale('en_US')).toBe('en');
    expect(resolveStripeCheckoutLocale('ko_KR')).toBe('ko');
    expect(resolveStripeCheckoutLocale('ja_JP')).toBe('ja');
  });

  it('accepts hyphenated input', () => {
    expect(resolveStripeCheckoutLocale('zh-CN')).toBe('zh');
    expect(resolveStripeCheckoutLocale('zh-TW')).toBe('zh-TW');
  });

  it('returns undefined for unknown locales so Stripe uses default', () => {
    expect(resolveStripeCheckoutLocale('fr_FR')).toBeUndefined();
    expect(resolveStripeCheckoutLocale('')).toBeUndefined();
  });
});
