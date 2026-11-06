/** 侧栏组件预设行（正文/标题/图片/导航等，由 `editor-presets` 聚合自 `content-presets.js`） */
export type ContentPresetRow = {
  id: string;
  previewText: string;
  html: string;
};

export type ContentPresetLlmCatalogItem = {
  id: string;
  previewText: string;
};

/**
 * Build `{ id, previewText }[]` for the chat API so the model can pick presets by id.
 */
export function buildContentPresetLlmCatalog(
  presets: ReadonlyArray<Pick<ContentPresetRow, 'id' | 'previewText'>>
): ContentPresetLlmCatalogItem[] {
  return presets.map((p) => ({ id: p.id, previewText: p.previewText }));
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Replace `<presetId></presetId>` (optional inner whitespace, case-insensitive on id)
 * with the preset's `html`. Unknown ids are left unchanged.
 */
export function expandContentPresetPlaceholders(
  html: string,
  presets: ReadonlyArray<Pick<ContentPresetRow, 'id' | 'html'>>
): string {
  let out = html;
  for (const p of presets) {
    if (!p.id || !p.html) continue;
    const id = escapeRegExp(p.id);
    const re = new RegExp(`<${id}>\\s*</${id}>`, 'gi');
    out = out.replace(re, p.html);
  }
  return out;
}
