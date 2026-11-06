import { Toast } from '@polyv/polyv-ui/lib-admin';
import {
  getUserVideoCategoryTreeApi,
  getUserCategoryItemsDetailedApi,
  type UserVideoCategoryTreeItem,
  type UserCategoryItemWithDetail,
  type VideoDetail,
  type ColumnDetail
} from '@/apis/user-video-category';

import { buildAllPresetArrays } from '../content-presets';
import { i18n } from '@/intl/i18n';

import { applyColumnSelectionToPolyvColumn } from './column-preset-apply';
import {
  renderCategoryGridWithDetail,
  renderCategoryListWithDetail
} from './category-grid-detail';
import { applyPresetLockAfterInsert } from './preset-section-interaction';

/**
 * 多 Tab 面板显隐：须同时改 DOM 与 Grapes 组件 style，否则模型里残留的 display:none
 * 会在子组件更新后回写，导致「DOM 有列表但画布上高度为 0、看起来像空白」。
 */
export function syncCpVideoListTabsPanelDisplay(
  rootEl: HTMLElement,
  activeTabIndex: string,
  grapesEditor?: any
): void {
  rootEl.querySelectorAll('.cp-content-panel').forEach((p) => {
    const el = p as HTMLElement;
    const on = el.getAttribute('data-tab-index') === activeTabIndex;
    el.classList.toggle('active', on);
    const vis = on ? 'block' : 'none';
    el.style.display = vis;
    if (!grapesEditor?.Utils?.getComponentModel) return;
    try {
      const m = grapesEditor.Utils.getComponentModel(el);
      if (m?.addStyle) {
        m.addStyle({ display: vis });
      }
    } catch {
      /* 忽略模型同步失败，至少保留 DOM 显隐 */
    }
  });
}

/** GrapesJS 组件 DOM（view 未挂载时用 getEl） */
function getGrapesComponentRootEl(target: any): HTMLElement | undefined {
  if (!target) return undefined;
  const fromView = target.view?.el;
  if (fromView instanceof HTMLElement) return fromView;
  const fromGetEl =
    typeof target.getEl === 'function' ? target.getEl() : undefined;
  return fromGetEl instanceof HTMLElement ? fromGetEl : undefined;
}

/**
 * 多 Tab 视频列表：把行 HTML 写入 Grapes 组件树，避免仅改 innerHTML 后被画布同步覆盖。
 *
 * 注意：GrapesJS 的 component.find 对带 [data-*] 的选择器在深层节点上经常匹配不到，
 * 会导致第 2、3 个 Tab 面板更新失败；因此先用视图 DOM 定位 .cp-video-list，再解析到组件模型。
 */
function panelMatchesTabIndex(panel: any, tabKey: string): boolean {
  const el = typeof panel?.getEl === 'function' ? panel.getEl() : null;
  if (el?.getAttribute?.('data-tab-index') === tabKey) return true;
  const attrs = panel?.getAttributes?.() || {};
  return String(attrs['data-tab-index'] ?? '') === tabKey;
}

/**
 * @param grapesEditor 显式传入 Grapes Editor（推荐）。仅依赖 section.em.getEditor 在部分时机/版本下可能拿不到实例。
 */
function setGrapesVideoListPanelRows(
  section: any,
  tabIndex: number,
  rowsHtml: string,
  grapesEditor?: any
): boolean {
  try {
    if (!section) return false;
    const tabKey = String(tabIndex);
    const gjsEditor =
      grapesEditor ||
      (typeof section.em?.getEditor === 'function'
        ? section.em.getEditor()
        : null);
    const rootEl = getGrapesComponentRootEl(section);

    let listComp: any = null;

    if (rootEl && typeof rootEl.querySelector === 'function') {
      const listHost = rootEl.querySelector(
        `.cp-content-panel[data-tab-index="${tabKey}"] .cp-video-list`
      ) as HTMLElement | null;
      if (listHost && gjsEditor?.Utils?.getComponentModel) {
        listComp = gjsEditor.Utils.getComponentModel(listHost);
      }
    }

    // 兜底：find('.cp-content-panel') + DOM 或组件模型上的 data-tab-index（DOM 可能被 GJS 同步掉属性）
    if (!listComp?.components && typeof section.find === 'function') {
      const panels = section.find('.cp-content-panel');
      for (let i = 0; i < (panels?.length || 0); i++) {
        const p = panels[i];
        if (!panelMatchesTabIndex(p, tabKey)) continue;
        const lists =
          typeof p.find === 'function' ? p.find('.cp-video-list') : [];
        const c = lists?.[0];
        if (c?.components) {
          listComp = c;
          break;
        }
      }
    }

    const inner = listComp?.components?.();
    if (!inner || typeof inner.add !== 'function') return false;
    if (typeof inner.reset === 'function') {
      inner.reset();
    }
    inner.add(rowsHtml);
    return true;
  } catch {
    return false;
  }
}

/** 分类视频列表（多 Tab / 单列表）每页条数，与接口分页一致 */
export const CP_VIDEO_LIST_PAGE_SIZE = 10;
// 减去的高度值
const CP_VIDEO_LIST_PAGE_SIZE_HEIGHT_OFFSET = 200;

/** 多 Tab 列表区域：限制高度、内部滚动（运行时与编辑器预设共用 class） */
export const VIDEO_LIST_PANELS_SCROLL_STYLE = `max-height: calc(100vh - ${CP_VIDEO_LIST_PAGE_SIZE_HEIGHT_OFFSET}px); overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch;`;

/**
 * 向指定 Tab 的列表追加行（不分页重置），用于编辑器内无限滚动加载更多。
 */
function appendGrapesVideoListPanelRows(
  section: any,
  tabIndex: number,
  rowsHtml: string,
  grapesEditor?: any
): boolean {
  try {
    if (!section || !rowsHtml) return false;
    const tabKey = String(tabIndex);
    const gjsEditor =
      grapesEditor ||
      (typeof section.em?.getEditor === 'function'
        ? section.em.getEditor()
        : null);
    const rootEl = getGrapesComponentRootEl(section);

    let listComp: any = null;

    if (rootEl && typeof rootEl.querySelector === 'function') {
      const listHost = rootEl.querySelector(
        `.cp-content-panel[data-tab-index="${tabKey}"] .cp-video-list`
      ) as HTMLElement | null;
      if (listHost && gjsEditor?.Utils?.getComponentModel) {
        listComp = gjsEditor.Utils.getComponentModel(listHost);
      }
    }

    if (!listComp?.components && typeof section.find === 'function') {
      const panels = section.find('.cp-content-panel');
      for (let i = 0; i < (panels?.length || 0); i++) {
        const p = panels[i];
        if (!panelMatchesTabIndex(p, tabKey)) continue;
        const lists =
          typeof p.find === 'function' ? p.find('.cp-video-list') : [];
        const c = lists?.[0];
        if (c?.components) {
          listComp = c;
          break;
        }
      }
    }

    const inner = listComp?.components?.();
    if (!inner || typeof inner.add !== 'function') return false;
    inner.add(rowsHtml);
    return true;
  } catch {
    return false;
  }
}

