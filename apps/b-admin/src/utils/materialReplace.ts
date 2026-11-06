/**
 * 素材替换的类型 / 扩展名校验（#23526 D3）。
 *
 * 前端先拦一遍，避免同类型同扩展名之外的请求白传一次；
 * 服务端 `POST /material/:id/replace-success` 会再校验一次（不信任客户端）。
 */

/** 可替换的素材类型：video 走安全视频已有「视频替换」，html 不是素材类型 */
export const MATERIAL_REPLACE_TYPES = ['pdf', 'audio', 'image'] as const;

export type MaterialReplaceType = (typeof MATERIAL_REPLACE_TYPES)[number];

export type MaterialReplaceValidationReason =
  | 'unsupported_type'
  | 'extension_mismatch';

export interface MaterialReplaceValidationInput {
  type: string;
  originalFilename: string;
  nextFilename: string;
}

export type MaterialReplaceValidationResult =
  | { ok: true }
  | { ok: false; reason: MaterialReplaceValidationReason };

/** 类型判定按服务端枚举小写，不做大小写宽松（类型是服务端枚举，不是用户输入） */
export function isMaterialReplaceSupportedType(
  type: unknown
): type is MaterialReplaceType {
  return (
    typeof type === 'string' &&
    (MATERIAL_REPLACE_TYPES as readonly string[]).includes(type)
  );
}

/** 取文件名最后一段扩展名，统一小写；无扩展名 / 以点结尾返回空串 */
export function getMaterialFileExtension(filename: string): string {
  const name = String(filename ?? '').trim();
  const base = name.slice(name.lastIndexOf('/') + 1);
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) {
    return '';
  }
  return base.slice(dot + 1).toLowerCase();
}

/** 只能替换同类型、同扩展名的文件 */
export function validateMaterialReplaceFile(
  input: MaterialReplaceValidationInput
): MaterialReplaceValidationResult {
  if (!isMaterialReplaceSupportedType(input.type)) {
    return { ok: false, reason: 'unsupported_type' };
  }

  const originalExtension = getMaterialFileExtension(input.originalFilename);
  const nextExtension = getMaterialFileExtension(input.nextFilename);
  if (
    !originalExtension ||
    !nextExtension ||
    originalExtension !== nextExtension
  ) {
    return { ok: false, reason: 'extension_mismatch' };
  }

  return { ok: true };
}
