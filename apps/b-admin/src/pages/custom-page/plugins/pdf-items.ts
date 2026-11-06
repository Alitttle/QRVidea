import type { MaterialItem } from '@/types/material';

/** 导出到 data-pdf-items 的单条结构（运行时脚本会读取） */
export interface PdfCardItem {
  url: string;
  title: string;
  size: string;
  /** 素材 id，便于后续扩展（如回显多选） */
  mid?: string;
}

export function formatPdfFileSize(bytes: number): string {
  if (bytes == null || bytes === 0) return '-';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  const decimals = unitIndex === 0 ? 0 : size < 10 && unitIndex > 0 ? 2 : 1;
  return `${size.toFixed(decimals)} ${units[unitIndex]}`;
}

export function materialItemsToPdfCardItems(
  materials: MaterialItem[]
): PdfCardItem[] {
  return materials
    .filter((m) => m.fileUrl)
    .map((m) => ({
      url: m.fileUrl,
      title: (m.title || m.originalFilename || 'PDF').trim() || 'PDF',
      size: formatPdfFileSize(m.fileSize),
      mid: m.materialId
    }));
}

export function stringifyPdfItems(items: PdfCardItem[]): string {
  return JSON.stringify(items);
}

/** 下载保存用的文件名（与 pdf.ts 内嵌脚本逻辑保持一致） */
export function sanitizePdfDownloadFilename(name: string): string {
  const base = (name || 'document').replace(/[/\\?*:|"<>\\s]+/g, '_');
  return /\.pdf$/i.test(base) ? base : `${base}.pdf`;
}