function cpVideoListHasMorePages(
  loadedPage: number,
  pageSize: number,
  total: number,
  lastBatchLen: number
): boolean {
  if (total > 0) {
    return loadedPage * pageSize < total;
  }
  return lastBatchLen >= pageSize;
}

function applyCpVideoListPanelsScrollStyle(
  rootEl: HTMLElement | undefined
): void {
  if (!rootEl || typeof rootEl.querySelector !== 'function') return;
  const panels = rootEl.querySelector(
    '.cp-content-panels'
  ) as HTMLElement | null;
  if (!panels) return;
  if (!panels.style.maxHeight) {
    panels.style.maxHeight = `calc(100vh - ${CP_VIDEO_LIST_PAGE_SIZE_HEIGHT_OFFSET}px)`;
  }
  if (!panels.style.overflowY) {
    panels.style.overflowY = 'auto';
  }
  if (!panels.style.overflowX) {
    panels.style.overflowX = 'hidden';
  }
}

/**
 * 编辑器画布：在 .cp-content-panels 上监听滚动，接近底部时请求下一页并追加到当前 Tab 列表。
 * 可重复调用，仅在同一 panels 上绑定一次。
 */
export function setupCpVideoListTabsInfiniteScrollInEditor(
  section: any,
  grapesEditor?: any
): void {
  const rootEl = getGrapesComponentRootEl(section);
  if (!rootEl) return;
  applyCpVideoListPanelsScrollStyle(rootEl);
  const panels = rootEl.querySelector(
    '.cp-content-panels'
  ) as HTMLElement | null;
  if (!panels) return;
  const mark = panels as HTMLElement & { _cpEditorVlistScroll?: boolean };
  if (mark._cpEditorVlistScroll) return;
  mark._cpEditorVlistScroll = true;

  const NEAR_BOTTOM_PX = 80;
  const throttleMs = 200;
  let lastScroll = 0;
  let ticking = false;

  panels.addEventListener('scroll', () => {
    const now = Date.now();
    if (now - lastScroll < throttleMs) return;
    lastScroll = now;
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const activePanel = rootEl.querySelector(
        '.cp-content-panel.active'
      ) as HTMLElement | null;
      if (!activePanel || !panels.contains(activePanel)) return;
      const listEl = activePanel.querySelector(
        '.cp-video-list'
      ) as HTMLElement | null;
      if (!listEl) return;
      const { scrollTop, scrollHeight, clientHeight } = panels;
      if (scrollTop + clientHeight < scrollHeight - NEAR_BOTTOM_PX) return;
      if (listEl.dataset.cpLoading === '1') return;
      const cid = listEl.dataset.cpCategoryId;
      if (!cid) return;
      const loadedPage = parseInt(listEl.dataset.cpLoadedPage || '1', 10);
      const total = parseInt(listEl.dataset.cpTotal || '0', 10);
      const lastLen = parseInt(listEl.dataset.cpLastBatchLen || '0', 10);
      if (
        !cpVideoListHasMorePages(
          loadedPage,
          CP_VIDEO_LIST_PAGE_SIZE,
          total,
          lastLen
        )
      ) {
        return;
      }

      listEl.dataset.cpLoading = '1';
      const nextPage = loadedPage + 1;
      void getUserCategoryItemsDetailedApi(parseInt(cid, 10), {
        page: nextPage,
        pageSize: CP_VIDEO_LIST_PAGE_SIZE
      })
        .then((res) => {
          const batch = res.list || [];
          const rows = buildCategoryVideoListRowsHtml(batch);
          if (rows) {
            const tabIndex = parseInt(
              activePanel.getAttribute('data-tab-index') || '0',
              10
            );
            appendGrapesVideoListPanelRows(
              section,
              Number.isNaN(tabIndex) ? 0 : tabIndex,
              rows,
              grapesEditor
            );
          }
          listEl.dataset.cpLoadedPage = String(nextPage);
          if (res.total != null) {
            listEl.dataset.cpTotal = String(res.total);
          }
          listEl.dataset.cpLastBatchLen = String(batch.length);
        })
        .catch(() => {
          /* 静默失败，避免打断编辑 */
        })
        .finally(() => {
          listEl.dataset.cpLoading = '0';
        });
    });
  });
}

function syncCpVideoListPaginationDataset(
  listHost: HTMLElement,
  categoryId: number,
  page: number,
  total: number,
  lastBatchLen: number
): void {
  listHost.dataset.cpCategoryId = String(categoryId);
  listHost.dataset.cpLoadedPage = String(page);
  listHost.dataset.cpTotal = String(total);
  listHost.dataset.cpLastBatchLen = String(lastBatchLen);
  listHost.dataset.cpLoading = '0';
}

/**
 * 分类卡片降级模板 - 在预设不可用时使用
 * 该文件同时被 editor.vue 和 category.ts 使用
 */

/**
 * 生成渐变色
 */
export function getGradient(index: number): string {
  const gradients = [
    'linear-gradient(135deg, #5B6EF5, #8B5CF6)',
    'linear-gradient(135deg, #EC4899, #F472B6)',
    'linear-gradient(135deg, #0EA5E9, #38BDF8)',
    'linear-gradient(135deg, #F97316, #FB923C)',
    'linear-gradient(135deg, #1DD1A1, #76E8C6)',
    'linear-gradient(135deg, #FF6B6B, #FF9E9E)'
  ];
  return gradients[index % gradients.length];
}

/**
 * 格式化时长
 */
export function formatDuration(seconds: number): string {
  if (!seconds || isNaN(seconds)) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
}

/**
 * 视频卡片降级方案 HTML
 */
