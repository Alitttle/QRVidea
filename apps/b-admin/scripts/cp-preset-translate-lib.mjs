/**
 * Shared helpers for custom page preset pack translation:
 * - Walk zh_CN HTML/plain fields and collect unique Simplified Chinese segments.
 */
import fs from 'fs';

export const VISIBLE_ATTRS = new Set([
  'alt',
  'title',
  'placeholder',
  'aria-label',
  'data-name',
  'data-category-name'
]);

function pushCjk(acc, s) {
  if (typeof s === 'string' && s && /[\u4e00-\u9fff]/.test(s)) acc.add(s);
}

function collectFromHtml(html, acc) {
  html.replace(/<!--([\s\S]*?)-->/g, (_full, body) => {
    if (!/[\u4e00-\u9fff]/.test(body)) return '';
    const leading = body.match(/^\s*/)[0];
    const trailing = body.match(/\s*$/)[0];
    const core = body.slice(leading.length, body.length - trailing.length);
    if (core) pushCjk(acc, core);
    return '';
  });
  html.replace(/>([^<]+)</g, (_full, body) => {
    if (!/[\u4e00-\u9fff]/.test(body)) return '';
    const leading = body.match(/^\s*/)[0];
    const trailing = body.match(/\s*$/)[0];
    const core = body.slice(leading.length, body.length - trailing.length);
    if (core) pushCjk(acc, core);
    return '';
  });
  html.replace(/\s([a-zA-Z][\w-]*)="([^"]*)"/g, (_full, attr, value) => {
    if (!VISIBLE_ATTRS.has(attr)) return '';
    if (!/[\u4e00-\u9fff]/.test(value)) return '';
    pushCjk(acc, value);
    return '';
  });
}

/**
 * @param {object} srcPack Parsed zh_CN.json root
 * @returns {Set<string>}
 */
export function collectTranslatableZhStrings(srcPack) {
  const acc = new Set();
  const items = srcPack?.custom_page_presets?.items;
  if (!items) return acc;
  for (const id of Object.keys(items)) {
    const it = items[id];
    pushCjk(acc, it.name);
    pushCjk(acc, it.previewTitle);
    pushCjk(acc, it.previewText);
    if (typeof it.html === 'string') collectFromHtml(it.html, acc);
  }
  return acc;
}

/**
 * @param {string} packPath Absolute path to zh_CN.json
 * @param {string} [itemPrefix] When set (e.g. "title_"), only include preset ids that start with this prefix.
 * @returns {Set<string>}
 */
export function collectTranslatableZhStringsFromFile(packPath, itemPrefix) {
  const src = JSON.parse(fs.readFileSync(packPath, 'utf8'));
  if (itemPrefix && src?.custom_page_presets?.items) {
    const items = src.custom_page_presets.items;
    const filtered = {};
    for (const id of Object.keys(items)) {
      if (id.startsWith(itemPrefix)) filtered[id] = items[id];
    }
    src.custom_page_presets = { ...src.custom_page_presets, items: filtered };
  }
  return collectTranslatableZhStrings(src);
}
