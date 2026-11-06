/** 上传队列 extra.antiRecord：与 Java UploadQueueAntiRecordExt 白名单对齐 */

export const UPLOAD_QUEUE_EXTRA_MAX_LEN = 1024;

export const ANTI_RECORD_EXTRA_KEYS = [
  'marqueeEnabled',
  'marqueeType',
  'marquee',
  'marqueeFontSize',
  'marqueeFontColor',
  'marqueeOpacity',
  'marqueeShowMode',
  'marqueeSpeed',
  'marqueeDoubleEnabled',
  'watermarkEnabled',
  'watermarkType',
  'watermarkContent',
  'watermarkFontSize',
  'watermarkOpacity',
] as const;

export type AntiRecordExtraKey = (typeof ANTI_RECORD_EXTRA_KEYS)[number];

export function pickAntiRecordFields(
  ext?: Record<string, unknown> | null,
): Partial<Record<AntiRecordExtraKey, unknown>> {
  if (!ext) {
    return {};
  }
  const picked: Partial<Record<AntiRecordExtraKey, unknown>> = {};
  for (const key of ANTI_RECORD_EXTRA_KEYS) {
    if (ext[key] !== undefined && ext[key] !== null) {
      picked[key] = ext[key];
    }
  }
  return picked;
}

export function isAntiRecordEnabled(
  antiRecord: Partial<Record<AntiRecordExtraKey, unknown>>,
): boolean {
  return (
    antiRecord.marqueeEnabled === 'Y' || antiRecord.watermarkEnabled === 'Y'
  );
}

/**
 * 首次写入 video_pool 时，把队列 extra.antiRecord 白名单合并进 ext。
 * 开启跑马灯或水印时同时写 playauth=Y。extra 里的其他字段不进入 ext。
 */
export function mergeAntiRecordExtraIntoExt(
  ext: Record<string, unknown>,
  extra?: string | null,
): void {
  if (!extra) {
    return;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(extra);
  } catch {
    return;
  }
  if (!parsed || typeof parsed !== 'object') {
    return;
  }
  const antiRecord = pickAntiRecordFields(
    (parsed as { antiRecord?: Record<string, unknown> }).antiRecord,
  );
  Object.assign(ext, antiRecord);
  if (isAntiRecordEnabled(antiRecord)) {
    ext.playauth = 'Y';
  }
}

/**
 * 构建 upload_video_queue.extra。
 * 无防录屏字段时返回 `{}`；有则 `{ antiRecord: {...} }`。
 * 超过 1024 返回 null（调用方应拒绝入队）。
 */
export function buildUploadQueueExtra(
  ext?: Record<string, unknown> | null,
): string | null {
  const antiRecord = pickAntiRecordFields(ext);
  const extraObj = Object.keys(antiRecord).length === 0 ? {} : { antiRecord };
  const extra = JSON.stringify(extraObj);
  if (extra.length > UPLOAD_QUEUE_EXTRA_MAX_LEN) {
    return null;
  }
  return extra;
}