export function buildVideoCardFallbackHTML(
  videoPoolId: string,
  title: string,
  coverImage: string,
  duration: string,
  viewCount: number,
  likeCount: number,
  createdAt: string,
  idx: number
): string {
  const gradient = getGradient(idx);

  return (
    '<div class="cp-video-card" data-video-id="' +
    videoPoolId +
    '" style="padding: 18px; border-radius: 18px; background: linear-gradient(135deg, color-mix(in srgb, var(--cp-theme-primary) 1%, white), var(--cp-theme-surface)); box-shadow: 0 16px 36px rgba(15, 23, 42, 0.08); margin-bottom: 16px; cursor: pointer; transition: transform 0.2s;" onmouseover="this.style.transform=&#39;translateY(-4px)&#39;" onmouseout="this.style.transform=&#39;translateY(0)&#39;">' +
    '<section style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px;">' +
    '<section style="font-size: 16px; font-weight: 700; color: var(--cp-theme-text-strong); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1;">' +
    title +
    '</section>' +
    '<section style="font-size: 12px; color: var(--cp-theme-primary); margin-left: 10px;">' +
    (duration || '视频') +
    '</section>' +
    '</section>' +
    '<div style="position: relative; width: 100%; border-radius: 14px; overflow: hidden;">' +
    '<div style="position: relative; width: 100%; padding-top: 56.25%; background: ' +
    (coverImage ? 'url(' + coverImage + ') center/cover' : gradient) +
    ';">' +
    '<div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 40px;">▶</div>' +
    '</div>' +
    '</div>' +
    '<section style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 14px;">' +
    '<section style="padding: 10px; border-radius: 12px; background: var(--cp-theme-primary-soft); text-align: center;">' +
    '<section style="font-size: 14px; font-weight: 600; color: var(--cp-theme-primary);">' +
    (viewCount || 0) +
    '</section>' +
    '<section style="margin-top: 2px; font-size: 11px; color: var(--cp-theme-text-muted);">浏览</section>' +
    '</section>' +
    '<section style="padding: 10px; border-radius: 12px; background: var(--cp-theme-primary-soft); text-align: center;">' +
    '<section style="font-size: 14px; font-weight: 600; color: var(--cp-theme-primary);">' +
    (likeCount || 0) +
    '</section>' +
    '<section style="margin-top: 2px; font-size: 11px; color: var(--cp-theme-text-muted);">点赞</section>' +
    '</section>' +
    '<section style="padding: 10px; border-radius: 12px; background: var(--cp-theme-primary-soft); text-align: center;">' +
    '<section style="font-size: 14px; font-weight: 600; color: var(--cp-theme-primary);">' +
    formatDate(createdAt) +
    '</section>' +
    '<section style="margin-top: 2px; font-size: 11px; color: var(--cp-theme-text-muted);">发布时间</section>' +
    '</section>' +
    '</section>' +
    '</div>'
  );
}

/**
 * 专栏卡片降级方案 HTML
 */
export function buildColumnCardFallbackHTML(
  columnId: number,
  totalVideos: number,
  title: string,
  coverImage: string,
  totalDuration: string,
  idx: number
): string {
  const gradient = getGradient(idx);

  return (
    '<div class="cp-column-card" data-column-id="' +
    columnId +
    '" style="padding: 18px; border-radius: 18px; background: linear-gradient(135deg, color-mix(in srgb, var(--cp-theme-primary) 1%, white), var(--cp-theme-surface)); box-shadow: 0 2px 16px rgba(0, 0, 0, 0.06); margin-bottom: 16px; cursor: pointer; border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 10%, white); transition: transform 0.2s;" onmouseover="this.style.transform=&#39;translateY(-4px)&#39;" onmouseout="this.style.transform=&#39;translateY(0)&#39;">' +
    '<section style="display: flex; align-items: center; gap: 12px; margin-bottom: 14px;">' +
    '<section style="padding: 6px 14px; border-radius: 10px; background: var(--cp-theme-primary); color: rgb(255, 255, 255); font-size: 12px; font-weight: 600;">' +
    (totalVideos || 0) +
    ' 节课程</section>' +
    '<section style="flex: 1; min-width: 0; font-size: 16px; font-weight: 700; color: var(--cp-theme-text-strong); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">' +
    title +
    '</section>' +
    '</section>' +
    '<div style="position: relative; width: 100%; border-radius: 14px; overflow: hidden;">' +
    '<div style="position: relative; width: 100%; padding-top: 56.25%; background: ' +
    (coverImage ? 'url(' + coverImage + ') center/cover' : gradient) +
    ';">' +
    '<div style="position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; color: rgb(255, 255, 255);">' +
    '<div style="width: 56px; height: 56px; border-radius: 50%; background: rgba(255, 255, 255, 0.15); display: flex; align-items: center; justify-content: center; font-size: 22px;">▶</div>' +
    '<div style="margin-top: 10px; font-size: 13px;">专栏课程</div>' +
    '</div>' +
    '</div>' +
    '</div>' +
    '<section style="margin-top: 14px; padding: 12px 16px; border-radius: 12px; background: color-mix(in srgb, var(--cp-theme-primary) 5%, white); border-left: 3px solid var(--cp-theme-primary);">' +
    '<section style="font-size: 12px; color: var(--cp-theme-text-muted);">共 ' +
    totalVideos +
    ' 节课程 · 总时长 ' +
    totalDuration +
    '</section>' +
    '</section>' +
    '<section style="margin-top: 12px; display: flex; gap: 10px;">' +
    '<section style="flex: 1; padding: 8px 16px; border-radius: 10px; background: var(--cp-theme-primary-soft); color: var(--cp-theme-primary); font-size: 12px; font-weight: 600; text-align: center;">查看详情</section>' +
    '</section>' +
    '</div>'
  );
}

/**
 * 格式化日期
 */
function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
}

