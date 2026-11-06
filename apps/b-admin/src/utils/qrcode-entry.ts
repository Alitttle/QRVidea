export const QRCODE_ENTRY_QUERY = { entry: 'qrcode' } as const;

export function appendQrcodeEntryParam(url: string): string {
  if (!url) return url;
  try {
    const parsed = new URL(
      url,
      typeof window === 'undefined'
        ? 'http://localhost'
        : window.location.origin
    );
    parsed.searchParams.set('entry', QRCODE_ENTRY_QUERY.entry);
    if (/^https?:\/\//.test(url)) {
      return parsed.toString();
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    const [withoutHash, hash = ''] = url.split('#');
    const separator = withoutHash.includes('?') ? '&' : '?';
    return `${withoutHash}${separator}entry=qrcode${hash ? `#${hash}` : ''}`;
  }
}
