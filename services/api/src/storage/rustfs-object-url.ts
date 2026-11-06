/**
 * 解析 RustFS path-style 对象地址或 ossFilePath。
 * 例：http://127.0.0.1:30900/vod-upload/uploadvideo/x.mp4
 *     vod-upload/uploadvideo/x.mp4
 */
export function parseRustfsObjectRef(
  raw: string,
  buckets: { video: string; mp4: string; material: string },
): { bucket: 'video' | 'mp4' | 'material'; key: string } | null {
  if (!raw?.trim()) {
    return null;
  }
  let path = raw.trim();
  try {
    if (/^https?:\/\//i.test(path)) {
      path = new URL(path).pathname;
    }
  } catch {
    return null;
  }
  path = path.replace(/^\/+/, '');
  const bucketNames: Array<{
    kind: 'video' | 'mp4' | 'material';
    name: string;
  }> = [
    { kind: 'video', name: buckets.video },
    { kind: 'mp4', name: buckets.mp4 },
    { kind: 'material', name: buckets.material },
  ];
  for (const { kind, name } of bucketNames) {
    if (path === name) {
      return null;
    }
    if (path.startsWith(`${name}/`)) {
      const key = path.slice(name.length + 1);
      return key ? { bucket: kind, key } : null;
    }
  }
  return null;
}
