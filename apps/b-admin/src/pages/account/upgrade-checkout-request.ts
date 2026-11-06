export function buildCheckoutRequest(
  productId: number,
  locale: string | undefined,
  origin: string
) {
  return {
    productId,
    locale,
    returnOrigin: origin.replace(/\/$/, '')
  };
}