function escapeHtmlText(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeHtmlAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/**
 * 二级分组预设（level2-section）：根绑定三级分类，展示其二级父级下所有三级子项
 */
async function renderLevel2SectionInEditor(
  target: any,
  categoryId: number,
  extra?: {
    categoryPath?: UserVideoCategoryTreeItem[];
    category?: UserVideoCategoryTreeItem;
  }
) {
  const level2List = await getUserVideoCategoryTreeApi({
    parentId: categoryId
  });

  const subStyle =
    'padding: 12px; background: color-mix(in srgb, var(--cp-theme-primary) 8%, white); border-radius: 8px; text-align: center; font-size: 14px; color: var(--cp-theme-text-strong); cursor: pointer; border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 15%, white);';
  const titleStyle =
    'font-size: 16px; font-weight: 600; color: var(--cp-theme-text-strong); margin-bottom: 12px;';
  const gridStyle =
    'display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;';
  const sectionList = await Promise.all(
    level2List.map(async (level2) => {
      const level3List = await getUserVideoCategoryTreeApi({
        parentId: level2.categoryId
      });
      return { level2, level3List };
    })
  );
  const inner = sectionList
    .map(({ level2, level3List }) => {
      const tilesHtml = level3List
        .map((t) => {
          const name = escapeHtmlText(t.categoryName);
          const nameAttr = escapeHtmlAttr(t.categoryName);
          return `<div class="cp-category-subitem" data-category-id="${t.categoryId}" data-category-name="${nameAttr}" style="${subStyle}">${name}</div>`;
        })
        .join('');
      return `<div class="cp-category-section" style="margin-bottom: 20px;"><div class="cp-category-section-title" style="${titleStyle}">${escapeHtmlText(level2.categoryName)}</div><div class="cp-category-subgrid" style="${gridStyle}">${tilesHtml}</div></div>`;
    })
    .join('');

  target.addAttributes?.({
    'data-category-id': String(categoryId),
    'data-category-level2-id': '',
    'data-category-level2-name': ''
  });

  const comps = target.components?.();
  if (comps?.reset) {
    comps.reset();
  }
  comps?.add?.(inner);

  const ed = target.em;
  if (ed) {
    applyPresetLockAfterInsert(ed, target);
  }
}

/** 三级侧边栏：按选中的二级分类 ID 拉取三级区块 + 四级子项 HTML（与预览页 renderSubCategories 一致） */
async function buildLevel3SidebarMainHtml(
  level2CategoryId: number
): Promise<string> {
  const sectionTitleStyle =
    'font-size: 16px; font-weight: 600; color: var(--cp-theme-text-strong); margin-bottom: 12px;';
  const subgridStyle =
    'display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;';
  const subitemStyle =
    'padding: 12px; background: color-mix(in srgb, var(--cp-theme-primary) 8%, white); border-radius: 8px; text-align: center; font-size: 14px; color: var(--cp-theme-text-strong); border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 15%, white);';

  const level3List = await getUserVideoCategoryTreeApi({
    parentId: level2CategoryId
  });
  if (!level3List.length) {
    return '<div style="padding: 40px; text-align: center; color: var(--cp-theme-text-muted);">暂无子分类</div>';
  }
  const sectionList = await Promise.all(
    level3List.map(async (level3) => {
      const level4List = await getUserVideoCategoryTreeApi({
        parentId: level3.categoryId
      });
      return { level3, level4List };
    })
  );
  return sectionList
    .map(({ level3, level4List }) => {
      const tiles = level4List
        .map(
          (lv4) =>
            `<div class="cp-category-subitem" data-category-id="${lv4.categoryId}" data-category-name="${escapeHtmlAttr(lv4.categoryName)}" style="${subitemStyle}">${escapeHtmlText(lv4.categoryName)}</div>`
        )
        .join('');
      return `<div class="cp-category-section" style="margin-bottom: 20px;"><div class="cp-category-section-title" style="${sectionTitleStyle}">${escapeHtmlText(level3.categoryName)}</div><div class="cp-category-subgrid" style="${subgridStyle}">${tiles}</div></div>`;
    })
    .join('');
}

/**
 * 编辑器内切换三级侧边栏的「二级」项时，刷新右侧主区（与预览侧栏联动一致）
 */
export async function renderLevel3SidebarMainForLevel2(
  rootEl: HTMLElement,
  level2CategoryId: number
): Promise<void> {
  const main = rootEl.querySelector('.cp-category-main');
  if (!main) return;
  main.innerHTML = await buildLevel3SidebarMainHtml(level2CategoryId);
}

async function renderLevel3SidebarInEditor(target: any, categoryId: number) {
  const level2List = await getUserVideoCategoryTreeApi({
    parentId: categoryId
  });
  if (!level2List.length) {
    const comps = target.components?.();
    if (comps?.reset) {
      comps.reset();
    }
    comps?.add?.(
      '<div style="text-align: center; padding: 40px; color: var(--cp-theme-text-muted);">暂无分类</div>'
    );
    return;
  }

  const sidebarStyle =
    'width: 120px; background: color-mix(in srgb, var(--cp-theme-primary) 5%, white); border-right: 1px solid color-mix(in srgb, var(--cp-theme-primary) 10%, white);';
  const sidebarItemBase =
    'padding: 12px 8px; font-size: 14px; text-align: center; cursor: pointer;';

  const firstLevel2 = level2List[0];
  const mainHtml = await buildLevel3SidebarMainHtml(firstLevel2.categoryId);

  const sidebarHtml = level2List
    .map((lv2, idx) => {
      const activeStyle =
        idx === 0
          ? 'color: var(--cp-theme-text-strong); font-weight: 600; background: #fff; border-left: 3px solid var(--cp-theme-primary);'
          : 'color: var(--cp-theme-text-muted); font-weight: 400; background: transparent; border-left: 3px solid transparent;';
      return `<div class="cp-category-sidebar-item ${idx === 0 ? 'active' : ''}" data-category-id="${lv2.categoryId}" style="${sidebarItemBase}${activeStyle}">${escapeHtmlText(lv2.categoryName)}</div>`;
    })
    .join('');
  const html = `<div class="cp-category-sidebar" style="${sidebarStyle}">${sidebarHtml}</div><div class="cp-category-main" style="flex: 1; padding: 16px;">${mainHtml}</div>`;

  target.addAttributes?.({
    'data-category-id': String(categoryId)
  });
  const comps = target.components?.();
  if (comps?.reset) {
    comps.reset();
  }
  comps?.add?.(html);
}

/**
 * 在编辑器中渲染分类内容
 */
export async function renderCategoryContentInEditor(
  target: any,
  categoryType: string,
  categoryId: number,
  categoryName: string,
  extra?: {
    categoryPath?: UserVideoCategoryTreeItem[];
    category?: UserVideoCategoryTreeItem;
  }
) {
  try {
    if (categoryType === 'level2-section') {
      await renderLevel2SectionInEditor(target, categoryId, extra);
      return;
    }
    if (categoryType === 'level3-sidebar') {
      await renderLevel3SidebarInEditor(target, categoryId);
      return;
    }

    // 1. 获取子分类
    const subCategories = await getUserVideoCategoryTreeApi({
      parentId: categoryId
    });

    // 根据类型选择渲染方式
    if (categoryType === 'level1-grid') {
      // level1-grid: 渲染子分类为网格卡片，点击进入详情页
      if (subCategories.length > 0) {
        renderCategoryGridInEditor(target, subCategories, categoryType);
      } else {
        // 没有子分类，直接加载内容
        const items = await getUserCategoryItemsDetailedApi(categoryId, {
          page: 1,
          pageSize: 10
        });
        renderCategoryItemsInEditor(target, items.list, categoryType);
      }
    } else if (categoryType === 'level1-list') {
      // level1-list: 渲染子分类为列表，点击进入详情页
      if (subCategories.length > 0) {
        renderCategoryListInEditor(target, subCategories, categoryType);
      } else {
        // 没有子分类，直接加载内容
        const items = await getUserCategoryItemsDetailedApi(categoryId, {
          page: 1,
          pageSize: 10
        });
        renderCategoryItemsInEditor(target, items.list, categoryType);
      }
    } else if (subCategories.length > 0) {
      // level1-tabs 等有子分类的类型：渲染 tabs
      renderCategoryTabsInEditor(target, subCategories, categoryType);

      // 加载第一个子分类的内容
      const firstSubCategory = subCategories[0];
      const items = await getUserCategoryItemsDetailedApi(
        firstSubCategory.categoryId,
        { page: 1, pageSize: 10 }
      );
      renderCategoryItemsInEditor(target, items.list, categoryType);
    } else {
      // 3. 没有子分类，直接加载当前分类的内容
      const items = await getUserCategoryItemsDetailedApi(categoryId, {
        page: 1,
        pageSize: 10
      });
      renderCategoryItemsInEditor(target, items.list, categoryType);
    }
  } catch (error) {
    console.error('渲染分类内容失败:', error);
    // 显示错误提示
    const errorHtml =
      '<div style="text-align: center; padding: 40px; color: #999;">' +
      '<div style="font-size: 14px;">内容加载失败</div>' +
      '<div style="font-size: 12px; margin-top: 8px;">请检查网络连接后重试</div>' +
      '</div>';

    const components = target.components?.();
    if (components) {
      const contentComponent = components.find(
        (c: any) =>
          c.getAttributes?.()['class']?.includes('cp-category-content') ||
          c.getAttributes?.()['class']?.includes('cp-category-placeholder')
      );

      if (contentComponent) {
        contentComponent.replaceWith?.({
          type: 'text',
          content: `<div class="cp-category-content" style="min-height: 200px;">${errorHtml}</div>`
        });
      }
    } else {
      // 降级方案
      const currentHtml = target.toHTML?.() || '';
      const updatedHtml = currentHtml.replace(
        /<div class="cp-category-placeholder"[^>]*>.*?<\/div>/s,
        `<div class="cp-category-content" style="min-height: 200px;">${errorHtml}</div>`
      );
      target.set('content', updatedHtml);
    }
  }
}

/** 分类视频列表行（视频 + 专栏），供单列表与多 Tab 面板复用 */
export function buildCategoryVideoListRowsHtml(
  list: UserCategoryItemWithDetail[]
): string {
  const normType = (t: unknown) =>
    String(t == null ? '' : t)
      .trim()
      .toLowerCase();
  const videos = (list || []).filter((i) => normType(i.itemType) === 'video');
  const columns = (list || []).filter((i) => normType(i.itemType) === 'column');
  const listHtml = videos
    .map((item, idx) => {
      const detail = item.detail as VideoDetail;
      const vTitle = escapeHtmlText(detail?.title || '未命名视频');
      const duration =
        detail?.durationFormatted || formatDuration(detail?.duration);
      const date = formatDate(detail?.createdAt || '');
      const gradient = getGradient(idx);
      const thumbStyle = detail?.coverImage
        ? `background: url(${detail.coverImage}) center/cover;`
        : `background: ${gradient};`;
      return `<div class="cp-video-item" data-video-id="${detail?.videoPoolId || item.videoPoolId || ''}" style="display: flex; gap: 12px; padding: 12px; margin-bottom: 12px; background: #fff; border-radius: 12px; cursor: pointer; box-shadow: 0 2px 8px rgba(0,0,0,0.04);"><div class="cp-video-thumb" style="width: 120px; height: 68px; ${thumbStyle} border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 24px; flex-shrink: 0;">▶</div><div style="flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center;"><div style="font-size: 15px; font-weight: 600; color: var(--cp-theme-text-strong); margin-bottom: 6px; line-height: 1.4; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${vTitle}</div><div style="font-size: 12px; color: var(--cp-theme-text-muted);">时长 ${escapeHtmlText(duration || '--:--')}${date ? ` · ${escapeHtmlText(date)}` : ''}</div></div></div>`;
    })
    .join('');
  const columnHtml = columns
    .map((item, idx) => {
      const detail = item.detail as ColumnDetail;
      const list = detail?.list || [];
      const first = list[0];
      const colTitle = escapeHtmlText(first?.title || '专栏内容');
      const total = detail?.total || list.length || 0;
      const colId = item.columnId || 0;
      const gradient = getGradient(idx + videos.length);
      const cover = first?.coverImage
        ? `background: url(${first.coverImage}) center/cover;`
        : `background: ${gradient};`;
      return `<div class="cp-column-item" data-column-id="${colId}" style="display: flex; gap: 12px; padding: 12px; margin-bottom: 12px; background: #fff; border-radius: 12px; cursor: pointer; box-shadow: 0 2px 8px rgba(0,0,0,0.04);"><div class="cp-column-thumb" style="width: 120px; height: 68px; ${cover} border-radius: 8px; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 20px; font-weight: 600; flex-shrink: 0;">📚</div><div style="flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center;"><div style="font-size: 15px; font-weight: 600; color: var(--cp-theme-text-strong); margin-bottom: 6px; line-height: 1.4; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${colTitle}</div><div style="font-size: 12px; color: var(--cp-theme-text-muted);">专栏 · 共 ${total} 节</div></div></div>`;
    })
    .join('');
  const inner = listHtml + columnHtml;
  if (!inner) {
    return '<div style="text-align: center; padding: 40px; color: var(--cp-theme-text-muted);">暂无内容</div>';
  }
  return inner;
}

export async function renderCategoryVideoListInEditor(
  target: any,
  categoryId: number,
  categoryName: string
) {
  const items = await getUserCategoryItemsDetailedApi(categoryId, {
    page: 1,
    pageSize: CP_VIDEO_LIST_PAGE_SIZE
  });
  const title = escapeHtmlText(categoryName || '分类视频');
  const rows = buildCategoryVideoListRowsHtml(items.list || []);
  const html = `<div class="cp-content-title" style="font-size: 18px; font-weight: 600; color: var(--cp-theme-text-strong); margin-bottom: 16px; display: flex; align-items: center; gap: 8px;"><span style="width: 4px; height: 20px; background: var(--cp-theme-primary); border-radius: 2px;"></span><span>${title}</span></div><div class="cp-video-list">${rows}</div>`;

  target.addAttributes?.({
    'data-category-id': String(categoryId)
  });
  const comps = target.components?.();
  if (comps?.reset) {
    comps.reset();
  }
  comps?.add?.(html);
}

/**
 * 多 Tab 视频列表：为指定 Tab 拉取数据并写入对应面板（双击选分类前先点选 Tab）
 */
export async function renderCategoryVideoListTabPanelInEditor(
  target: any,
  tabIndex: number,
  categoryId: number,
  categoryName: string,
  grapesEditor?: any
) {
  const rootEl = getGrapesComponentRootEl(target);
  if (rootEl && typeof rootEl.querySelector === 'function') {
    const tab = rootEl.querySelector(
      `.cp-content-tab[data-tab-index="${tabIndex}"]`
    ) as HTMLElement | null;
    if (tab) {
      tab.setAttribute('data-category-id', String(categoryId));
      if (categoryName) {
        tab.textContent = categoryName;
      }
    }
  }

  const items = await getUserCategoryItemsDetailedApi(categoryId, {
    page: 1,
    pageSize: CP_VIDEO_LIST_PAGE_SIZE
  });
  const batch = items.list || [];
  const rows = buildCategoryVideoListRowsHtml(batch);
  if (setGrapesVideoListPanelRows(target, tabIndex, rows, grapesEditor)) {
    const listHostAfter = rootEl?.querySelector?.(
      `.cp-content-panel[data-tab-index="${tabIndex}"] .cp-video-list`
    ) as HTMLElement | null;
    if (listHostAfter) {
      syncCpVideoListPaginationDataset(
        listHostAfter,
        categoryId,
        1,
        items.total ?? 0,
        batch.length
      );
    }
    setupCpVideoListTabsInfiniteScrollInEditor(target, grapesEditor);
    return;
  }
  // 画布刚插入 Tab 结构时，偶现下一帧才能稳定挂到组件树
  await new Promise<void>((r) => {
    requestAnimationFrame(() => requestAnimationFrame(() => r()));
  });
  if (setGrapesVideoListPanelRows(target, tabIndex, rows, grapesEditor)) {
    const listHostAfter = getGrapesComponentRootEl(target)?.querySelector?.(
      `.cp-content-panel[data-tab-index="${tabIndex}"] .cp-video-list`
    ) as HTMLElement | null;
    if (listHostAfter) {
      syncCpVideoListPaginationDataset(
        listHostAfter,
        categoryId,
        1,
        items.total ?? 0,
        batch.length
      );
    }
    setupCpVideoListTabsInfiniteScrollInEditor(target, grapesEditor);
    return;
  }

  if (!rootEl || typeof rootEl.querySelector !== 'function') return;
  const listHost = rootEl.querySelector(
    `.cp-content-panel[data-tab-index="${tabIndex}"] .cp-video-list`
  ) as HTMLElement | null;
  if (!listHost) return;
  // 仅 innerHTML 不写组件模型时，Grapes 同步后列表会被清空；最后尝试用当前 DOM 反查模型
  if (grapesEditor?.Utils?.getComponentModel) {
    const m = grapesEditor.Utils.getComponentModel(listHost);
    const inner = m?.components?.();
    if (inner?.reset && inner?.add) {
      inner.reset();
      inner.add(rows);
      syncCpVideoListPaginationDataset(
        listHost,
        categoryId,
        1,
        items.total ?? 0,
        batch.length
      );
      setupCpVideoListTabsInfiniteScrollInEditor(target, grapesEditor);
      return;
    }
  }
  listHost.innerHTML = rows;
  syncCpVideoListPaginationDataset(
    listHost,
    categoryId,
    1,
    items.total ?? 0,
    batch.length
  );
  setupCpVideoListTabsInfiniteScrollInEditor(target, grapesEditor);
}

const VIDEO_LIST_TABS_BAR_STYLE =
  'display: flex; gap: 8px; margin-bottom: 16px; overflow-x: auto; flex-wrap: wrap; align-items: center;';
const VIDEO_LIST_TAB_BTN_BASE =
  'padding: 8px 16px; border: none; border-radius: 20px; font-size: 14px; cursor: pointer; white-space: nowrap;';
const VIDEO_LIST_TAB_BTN_ACTIVE = `${VIDEO_LIST_TAB_BTN_BASE} background: var(--cp-theme-primary); color: #fff;`;
const VIDEO_LIST_TAB_BTN_IDLE = `${VIDEO_LIST_TAB_BTN_BASE} background: color-mix(in srgb, var(--cp-theme-primary) 10%, white); color: var(--cp-theme-text-strong);`;

/**
 * 多 Tab 视频列表（多级）：选择父分类后，用其子分类生成 Tab，各 Tab 列表对应子分类内容
 * @returns 是否已成功根据子分类生成 Tab
 */
export async function renderCategoryVideoListTabsFromParentInEditor(
  target: any,
  parentId: number,
  _parentName: string,
  grapesEditor?: any
): Promise<boolean> {
  const children = await getUserVideoCategoryTreeApi({ parentId });
  if (!children.length) {
    Toast.warning(i18n.t('custom_page_editor.toast_no_child_category_for_tab'));
    target.addAttributes?.({ 'data-category-id': String(parentId) });
    return false;
  }

  target.addAttributes?.({ 'data-category-id': String(parentId) });

  let tabsHtml = `<div class="cp-content-tabs" style="${VIDEO_LIST_TABS_BAR_STYLE}">`;
  let panelsHtml = `<div class="cp-content-panels" style="${VIDEO_LIST_PANELS_SCROLL_STYLE}">`;
  children.forEach((cat, idx) => {
    const isActive = idx === 0;
    const name = escapeHtmlText(cat.categoryName);
    tabsHtml += `<button type="button" class="cp-content-tab${
      isActive ? ' active' : ''
    }" data-tab-index="${idx}" data-category-id="${
      cat.categoryId
    }" style="${isActive ? VIDEO_LIST_TAB_BTN_ACTIVE : VIDEO_LIST_TAB_BTN_IDLE}">${name}</button>`;
    panelsHtml += `<div class="cp-content-panel${
      isActive ? ' active' : ''
    }" data-tab-index="${idx}" style="${
      isActive ? '' : 'display: none;'
    }"><div class="cp-video-list"></div></div>`;
  });
  tabsHtml += '</div>';
  panelsHtml += '</div>';

  const comps = target.components?.();
  if (comps?.reset) {
    comps.reset();
  }
  comps?.add?.(tabsHtml + panelsHtml);

  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });

  for (let i = 0; i < children.length; i++) {
    await renderCategoryVideoListTabPanelInEditor(
      target,
      i,
      children[i].categoryId,
      children[i].categoryName,
      grapesEditor
    );
  }
  const mountedRoot = getGrapesComponentRootEl(target);
  if (mountedRoot) {
    syncCpVideoListTabsPanelDisplay(mountedRoot, '0', grapesEditor);
  }
  return true;
}

