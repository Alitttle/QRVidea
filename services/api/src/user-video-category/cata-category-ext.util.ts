import { parseJson } from '../common/utils';

/** Polyv cata.ext 内酷播管理端分类扩展命名空间，避免与既有 ext 字段冲突 */
export const CUPLAYER_CATEGORY_EXT_KEY = 'cuplayerCategory' as const;

type CuplayerCategoryBox = {
  coverImageUrl?: string;
  description?: string;
};

function parseExtRoot(ext?: string | null): Record<string, unknown> {
  const raw = parseJson(ext);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  return { ...(raw as Record<string, unknown>) };
}

function getCuplayerBox(root: Record<string, unknown>): CuplayerCategoryBox {
  const b = root[CUPLAYER_CATEGORY_EXT_KEY];
  if (b && typeof b === 'object' && !Array.isArray(b)) {
    return { ...(b as CuplayerCategoryBox) };
  }
  return {};
}

/** 从 cata.ext 解析封面、说明（供 API 展示） */
export function extractCuplayerCategoryFromExt(ext?: string | null): {
  coverImageUrl: string | null;
  description: string | null;
} {
  const root = parseExtRoot(ext);
  const box = getCuplayerBox(root);
  return {
    coverImageUrl:
      typeof box.coverImageUrl === 'string' ? box.coverImageUrl : null,
    description: typeof box.description === 'string' ? box.description : null,
  };
}

/**
 * 合并写入 cuplayerCategory；保留 ext 内其它顶层键。
 * @returns 待写入的 JSON 字符串；若无任何顶层键则返回 null（清空 ext）
 */
export function mergeCuplayerCategoryExt(
  existingExt: string | null | undefined,
  patch: {
    coverImageUrl?: string | null;
    description?: string | null;
  },
): string | null {
  const root = parseExtRoot(existingExt);
  const box = getCuplayerBox(root);

  if ('coverImageUrl' in patch) {
    if (patch.coverImageUrl === null || patch.coverImageUrl === '') {
      delete box.coverImageUrl;
    } else if (patch.coverImageUrl !== undefined) {
      box.coverImageUrl = patch.coverImageUrl;
    }
  }
  if ('description' in patch) {
    if (patch.description === null || patch.description === '') {
      delete box.description;
    } else if (patch.description !== undefined) {
      box.description = patch.description;
    }
  }

  if (Object.keys(box).length === 0) {
    delete root[CUPLAYER_CATEGORY_EXT_KEY];
  } else {
    root[CUPLAYER_CATEGORY_EXT_KEY] = box;
  }

  if (Object.keys(root).length === 0) {
    return null;
  }
  return JSON.stringify(root);
}

/** 新建分类时：仅有封面或说明时生成 ext */
export function buildCuplayerCategoryExtForCreate(
  coverImageUrl?: string,
  description?: string,
): string | undefined {
  const patch: { coverImageUrl?: string; description?: string } = {};
  if (coverImageUrl != null && coverImageUrl !== '') {
    patch.coverImageUrl = coverImageUrl;
  }
  if (description != null && description !== '') {
    patch.description = description;
  }
  if (Object.keys(patch).length === 0) {
    return undefined;
  }
  return mergeCuplayerCategoryExt(undefined, patch) ?? undefined;
}
