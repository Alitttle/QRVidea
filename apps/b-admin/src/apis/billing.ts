import { request } from '@/request';

export type BillingPackage = {
  productId: number;
  packagetypeId: number;
  priceMxn: number;
  originalPriceMxn: number;
  nameKey: string;
  purchasable: boolean;
};

export type CreateCheckoutResult = {
  checkoutUrl: string;
  sessionId: string;
};

export const listBillingPackagesApi = async () => {
  return await request.get<BillingPackage[], undefined>(
    '/billing/packages',
    undefined
  );
};

export const createBillingCheckoutApi = async (data: {
  productId: number;
  locale?: string;
  returnOrigin?: string;
}) => {
  return await request.post<CreateCheckoutResult, typeof data>(
    '/billing/checkout',
    data
  );
};

export const reconcileBillingPaymentsApi = async () => {
  return await request.post<{ reconciled: boolean }, undefined>(
    '/billing/payments/reconcile',
    undefined
  );
};

export type UserPackageSummary = {
  packagetypeId: number;
  packagetypeName: string | null;
  serviceExpiration: string | null;
};

export const getBillingMyPackageApi = async () => {
  return await request.get<UserPackageSummary, undefined>(
    '/billing/my-package',
    undefined
  );
};

export const getBillingCheckoutStatusApi = async (sessionId: string) => {
  return await request.get<
    { status: string; paymentStatus?: string },
    undefined
  >(`/billing/checkout/${encodeURIComponent(sessionId)}/status`, undefined);
};