/**
 * 在编辑器中渲染分类 tabs
 */
function renderCategoryTabsInEditor(
  target: any,
  categories: UserVideoCategoryTreeItem[],
  categoryType: string
) {
  // 生成 tabs HTML
  const tabsHtml = categories
    .map((cat, idx) => {
      const isActive = idx === 0;
      return `<span class="cp-category-tab ${
        isActive ? 'active' : ''
      }" data-category-id="${cat.categoryId}" style="padding: 8px 16px; background: ${
        isActive
          ? 'var(--cp-theme-primary)'
          : 'color-mix(in srgb, var(--cp-theme-primary) 10%, white)'
      }; color: ${
        isActive ? '#fff' : 'var(--cp-theme-text-strong)'
      }; border-radius: 20px; font-size: 14px; cursor: pointer; white-space: nowrap;">${
        cat.categoryName
      }</span>`;
    })
    .join('');

  // 使用 GrapesJS 组件 API 查找并替换 tabs
  const components = target.components?.();
  if (components) {
    const tabsComponent = components.find((c: any) =>
      c.getAttributes?.()['class']?.includes('cp-category-tabs')
    );

    if (tabsComponent) {
      tabsComponent.replaceWith?.({
        type: 'text',
        content: `<div class="cp-category-tabs" style="display: flex; gap: 8px; margin-bottom: 16px; overflow-x: auto; white-space: nowrap;">${tabsHtml}</div>`
      });
    } else {
      // 如果没找到 tabs，在前面插入
      components.prepend?.({
        type: 'text',
        content: `<div class="cp-category-tabs" style="display: flex; gap: 8px; margin-bottom: 16px; overflow-x: auto; white-space: nowrap;">${tabsHtml}</div>`
      });
    }
  } else {
    // 降级方案：字符串替换
    const currentHtml = target.toHTML?.() || '';
    const updatedHtml = currentHtml.replace(
      /<div class="cp-category-tabs"[^>]*>.*?<\/div>/s,
      `<div class="cp-category-tabs" style="display: flex; gap: 8px; margin-bottom: 16px; overflow-x: auto; white-space: nowrap;">${tabsHtml}</div>`
    );
    target.set('content', updatedHtml);
  }
}

