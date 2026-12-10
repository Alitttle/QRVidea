const LEGACY_SHARE_ID = /^(?:v-[a-f0-9]{32}|sh[a-z0-9]{1,36})$/;

export function parseLegacyShareId(input: string, origin: string): string {
  const value = input.trim();
  if (LEGACY_SHARE_ID.test(value)) return value;
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin || url.username || url.password) return '';
    const id = /^#\/tools\/share\/([^/?]+)(?:\?.*)?$/.exec(url.hash)?.[1];
    return id && LEGACY_SHARE_ID.test(id) ? id : '';
  } catch {
    return '';
  }
}
