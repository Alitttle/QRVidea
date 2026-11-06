import type { AlbumVideoItem } from '../types/secure-video';

/** Source extensions that should not appear in column “add video” picker. */
const NON_VOD_SOURCE_EXTENSIONS = new Set([
  'pdf',
  'doc',
  'docx',
  'ppt',
  'pptx',
  'xls',
  'xlsx',
  'csv',
  'txt',
  'rtf',
  'odt',
  'ods',
  'odp',
  'epub',
  'pages',
  'numbers',
  'key'
]);

const NON_VOD_EXT_TYPE = new Set(['pdf', 'doc', 'document', 'ppt', 'audio']);

type PickerExt = {
  target_fileext?: string;
  type?: string;
  isAudio?: string;
};

/**
 * Column 添加视频：列表行仅保留可当作专栏视频使用的点播条目。
 * 依赖扩展字段（与素材/PDF 等非视频入库方式对齐）；未知 ext 不拦截。
 */
export function isAlbumItemSelectableForColumnVod(
  item: Pick<AlbumVideoItem, 'ext'>
): boolean {
  const ext = item.ext as PickerExt | null | undefined;
  if (!ext || typeof ext !== 'object') {
    return true;
  }
  if (ext.isAudio === '1' || ext.isAudio === 'Y') {
    return false;
  }
  const raw = (ext.target_fileext || '').trim();
  const extn = raw.replace(/^\./, '').toLowerCase();
  if (extn && NON_VOD_SOURCE_EXTENSIONS.has(extn)) {
    return false;
  }
  const t = String(ext.type || '')
    .trim()
    .toLowerCase();
  if (t && NON_VOD_EXT_TYPE.has(t)) {
    return false;
  }
  return true;
}
