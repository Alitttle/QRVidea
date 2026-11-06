import { getCuplayerPaymentDocOrigin } from '../utils/payment-doc-url.ts';

/** Must match product-payment `PAYMENT_SET_LOCALE_MESSAGE_TYPE`. */
export const CUPLAYER_PAYMENT_SET_LOCALE_MESSAGE_TYPE =
  'cuplayer-payment-set-locale' as const;

/**
 * 是否展示支付 iframe / 升级相关嵌入。
 * 私有化 billingEnabled=false 时返回 false；未传时默认 true（云端行为）。
 * 调用方应从 useDeployInfoStore().billingEnabled 传入。
 */
export function shouldShowPaymentEmbed(
  billingEnabled: boolean | undefined = undefined
): boolean {
  if (typeof billingEnabled === 'boolean') {
    return billingEnabled;
  }
  return true;
}

export function postPaymentIframeSetLocale(
  iframe: HTMLIFrameElement | null | undefined,
  locale: string,
  targetOrigin?: string,
  billingEnabled?: boolean
): void {
  if (!shouldShowPaymentEmbed(billingEnabled)) {
    return;
  }
  iframe?.contentWindow?.postMessage(
    { type: CUPLAYER_PAYMENT_SET_LOCALE_MESSAGE_TYPE, locale },
    targetOrigin ?? getCuplayerPaymentDocOrigin()
  );
}
