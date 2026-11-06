import { getCuplayerGatewayOrigin } from '@/utils/cuplayer-gateway';

const PRODUCT_SERVICE_PATH = '/forward/resource-product-service';

interface CuplayerGatewayResponse<T> {
  code: number;
  data: T;
  msg?: string;
}

export interface CuplayerPackageListData {
  count?: number;
  results: Array<{
    id: number | string;
    name?: string;
    inner_package_id?: number | string;
    year_configs?: unknown[];
  }>;
}

export async function getCuplayerPackageListApi(
  options: {
    pageSize?: number;
  } = {}
): Promise<CuplayerPackageListData> {
  const base = getCuplayerGatewayOrigin().replace(/\/$/, '');
  const pageSize = options.pageSize ?? 10;
  const url = `${base}${PRODUCT_SERVICE_PATH}/v4/market/redirect/v1/cuplayerPackageList?page_size=${pageSize}`;

  const response = await fetch(url, {
    credentials: 'include'
  });

  if (!response.ok) {
    throw new Error(`cuplayerPackageList HTTP ${response.status}`);
  }

  const json =
    (await response.json()) as CuplayerGatewayResponse<CuplayerPackageListData>;
  if (json.code !== 0) {
    throw new Error(json.msg || 'cuplayerPackageList failed');
  }

  return json.data;
}
