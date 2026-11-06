import type Stripe from 'stripe';

/** Cuplayer admin `systemSetting.language` → Stripe Checkout `locale`. */
const APP_LOCALE_TO_STRIPE: Record<
  string,
  Stripe.Checkout.SessionCreateParams.Locale
> = {
  zh_CN: 'zh',
  zh_TW: 'zh-TW',
  en_US: 'en',
  es_ES: 'es',
  ko_KR: 'ko',
  ja_JP: 'ja',
};

export function resolveStripeCheckoutLocale(
  appLocale?: string,
): Stripe.Checkout.SessionCreateParams.Locale | undefined {
  if (!appLocale?.trim()) {
    return undefined;
  }
  const key = appLocale.trim().replace(/-/g, '_');
  return APP_LOCALE_TO_STRIPE[key];
}
