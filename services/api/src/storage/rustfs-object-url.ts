/**
 * 解析 RustFS path-style 对象地址或 ossFilePath。
 * 例：http://127.0.0.1:30900/vod-upload/uploadvideo/x.mp4
 *     vod-upload/uploadvideo/x.mp4（未编码的原始对象 key）
 */
export function parseRustfsObjectRef(
  raw: string,
  buckets: { video: string; mp4: string; material: string },
): { bucket: 'video' | 'mp4' | 'material'; key: string } | null {
  if (!raw?.trim()) {
    return null;
  }
  let path = raw.trim();
  const isUrl = /^https?:\/\//i.test(path);
  try {
    if (isUrl) {
      const url = new URL(path);
      if (url.username || url.password) return null;
      // Read the original path: URL.pathname has already normalized dot segments.
      path = path.match(/^https?:\/\/[^/?#]+(\/[^?#]*)?/i)?.[1] || '';
    }
    const parts = path
      .replace(/^\/+/, '')
      .split('/')
      .map((part) => (isUrl ? decodeURIComponent(part) : part));
    if (
      parts.length < 2 ||
      parts.some(
        (part) =>
          !part || part === '.' || part === '..' || /[\\/\x00-\x1f]/.test(part),
      )
    )
      return null;
    const kind = (Object.keys(buckets) as Array<keyof typeof buckets>).find(
      (kind) => buckets[kind] === parts[0],
    );
    return kind ? { bucket: kind, key: parts.slice(1).join('/') } : null;
  } catch {
    return null;
  }
}
