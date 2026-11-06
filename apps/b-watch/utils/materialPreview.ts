/**
 * 非视频素材预览页状态。只服务 pdf / audio / image。
 * 优先级：error > loading > missing / unsupported / ready。
 */

export const MATERIAL_PREVIEW_TYPES = ["pdf", "audio", "image"] as const;

export type MaterialPreviewType = (typeof MATERIAL_PREVIEW_TYPES)[number];

export interface MaterialPreviewInfo {
  materialId: string;
  type: string;
  title: string;
  originalFilename: string;
  fileSize: number;
  mimeType?: string | null;
  fileUrl: string;
  userid: string;
}

export type MaterialPreviewViewState =
  | "loading"
  | "error"
  | "missing"
  | "unsupported"
  | "ready";

export function resolveMaterialPreviewType(
  type: unknown,
): MaterialPreviewType | null {
  if (typeof type !== "string") {
    return null;
  }
  return (MATERIAL_PREVIEW_TYPES as readonly string[]).includes(type)
    ? (type as MaterialPreviewType)
    : null;
}

export function resolveMaterialPreviewViewState(input: {
  loading?: boolean;
  error?: unknown;
  info?: MaterialPreviewInfo | null;
}): MaterialPreviewViewState {
  if (input.error) {
    return "error";
  }
  if (input.loading) {
    return "loading";
  }
  if (!input.info) {
    return "missing";
  }
  return resolveMaterialPreviewType(input.info.type) ? "ready" : "unsupported";
}

export function formatMaterialFileSize(bytes: number): string {
  const size = Number(bytes) || 0;
  if (!size) {
    return "-";
  }
  const units = ["B", "KB", "MB", "GB"];
  let value = size;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(2)} ${units[unitIndex]}`;
}