/**
 * 编辑器内 level1-tabs：切换 Tab 时按子分类 ID 拉取内容（与预览 loadCategoryContent 一致）
 */
export async function renderLevel1TabsContentForCategory(
  target: any,
  tabCategoryId: number
): Promise<void> {
  const items = await getUserCategoryItemsDetailedApi(tabCategoryId, {
    page: 1,
    pageSize: 10
  });
  renderCategoryItemsInEditor(target, items.list, 'level1-tabs');
}

/**
 * 在编辑器中渲染分类网格卡片（level1-grid 类型）
 * 使用详情页面模式：点击卡片进入详细内容列表，支持分页和返回
 */
async function renderCategoryGridInEditor(
  target: any,
  categories: UserVideoCategoryTreeItem[],
  categoryType: string
) {
  // 使用新的详情页面功能
  await renderCategoryGridWithDetail(
    target,
    categories.map((cat) => ({
      categoryId: cat.categoryId,
      categoryName: cat.categoryName,
      hasChildren: cat.hasChildren
    })),
    categoryType
  );
}

/**
 * 在编辑器中渲染分类列表（level1-list 类型）
 * 点击列表项进入详细内容列表，支持分页和返回
 */
async function renderCategoryListInEditor(
  target: any,
  categories: UserVideoCategoryTreeItem[],
  categoryType: string
) {
  // 使用详情页面功能，但以列表形式展示
  await renderCategoryListWithDetail(
    target,
    categories.map((cat) => ({
      categoryId: cat.categoryId,
      categoryName: cat.categoryName,
      hasChildren: cat.hasChildren,
      coverImageUrl: cat.coverImageUrl ?? null,
      description: cat.description ?? null
    })),
    categoryType
  );
}

