/** Legacy admin upgrade productId -> cuplayerPackageList package name (Chinese). */
export const ACCOUNT_UPGRADE_LEGACY_PRODUCT_PACKAGE_NAMES: Record<
  number,
  string
> = {
  1: '专业版',
  2: '经典版',
  4: '卓越版',
  5: '企业版'
};

/** Cuplayer free tier package type id in vod user profile. */
export const CUPLAYER_FREE_PACKAGE_TYPE_ID = 49;

export type UpgradeCurrentPlanId = number | 'free';

export interface PackageTypeLike {
  id?: number | string | null;
  name?: string | null;
}

function normalizePackageTypeId(id?: number | string | null): number | null {
  if (id == null || id === '') {
    return null;
  }
  const normalized = Number(id);
  return Number.isFinite(normalized) ? normalized : null;
}

/**
 * Map main-info packageType to upgrade card id (free or legacy productId 1/2/4/5).
 */
export function resolveLegacyProductIdFromPackageType(
  packageType?: PackageTypeLike | null
): UpgradeCurrentPlanId | null {
  const packageTypeId = normalizePackageTypeId(packageType?.id);
  const name = String(packageType?.name || '');

  if (packageTypeId == null && !name) {
    return 'free';
  }

  if (packageTypeId === CUPLAYER_FREE_PACKAGE_TYPE_ID) {
    return 'free';
  }
  if (name.includes('免费')) {
    return 'free';
  }

  for (const [productId, planName] of Object.entries(
    ACCOUNT_UPGRADE_LEGACY_PRODUCT_PACKAGE_NAMES
  )) {
    if (name.includes(planName)) {
      return Number(productId);
    }
  }

  return null;
}

export interface CuplayerPackageListItem {
  id: number | string;
  name?: string;
  inner_package_id?: number | string;
  year_configs?: unknown[];
}

export function normalizeCuplayerPackageList(
  response: unknown
): CuplayerPackageListItem[] {
  if (Array.isArray(response)) {
    return response as CuplayerPackageListItem[];
  }
  const payload = response as {
    data?: { results?: CuplayerPackageListItem[] };
    results?: CuplayerPackageListItem[];
    contents?: CuplayerPackageListItem[];
  };
  if (Array.isArray(payload?.data?.results)) {
    return payload.data.results;
  }
  if (Array.isArray(payload?.results)) {
    return payload.results;
  }
  if (Array.isArray(payload?.contents)) {
    return payload.contents;
  }
  return [];
}

export function findPackageById(
  packages: CuplayerPackageListItem[],
  packageId: string | number
): CuplayerPackageListItem | undefined {
  const id = String(packageId);
  return packages.find((item) => String(item.id) === id);
}

/**
 * Map legacy admin productId (1/2/4/5) to cuplayerPackageList `id`.
 */
export function resolvePackageIdFromLegacyProductId(
  packages: CuplayerPackageListItem[],
  legacyProductId: number
): string | number | null {
  const expectedName =
    ACCOUNT_UPGRADE_LEGACY_PRODUCT_PACKAGE_NAMES[legacyProductId];
  if (!expectedName) {
    return null;
  }
  const match = packages.find((item) => item.name === expectedName);
  return match?.id ?? null;
}
