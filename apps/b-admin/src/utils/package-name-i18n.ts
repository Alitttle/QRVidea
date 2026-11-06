/** 将接口套餐名 / packagetypeId 归一到中文 canonical key，再走 i18n。 */

const PACKAGE_NAME_BY_ID: Record<number, string> = {
  8: '基础版',
  10: '个人版',
  49: '免费版',
  118: '豪华版',
  124: '标准版'
};

const PACKAGE_NAME_ALIASES: Record<string, string> = {
  个人版: '个人版',
  personal: '个人版',
  基础版: '基础版',
  basic: '基础版',
  básico: '基础版',
  basico: '基础版',
  免费版: '免费版',
  free: '免费版',
  gratis: '免费版',
  标准版: '标准版',
  standard: '标准版',
  estándar: '标准版',
  estandar: '标准版',
  豪华版: '豪华版',
  premium: '豪华版',
  'mexico-test': 'Mexico-Test',
  mexicotest: 'Mexico-Test'
};

function normalizePackageAlias(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '');
}

export function canonicalPackageName(
  raw?: string | null,
  id?: number | null
): string | null {
  if (id != null && PACKAGE_NAME_BY_ID[id]) {
    return PACKAGE_NAME_BY_ID[id];
  }
  if (!raw) return null;
  if (PACKAGE_NAME_ALIASES[raw]) return PACKAGE_NAME_ALIASES[raw];
  const normalized = normalizePackageAlias(raw);
  return PACKAGE_NAME_ALIASES[normalized] ?? null;
}

type TranslateFn = (key: string) => string;

export function translatePackageDisplayName(
  t: TranslateFn,
  raw?: string | null,
  id?: number | null
): string {
  const canonical = canonicalPackageName(raw, id);
  if (canonical) {
    const key = `page_overview.package_names.${canonical}`;
    const translated = t(key);
    if (translated !== key) return translated;
    return canonical;
  }
  if (!raw) return '';
  const key = `page_overview.package_names.${raw}`;
  const translated = t(key);
  return translated === key ? raw : translated;
}