/**
 * 在编辑器中渲染分类内容项
 * 采用两步流程：
 * 1. 先添加空白的视频/专栏预设组件（类似从预设面板拖拽）
 * 2. 然后使用 addAttributes() 设置数据并 view.render() 触发初始化
 */
function renderCategoryItemsInEditor(
  target: any,
  items: UserCategoryItemWithDetail[],
  categoryType: string
) {
  // 区分视频和专栏
  const videos = items.filter((i) => i.itemType === 'video');
  const columns = items.filter((i) => i.itemType === 'column');

  // 获取内容容器组件
  const components = target.components?.();
  let contentContainer: any = null;

  if (components) {
    // 查找 cp-category-content 或 cp-category-placeholder 容器
    contentContainer = components.find(
      (c: any) =>
        c.getAttributes?.()['class']?.includes('cp-category-content') ||
        c.getAttributes?.()['class']?.includes('cp-category-placeholder')
    );

    // level1-grid 类型：如果没有标准内容容器，查找网格容器并替换
    if (!contentContainer && categoryType === 'level1-grid') {
      const gridContainer = components.find((c: any) =>
        c.getAttributes?.()['class']?.includes('cp-category-grid')
      );
      if (gridContainer) {
        // 用内容容器替换网格容器
        contentContainer = gridContainer.replaceWith?.({
          tagName: 'div',
          attributes: {
            class: 'cp-category-content cp-category-grid-replaced',
            style: 'min-height: 200px;'
          }
        });
      }
    }

    if (contentContainer) {
      // 清空现有内容
      contentContainer.components?.()?.reset?.();
    } else {
      // 如果没找到，创建新的内容容器
      contentContainer = components.append?.({
        tagName: 'div',
        attributes: {
          class: 'cp-category-content',
          style: 'min-height: 200px;'
        }
      })?.[0];
    }
  }

  if (!contentContainer) {
    // 降级方案：使用 HTML 字符串（保持原有逻辑作为备用）
    const currentHtml = target.toHTML?.() || '';
    let contentHtml =
      '<div style="display: flex; flex-direction: column; gap: 0;">';
    videos.forEach((video, idx) => {
      contentHtml += renderVideoCardInEditor(video, idx);
    });
    columns.forEach((column, idx) => {
      contentHtml += renderColumnCardInEditor(column, idx + videos.length);
    });
    contentHtml += '</div>';
    if (items.length === 0) {
      contentHtml =
        '<div style="text-align: center; padding: 40px; color: var(--cp-theme-text-muted);"><div style="font-size: 14px;">暂无内容</div></div>';
    }
    target.set(
      'content',
      `<div class="cp-category-content" style="min-height: 200px;">${contentHtml}</div>`
    );
    return;
  }

  // 清空现有内容
  const containerComponents = contentContainer.components?.();
  if (containerComponents?.reset) {
    containerComponents.reset();
  }

  // ===== 第1步：添加视频预设组件（使用完整的预设 HTML） =====
  const presetGroupsForLayout = buildAllPresetArrays(i18n.t);
  const videoSectionComponents: any[] = [];
  videos.forEach(() => {
    // 使用视频预设的完整 HTML（包含标题、描述等包装结构）
    const videoHtml = presetGroupsForLayout.video[0]?.html || '';
    if (videoHtml && contentContainer.components) {
      // 使用 components().add() 方法，类似 appendPresetToEditor
      // 这样 GrapesJS 会正确解析 HTML 并创建完整的组件树
      const added = contentContainer.components().add(videoHtml);
      if (added) {
        const comp = Array.isArray(added) ? added[0] : added;
        if (comp) {
          videoSectionComponents.push(comp);
        }
      }
    }
  });

  // ===== 第1步：添加专栏预设组件（使用完整的预设 HTML） =====
  const columnComponents: any[] = [];
  columns.forEach(() => {
    // 使用专栏预设的完整 HTML
    const columnHtml = presetGroupsForLayout.column[0]?.html || '';
    if (columnHtml && contentContainer.components) {
      // 使用 components().add() 方法，类似 appendPresetToEditor
      const added = contentContainer.components().add(columnHtml);
      if (added) {
        const comp = Array.isArray(added) ? added[0] : added;
        if (comp) {
          columnComponents.push(comp);
        }
      }
    }
  });

  // ===== 第2步：设置视频组件数据并初始化 =====
  videos.forEach((video, idx) => {
    const sectionComp = videoSectionComponents[idx];
    if (!sectionComp) return;

    const detail = video.detail as VideoDetail;
    const videoPoolId = video.videoPoolId || detail?.videoPoolId;
    if (!videoPoolId) return;

    // 构建 vid（需要带下划线格式）
    let vid = videoPoolId;
    if (vid && !vid.includes('_')) {
      vid = `${vid}_${vid[0]}`;
    }

    // 在 section 中查找 polyv-video 组件
    const findVideoComponent = (root: any): any | null => {
      if (!root) return null;
      if (typeof root.is === 'function' && root.is('polyv-video')) {
        return root;
      }
      const children = root.components?.();
      if (!children) return null;
      for (let i = 0; i < children.length; i++) {
        const found = findVideoComponent(children.at(i));
        if (found) return found;
      }
      return null;
    };

    const videoComp = findVideoComponent(sectionComp);
    if (videoComp) {
      // 设置数据（类似 handleMaterialDialogConfirm 中的 addAttributes）
      videoComp.addAttributes({
        'data-vid': vid,
        'data-resolution': '1920x1080'
      });

      // 触发渲染初始化
      if (videoComp.view?.render) {
        videoComp.view.render();
      }
    }

    // 同时更新标题和描述（如果有的话）
    const title = detail?.title || '未命名视频';
    const desc = detail?.describ || '用一段主视觉视频快速承接活动氛围';

    // 更新 section 中的标题
    const walkAndUpdateText = (root: any, className: string, text: string) => {
      if (!root) return;
      const el = root.getEl?.();
      if (el) {
        const node = el.querySelector('.' + className);
        if (node) node.textContent = text;
      }
    };

    walkAndUpdateText(sectionComp, 'title-edit', title);
    walkAndUpdateText(sectionComp, 'desc-edit', desc);
  });

  // ===== 第2步：设置专栏组件数据并初始化 =====
  columns.forEach((column, idx) => {
    const comp = columnComponents[idx];
    if (!comp) return;

    const detail = column.detail as ColumnDetail;
    const columnId = column.columnId;
    const videos = detail?.list || [];
    const totalVideos = detail?.total || videos.length || 0;

    if (!columnId) return;

    applyColumnSelectionToPolyvColumn(comp, {
      rid: String(columnId),
      columnName: videos[0]?.title || '专栏内容',
      videos,
      total: totalVideos
    });
  });

  // 如果没有内容，显示提示
  if (items.length === 0) {
    contentContainer.components?.append?.({
      type: 'text',
      content:
        '<div style="text-align: center; padding: 40px; color: var(--cp-theme-text-muted);"><div style="font-size: 14px;">暂无内容</div></div>'
    });
  }
}

