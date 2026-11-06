/**
 * 画布 body 通栏背景图 + 高斯模糊。
 *
 * 背景图写在 body 的 CSS 变量上，实际渲染由 `body::before` 伪元素完成
 * （`filter: blur` 无法只作用于 background-image，必须独立一层）。
 * 变量随 GrapesJS body 规则持久化，预览 / 发布 / 二次编辑均保留。
 */

/** body 上的背景图 URL（`url("...")` 或 `none`） */
export const CANVAS_BODY_BG_IMAGE_VAR = '--cp-body-bg-image';
/** body 上的模糊强度（无单位数字，单位 px 在样式里乘） */
export const CANVAS_BODY_BG_BLUR_VAR = '--cp-body-bg-blur';

/** 用户首次选图时的默认模糊（px） */
export const DEFAULT_CANVAS_BODY_BG_BLUR = 8;
export const MIN_CANVAS_BODY_BG_BLUR = 0;
export const MAX_CANVAS_BODY_BG_BLUR = 30;

/** 注入画布 iframe / 独立预览页的静态规则（读取 body 上的 CSS 变量） */
export const canvasBodyBackgroundLayerCss = `
body {
  position: relative;
}
body::before {
  content: '';
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background-image: var(${CANVAS_BODY_BG_IMAGE_VAR}, none);
  background-size: cover;
  background-position: center center;
  background-repeat: no-repeat;
  background-attachment: fixed;
  filter: blur(calc(var(${CANVAS_BODY_BG_BLUR_VAR}, 0) * 1px));
  transform: scale(1.08);
}
`;

export function formatCanvasBodyBgImageVar(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return 'none';
  const escaped = trimmed.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `url("${escaped}")`;
}

export function clampCanvasBodyBgBlur(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(
    MAX_CANVAS_BODY_BG_BLUR,
    Math.max(MIN_CANVAS_BODY_BG_BLUR, Math.round(value))
  );
}

export interface ParsedCanvasBodyBackground {
  imageUrl: string;
  blur: number;
}

/** 从 GrapesJS 导出的 css 文本解析 body 背景图与模糊值。 */
export function parseCanvasBodyBackgroundFromCss(
  css: string
): ParsedCanvasBodyBackground {
  const bodyMatch = css.match(/body\s*{([^}]*)}/i);
  if (!bodyMatch) {
    return { imageUrl: '', blur: 0 };
  }
  const block = bodyMatch[1];

  const varBgMatch = block.match(
    new RegExp(
      `${CANVAS_BODY_BG_IMAGE_VAR.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:\\s*url\\(\\s*["']?([^"')]+)["']?\\s*\\)`,
      'i'
    )
  );
  const legacyBgMatch = block.match(
    /background-image\s*:\s*url\(\s*["']?([^"')]+)["']?\s*\)/i
  );
  const imageUrl = (varBgMatch?.[1] || legacyBgMatch?.[1] || '').trim();

  const blurMatch = block.match(
    new RegExp(
      `${CANVAS_BODY_BG_BLUR_VAR.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:\\s*([\\d.]+)`,
      'i'
    )
  );
  const blur = blurMatch ? clampCanvasBodyBgBlur(parseFloat(blurMatch[1])) : 0;

  return { imageUrl, blur };
}

/** 侧边栏缩略图用的内联 filter 样式 */
export function canvasBodyBgPreviewFilterStyle(
  blur: number
): Record<string, string> {
  const px = clampCanvasBodyBgBlur(blur);
  if (px <= 0) return {};
  return { filter: `blur(${px}px)` };
}
