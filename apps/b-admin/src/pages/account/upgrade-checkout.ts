import { createBillingCheckoutApi } from '@/apis/billing';
import { useSystemSettingStore } from '@/store/system-setting';
import { buildCheckoutRequest } from '@/pages/account/upgrade-checkout-request';

/** 跳转 Stripe Checkout（托管页），替代 v.cuplayer.com 支付 iframe */
export async function startStripePackageCheckout(
  productId: number
): Promise<void> {
  const systemSetting = useSystemSettingStore();
  const result = await createBillingCheckoutApi(
    buildCheckoutRequest(
      productId,
      systemSetting.language,
      window.location.origin
    )
  );
  if (!result?.checkoutUrl) {
    throw new Error('Checkout URL missing');
  }
  window.location.href = result.checkoutUrl;
}