/**
 * 渲染视频卡片 - 使用 videoPresets[0] 预设，设置 data-attributes 让视频组件自己初始化
 */
function renderVideoCardInEditor(
  video: UserCategoryItemWithDetail,
  idx: number
): string {
  const detail = video.detail as VideoDetail;
  const title = detail?.title || '未命名视频';
  const coverImage = detail?.coverImage || '';
  const duration =
    detail?.durationFormatted || formatDuration(detail?.duration);
  const viewCount = detail?.viewCount || 0;
  const videoPoolId = video.videoPoolId || detail?.videoPoolId;

  // 使用第一个视频预设的 HTML 作为基础
  let html = buildAllPresetArrays(i18n.t).video[0]?.html || '';

  // 如果没有预设，使用降级方案
  if (!html) {
    return buildVideoCardFallbackHTML(
      videoPoolId || '',
      title,
      coverImage,
      duration || '',
      viewCount,
      detail?.totalLikeCount || 0,
      detail?.createdAt || '',
      idx
    );
  }

  // 设置视频 ID 到 wrapper，视频组件会读取 data-vid 初始化播放器
  // 注意：vid 格式需要是 "vid_vid[0]"，即带下划线
  let vid = videoPoolId || '';
  if (vid && !vid.includes('_')) {
    vid = `${vid}_${vid[0]}`;
  }
  html = html.replace(
    /<div class="polyv-video-wrapper nav-list not-link"/,
    `<div class="polyv-video-wrapper nav-list not-link" data-vid="${vid}" data-resolution="1920x1080"`
  );

  return html;
}

/**
 * 渲染专栏卡片 - 使用 columnPresets[0] 预设，设置 data-attributes 让专栏组件自己初始化
 */
function renderColumnCardInEditor(
  column: UserCategoryItemWithDetail,
  idx: number
): string {
  const detail = column.detail as ColumnDetail;
  const columnId = column.columnId;
  const videos = detail?.list || [];
  const totalVideos = detail?.total || videos.length || 0;
  const firstVideo = videos[0];
  const title = firstVideo?.title || '专栏内容';
  const coverImage = firstVideo?.coverImage || '';
  const totalDuration = videos.reduce((sum, v) => sum + (v.duration || 0), 0);

  // 使用第一个专栏预设的 HTML 作为基础
  let html = buildAllPresetArrays(i18n.t).column[0]?.html || '';

  // 如果没有预设，使用降级方案
  if (!html) {
    return buildColumnCardFallbackHTML(
      columnId || 0,
      totalVideos,
      title,
      coverImage,
      formatDuration(totalDuration),
      idx
    );
  }

  // 转换视频数据格式以匹配专栏组件期望的格式
  // 专栏组件期望: { vid, title, desc, resolution }
  const formattedVideos = videos.map((v) => ({
    vid: v.videoPoolId || (v as any).vid,
    title: v.title,
    desc: v.describ || '',
    resolution: (v as any).resolution || '1920x1080'
  }));

  // 设置专栏组件需要的 data-attributes
  // 专栏运行时脚本会读取这些属性并渲染内容
  const videosJson = JSON.stringify(formattedVideos).replace(/"/g, '&quot;');
  html = html.replace(
    /<div class="polyv-column-root"[^>]*>/,
    `<div class="polyv-column-root" data-gjs-type="polyv-column" data-column-id="${columnId}" data-videos="${videosJson}" data-current-index="0" data-total="${totalVideos}" data-page="1" data-page-size="10" style="display:block;width:100%;">`
  );

  return html;
}
