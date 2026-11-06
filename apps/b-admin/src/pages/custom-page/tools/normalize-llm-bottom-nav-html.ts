import { BOTTOM_NAV_TAB_ICONS } from './bottom-nav-default-tab-icons';

const EMPTY_PAGE_INNER = '<div data-gjs-type="text"></div>';

const NAV_ITEM_STYLE_ACTIVE = `flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;color:var(--cp-theme-primary, #3f76fc);padding:8px 0 28px 0;`;
const NAV_ITEM_STYLE_INACTIVE = `flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;color:#999;padding:8px 0 28px 0;`;

function escapeAttr(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function collectTabMetaFromNav(nav: Element): Array<{
  target: string;
  label: string;
  iconSrc: string;
}> {
  const items = [...nav.querySelectorAll('.cp-nav-item[data-target-page]')];
  return items.map((el) => {
    const target = el.getAttribute('data-target-page')?.trim() || '';
    const span = el.querySelector('span');
    const label = span?.textContent?.trim() || target || 'Tab';
    const img = el.querySelector('img');
    const iconSrc = img?.getAttribute('src') || '';
    return { target, label, iconSrc };
  });
}

function resolvePageIds(nav: Element, root: HTMLElement): string[] {
  const fromAttr = nav
    .getAttribute('data-pages')
    ?.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  let ids = fromAttr?.length ? fromAttr : [];

  if (ids.length === 0) {
    ids = collectTabMetaFromNav(nav)
      .map((m) => m.target)
      .filter(Boolean);
  }

  const seen = new Set(ids);
  for (const el of root.querySelectorAll('section[data-page-id]')) {
    if (nav.contains(el)) continue;
    const pid = el.getAttribute('data-page-id')?.trim();
    if (pid && !seen.has(pid)) {
      ids.push(pid);
      seen.add(pid);
    }
  }

  if (ids.length === 0) {
    ids = ['page-home'];
  }
  return ids;
}

function rebuildNavItems(
  nav: HTMLElement,
  pageIds: string[],
  prevMeta: Array<{ target: string; label: string; iconSrc: string }>
): void {
  const metaByTarget = new Map(
    prevMeta.filter((m) => m.target).map((m) => [m.target, m])
  );

  nav.setAttribute('data-pages', pageIds.join(','));
  nav.innerHTML = '';

  for (let i = 0; i < pageIds.length; i++) {
    const pid = pageIds[i];
    const meta = metaByTarget.get(pid);
    const label =
      meta?.label || prevMeta[i]?.label || (i === 0 ? '首页' : `页面${i + 1}`);
    const iconSrc =
      meta?.iconSrc ||
      prevMeta[i]?.iconSrc ||
      BOTTOM_NAV_TAB_ICONS[i % BOTTOM_NAV_TAB_ICONS.length];
    const active = i === 0;
    const item = document.createElement('div');
    item.setAttribute(
      'class',
      active
        ? 'cp-nav-item active nav-list not-link'
        : 'cp-nav-item nav-list not-link'
    );
    item.setAttribute('data-target-page', pid);
    item.setAttribute(
      'style',
      active ? NAV_ITEM_STYLE_ACTIVE : NAV_ITEM_STYLE_INACTIVE
    );

    const img = document.createElement('img');
    img.setAttribute('src', iconSrc);
    img.setAttribute('width', '22');
    img.setAttribute('height', '22');
    img.setAttribute('alt', label);

    const span = document.createElement('span');
    span.setAttribute('style', 'font-size: 11px; margin-top: 2px;');
    span.textContent = label;

    item.appendChild(img);
    item.appendChild(span);
    nav.appendChild(item);
  }
}

/**
 * 若片段中存在底部导航，则整理为与手动添加一致的结构：
 * 若干 page-container（顺序与 data-pages 一致）+ 同步后的 nav。
 */
export function normalizeLlmBottomNavHtml(html: string): string {
  if (typeof DOMParser === 'undefined') return html;

  const wrapId = '__cp_llm_frag__';
  const wrapped = `<div id="${wrapId}">${html}</div>`;
  const doc = new DOMParser().parseFromString(wrapped, 'text/html');
  const root = doc.getElementById(wrapId);
  if (!root) return html;

  const nav = root.querySelector(
    '[data-gjs-type="bottom-nav"]'
  ) as HTMLElement | null;
  if (!nav) return html;

  const prevMeta = collectTabMetaFromNav(nav);
  const pageIds = resolvePageIds(nav, root);

  const innerByPageId = new Map<string, string>();
  const pageEls = [...root.querySelectorAll('section[data-page-id]')].filter(
    (el) => !nav.contains(el)
  ) as HTMLElement[];

  for (const el of pageEls) {
    const pid = el.getAttribute('data-page-id')?.trim();
    if (!pid) continue;
    innerByPageId.set(pid, el.innerHTML.trim());
  }
  for (const el of pageEls) {
    el.remove();
  }

  const orphanParts: string[] = [];
  for (const child of [...root.children]) {
    if (child === nav) continue;
    if (child.nodeType === 1) {
      orphanParts.push((child as HTMLElement).outerHTML);
    }
  }
  const orphanHtml = orphanParts.join('');

  const sectionsHtml: string[] = [];
  for (let i = 0; i < pageIds.length; i++) {
    const pid = pageIds[i];
    let inner = innerByPageId.get(pid) || '';
    if (!inner && i === 0 && orphanHtml) {
      inner = orphanHtml;
    }
    if (!inner) inner = EMPTY_PAGE_INNER;
    const display = i === 0 ? 'block' : 'none';
    sectionsHtml.push(
      `<section data-gjs-type="page-container" data-page-id="${escapeAttr(pid)}" style="display: ${display};">${inner}</section>`
    );
  }

  const navClone = nav.cloneNode(true) as HTMLElement;
  nav.remove();
  rebuildNavItems(navClone, pageIds, prevMeta);

  root.innerHTML = sectionsHtml.join('') + navClone.outerHTML;
  return root.innerHTML;
}
