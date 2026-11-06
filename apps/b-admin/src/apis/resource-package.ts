import { getCuplayerPaymentDocOrigin } from '@/utils/payment-doc-url.ts';

export interface ResourcePackageItem {
  id?: number | string;
  name?: string;
  description?: string;
  unitPrice?: number | string;
  billingUnit?: string;
  minPurchaseQty?: number;
  pricingTypeDisplay?: string;
  purchasable?: boolean | string;
  sortOrder?: number;
  tags?: Array<{ id?: number; name?: string; iconUrl?: string }>;
  [key: string]: unknown;
}

export interface ResourcePackageListResult {
  contents?: ResourcePackageItem[];
}

interface VodConsoleResponse<T> {
  code: number;
  data: T;
  msg?: string;
}

/** Logged-in resource package list (vod-console secure endpoint, cookie auth). */
export async function getResourcePackageListApi(
  params: {
    needPage?: boolean;
  } = {}
): Promise<ResourcePackageListResult> {
  const base = getCuplayerPaymentDocOrigin().replace(/\/$/, '');
  const needPage = params.needPage ?? false;
  const url = `${base}/secure/resource-package/cuplayer/list?needPage=${encodeURIComponent(String(needPage))}`;

  const response = await fetch(url, {
    credentials: 'include'
  });

  if (!response.ok) {
    throw new Error(`resource-package list HTTP ${response.status}`);
  }

  const json =
    (await response.json()) as VodConsoleResponse<ResourcePackageListResult>;
  if (json.code !== 0 && json.code !== 200) {
    throw new Error(json.msg || 'resource-package list failed');
  }

  return json.data;
}
