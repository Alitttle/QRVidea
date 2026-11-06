/**
 * 分类网格详情页面 - 编辑模式下的页面切换效果
 *
 * 在编辑器画布内模拟页面跳转：
 * 1. 点击 cp-category-card 后，在全屏覆盖层显示分类内容列表
 * 2. 有返回按钮可返回网格视图
 * 3. 支持滚动加载更多内容
 */

import {
  getUserCategoryItemsDetailedApi,
  type UserCategoryItemWithDetail
} from '@/apis/user-video-category';
import { resolveWatchDomain } from '@/utils/vod-private-runtime';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import { i18n } from '@/intl/i18n';
import { withCategoryListCoverOssResize } from '@/tools/common';
import { applyPresetLockAfterInsert } from './preset-section-interaction';

// 当前激活的详情页面状态
interface DetailPageState {
  categoryId: number;
  categoryName: string;
  items: UserCategoryItemWithDetail[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
  isLoading: boolean;
  overlayEl: HTMLElement | null;
}

// 全局状态管理（每个分类组件对应一个状态）
const stateMap = new WeakMap<any, DetailPageState>();

// GrapesJS iframe body 引用（用于编辑器模式）
let gjsIframeBody: HTMLElement | null = null;

/**
 * 设置 GrapesJS iframe body（在 editor.vue 初始化时调用）
 */
export function setGjsIframeBody(body: HTMLElement | null): void {
  gjsIframeBody = body;
}

// 格式化时长
function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

function escapeHtmlText(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlAttr(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

const LEVEL1_LIST_PLACEHOLDER_ICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'%3E%3Crect width='48' height='48' rx='12' fill='url(%23grad)'/%3E%3Cdefs%3E%3ClinearGradient id='grad' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' style='stop-color:%23667eea'/%3E%3Cstop offset='100%25' style='stop-color:%23764ba2'/%3E%3C/linearGradient%3E%3C/defs%3E%3Csvg x='12' y='12' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 19.5A2.5 2.5 0 0 1 6.5 17H20'/%3E%3Cpath d='M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'/%3E%3C/svg%3E%3C/svg%3E";

// 获取渐变色
function getGradient(index: number): string {
  const gradients = [
    'linear-gradient(135deg, #5B6EF5, #8895F8)',
    'linear-gradient(135deg, #4ECDC4, #6EE7DE)',
    'linear-gradient(135deg, #FF6B6B, #FF8E8E)',
    'linear-gradient(135deg, #45B7D1, #74C7E3)',
    'linear-gradient(135deg, #96CEB4, #B4DEC9)',
    'linear-gradient(135deg, #FFEAA7, #FFF5D6)',
    'linear-gradient(135deg, #DDA0DD, #E8C5E8)',
    'linear-gradient(135deg, #98D8C8, #B8E8D8)'
  ];
  return gradients[index % gradients.length];
}

/**
 * 打开分类详情页面（全屏覆盖层）
 */
export async function openCategoryDetailPage(
  target: any,
  categoryId: number,
  categoryName: string
): Promise<void> {
  console.log('[openCategoryDetailPage] 打开详情页:', categoryName, categoryId);

  // 获取画布容器
  const canvasEl = getCanvasElement(target);
  if (!canvasEl) {
    console.error('[openCategoryDetailPage] 无法找到画布元素');
    return;
  }

  // 初始化状态
  const state: DetailPageState = {
    categoryId,
    categoryName,
    items: [],
    page: 1,
    pageSize: 10,
    total: 0,
    hasMore: true,
    isLoading: false,
    overlayEl: null
  };
  stateMap.set(target, state);

  // 创建全屏覆盖层
  const overlay = createDetailOverlay(canvasEl, categoryName);
  state.overlayEl = overlay;

  // 绑定返回按钮事件
  bindBackButton(overlay, target);

  // 绑定滚动加载
  bindScrollLoad(overlay, target);

  // 加载第一页数据
  await loadMoreItems(target);
}

/**
 * 获取画布元素
 * 编辑器模式：优先使用 GrapesJS iframe 的 body
 * 预览模式：使用 document.body
 */
function getCanvasElement(_target: any): HTMLElement | null {
  // 1. 优先使用 GrapesJS iframe body（编辑器模式）
  if (gjsIframeBody) {
    return gjsIframeBody;
  }

  // 2. 尝试查找 GrapesJS iframe 的 body
  const iframe = document.querySelector('iframe.gjs-frame');
  if (iframe) {
    const iframeDoc = (iframe as HTMLIFrameElement).contentDocument;
    if (iframeDoc && iframeDoc.body) {
      return iframeDoc.body;
    }
  }

  // 3. 最后 fallback 到当前 document body（预览模式）
  return document.body;
}

/**
 * 创建详情页面覆盖层
 * 在编辑器模式下覆盖 GrapesJS iframe body，在预览模式下覆盖 body
 */
function createDetailOverlay(
  container: HTMLElement,
  categoryName: string
): HTMLElement {
  // 判断是否是 iframe body（编辑器模式）或普通 body（预览模式）
  const isIframeBody =
    container.tagName === 'BODY' && container.ownerDocument !== document;
  const isBody = container === document.body;

  // 在 iframe 或 body 中都使用 fixed 定位
  const position = isBody || isIframeBody ? 'fixed' : 'absolute';

  const overlay = document.createElement('div');
  overlay.className = 'cp-category-detail-overlay';
  overlay.innerHTML = `
    <div style="
      position: ${position};
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: var(--cp-theme-surface, #ffffff);
      z-index: 9999;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    ">
      <!-- 头部 -->
      <div style="
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 16px 20px;
        border-bottom: 1px solid color-mix(in srgb, var(--cp-theme-primary) 10%, #e5e7eb);
        background: var(--cp-theme-surface, #ffffff);
        flex-shrink: 0;
      ">
        <button class="cp-back-btn" style="
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 8px 14px;
          background: color-mix(in srgb, var(--cp-theme-primary) 8%, #f3f4f6);
          border: none;
          border-radius: 8px;
          cursor: pointer;
          color: var(--cp-theme-primary, #3b82f6);
          font-size: 14px;
          font-weight: 500;
          transition: all 0.2s;
        " onmouseover="this.style.background='color-mix(in srgb, var(--cp-theme-primary) 15%, #e5e7eb)'" onmouseout="this.style.background='color-mix(in srgb, var(--cp-theme-primary) 8%, #f3f4f6)'">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
          返回
        </button>
        <h2 style="
          flex: 1;
          margin: 0;
          font-size: 18px;
          font-weight: 600;
          color: var(--cp-theme-text-strong, #111827);
        ">${categoryName}</h2>
        <span class="cp-detail-count" style="
          font-size: 13px;
          color: var(--cp-theme-text-muted, #6b7280);
        ">加载中...</span>
      </div>

      <!-- 内容列表区域 -->
      <div class="cp-detail-scroll-area" style="
        flex: 1;
        overflow-y: auto;
        padding: 20px;
        background: color-mix(in srgb, var(--cp-theme-primary) 2%, #f9fafb);
      ">
        <div class="cp-detail-list" style="
          display: flex;
          flex-direction: column;
          gap: 16px;
          max-width: 800px;
          margin: 0 auto;
        ">
          <!-- 内容将动态插入 -->
        </div>

        <!-- 加载提示 -->
        <div class="cp-detail-loading" style="
          text-align: center;
          padding: 30px;
          color: var(--cp-theme-text-muted, #6b7280);
          font-size: 14px;
        ">
          <span class="loading-text">滚动加载更多...</span>
        </div>

        <!-- 没有更多提示 -->
        <div class="cp-detail-no-more" style="
          display: none;
          text-align: center;
          padding: 30px;
          color: var(--cp-theme-text-muted, #6b7280);
          font-size: 14px;
        ">
          没有更多内容了
        </div>
      </div>
    </div>
  `;

  container.appendChild(overlay);
  return overlay;
}

/**
 * 绑定返回按钮事件
 */
function bindBackButton(overlay: HTMLElement, target: any): void {
  const backBtn = overlay.querySelector('.cp-back-btn');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      closeDetailPage(target);
    });
  }
}

/**
 * 绑定滚动加载
 */
function bindScrollLoad(overlay: HTMLElement, target: any): void {
  const scrollArea = overlay.querySelector('.cp-detail-scroll-area');
  if (!scrollArea) return;

  scrollArea.addEventListener('scroll', () => {
    const { scrollTop, scrollHeight, clientHeight } = scrollArea as HTMLElement;
    // 接近底部时加载更多
    if (scrollTop + clientHeight >= scrollHeight - 100) {
      loadMoreItems(target);
    }
  });
}

/**
 * 加载更多数据
 */
async function loadMoreItems(target: any): Promise<void> {
  const state = stateMap.get(target);
  if (!state || state.isLoading || !state.hasMore) return;

  state.isLoading = true;

  try {
    const params: CategoryItemsParams = {
      page: state.page,
      pageSize: state.pageSize
    };

    const response = await getUserCategoryItemsDetailedApi(
      state.categoryId,
      params
    );

    const { list, total } = response;

    // 追加数据
    state.items = [...state.items, ...list];
    state.total = total;
    state.page += 1;

    // 检查是否还有更多
    state.hasMore = state.items.length < total;

    // 更新UI
    updateDetailList(state);
  } catch (error) {
    console.error('[loadMoreItems] 加载失败:', error);
    Toast.error(i18n.t('custom_page_editor.toast_load_content_failed'));
  } finally {
    state.isLoading = false;
  }
}

/**
 * 更新详情列表UI
 */
function updateDetailList(state: DetailPageState): void {
  if (!state.overlayEl) return;

  const listEl = state.overlayEl.querySelector('.cp-detail-list');
  const countEl = state.overlayEl.querySelector('.cp-detail-count');
  const loadingEl = state.overlayEl.querySelector('.cp-detail-loading');
  const noMoreEl = state.overlayEl.querySelector('.cp-detail-no-more');

  if (!listEl) return;

  // 更新计数
  if (countEl) {
    countEl.textContent = `共 ${state.total} 个内容`;
  }

  // 如果是第一页，清空列表
  if (state.page === 2) {
    listEl.innerHTML = '';
  }

  // 追加新项目
  const startIdx = listEl.children.length;
  state.items.slice(startIdx).forEach((item, idx) => {
    const itemEl = createItemElement(item, startIdx + idx);
    listEl.appendChild(itemEl);
  });

  // 更新加载状态
  if (loadingEl) {
    loadingEl.style.display = state.hasMore ? 'block' : 'none';
  }
  if (noMoreEl) {
    noMoreEl.style.display = state.hasMore ? 'none' : 'block';
  }
}

/**
 * 创建项目元素
 */
function createItemElement(
  item: UserCategoryItemWithDetail,
  idx: number
): HTMLElement {
  const el = document.createElement('div');

  if (item.itemType === 'video') {
    el.innerHTML = renderVideoItemHTML(item, idx);
  } else if (item.itemType === 'column') {
    el.innerHTML = renderColumnItemHTML(item, idx);
  }

  const itemEl = el.firstElementChild as HTMLElement;

  // 绑定点击跳转事件
  itemEl.addEventListener('click', () => {
    if (item.itemType === 'video') {
      const detail = item.detail || {};
      const videoPoolId = item.videoPoolId || detail.videoPoolId;
      if (videoPoolId) {
        // 跳转到视频播放页（私有化走运行时观看域，云端回退构建期 host + https）
        const runtimeWatch = resolveWatchDomain();
        const fallbackHost =
          import.meta.env.VITE_PLAYER_WATCH_DOMAIN || 'develop-3-my.polyv.net';
        const url = runtimeWatch
          ? `${runtimeWatch.replace(/\/$/, '')}/front/video/view?vid=${videoPoolId}`
          : `https://${fallbackHost}/front/video/view?vid=${videoPoolId}`;
        window.open(url, '_blank');
      }
    } else if (item.itemType === 'column') {
      const detail = item.detail || {};
      const columnId = item.columnId || detail.columnId || item.rid;
      if (columnId) {
        // 跳转到专栏页面
        const runtimeWatch = resolveWatchDomain();
        const watchDomain =
          runtimeWatch ||
          import.meta.env.VITE_WATCH_DOMAIN ||
          import.meta.env.WATCH_DOMAIN ||
          'https://test-watch.cuplayer.com';
        const url = `${watchDomain.replace(/\/$/, '')}/column/${columnId}`;
        window.open(url, '_blank');
      }
    }
  });

  return itemEl;
}

/**
 * 渲染视频项目 HTML
 */
function renderVideoItemHTML(
  item: UserCategoryItemWithDetail,
  idx: number
): string {
  const detail = item.detail || {};
  const title = detail.title || item.title || '未命名视频';
  const duration = formatDuration(detail.duration);
  const playCount = detail.playCount || 0;
  const coverImage = detail.coverImage || '';
  const gradient = getGradient(idx);

  return `<div class="cp-detail-item cp-detail-video" data-video-id="${item.videoPoolId || detail.videoPoolId}" style="
    position: relative;
    display: flex;
    gap: 16px;
    padding: 16px;
    background: var(--cp-theme-surface, #ffffff);
    border-radius: 12px;
    cursor: pointer;
    transition: all 0.2s;
    border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 8%, #e5e7eb);
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
  " onmouseover="this.style.transform='translateX(8px)';this.style.boxShadow='0 4px 12px rgba(0,0,0,0.1)'" onmouseout="this.style.transform='translateX(0)';this.style.boxShadow='0 1px 3px rgba(0,0,0,0.05)'">
    <div class="cp-detail-thumb" style="
      width: 160px;
      height: 90px;
      border-radius: 8px;
      overflow: hidden;
      flex-shrink: 0;
      background: ${coverImage ? `url(${coverImage}) center/cover` : gradient};
      display: flex;
      align-items: center;
      justify-content: center;
    ">
      ${!coverImage ? `<div style="width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 28px;">▶</div>` : ''}
    </div>
    <div class="cp-detail-info" style="
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      justify-content: center;
    ">
      <div class="cp-detail-title" style="
        font-size: 16px;
        font-weight: 600;
        color: var(--cp-theme-text-strong, #111827);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        margin-bottom: 8px;
      ">${title}</div>
      <div class="cp-detail-meta" style="
        display: flex;
        gap: 16px;
        font-size: 13px;
        color: var(--cp-theme-text-muted, #6b7280);
      ">
        <span style="display: flex; align-items: center; gap: 4px;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
            <circle cx="12" cy="12" r="3"></circle>
          </svg>
          ${playCount} 次观看
        </span>
        <span>视频</span>
      </div>
    </div>
    ${duration ? `<div style="position: absolute; bottom: 4px; right: 4px; padding: 2px 6px; background: rgba(0,0,0,0.6); color: #fff; font-size: 12px; border-radius: 4px; z-index: 1;">${duration}</div>` : ''}
  </div>`;
}

/**
 * 渲染专栏项目 HTML
 */
function renderColumnItemHTML(
  item: UserCategoryItemWithDetail,
  idx: number
): string {
  const detail = item.detail || {};
  const videos = detail.list || [];
  const totalVideos = detail.total || videos.length || 0;
  const firstVideo = videos[0] || {};
  const title = firstVideo.title || '专栏内容';
  const gradient = getGradient(idx);

  return `<div class="cp-detail-item cp-detail-column" data-column-id="${item.columnId || detail.columnId}" style="
    display: flex;
    gap: 16px;
    padding: 16px;
    background: var(--cp-theme-surface, #ffffff);
    border-radius: 12px;
    cursor: pointer;
    transition: all 0.2s;
    border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 8%, #e5e7eb);
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
  " onmouseover="this.style.transform='translateX(8px)';this.style.boxShadow='0 4px 12px rgba(0,0,0,0.1)'" onmouseout="this.style.transform='translateX(0)';this.style.boxShadow='0 1px 3px rgba(0,0,0,0.05)'">
    <div class="cp-detail-thumb" style="
      width: 160px;
      height: 90px;
      border-radius: 8px;
      overflow: hidden;
      flex-shrink: 0;
      background: ${gradient};
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      font-size: 14px;
      font-weight: 600;
    ">
      <div style="text-align: center;">
        <div style="font-size: 24px; margin-bottom: 4px;">${totalVideos}</div>
        <div style="font-size: 12px; opacity: 0.9;">节课程</div>
      </div>
    </div>
    <div class="cp-detail-info" style="
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      justify-content: center;
    ">
      <div class="cp-detail-title" style="
        font-size: 16px;
        font-weight: 600;
        color: var(--cp-theme-text-strong, #111827);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        margin-bottom: 8px;
      ">${title}</div>
      <div class="cp-detail-meta" style="
        display: flex;
        gap: 16px;
        font-size: 13px;
        color: var(--cp-theme-text-muted, #6b7280);
      ">
        <span style="display: flex; align-items: center; gap: 4px;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
            <line x1="9" y1="9" x2="15" y2="9"></line>
            <line x1="9" y1="15" x2="15" y2="15"></line>
          </svg>
          共 ${totalVideos} 节课程
        </span>
        <span>专栏</span>
      </div>
    </div>
  </div>`;
}

/**
 * 关闭详情页面
 */
function closeDetailPage(target: any): void {
  const state = stateMap.get(target);
  if (!state || !state.overlayEl) return;

  // 移除覆盖层
  state.overlayEl.remove();

  // 清理状态
  stateMap.delete(target);
}

/**
 * 在编辑器中渲染分类网格卡片（level1-grid 类型）
 * 点击卡片打开全屏详情页面
 */
export async function renderCategoryGridWithDetail(
  target: any,
  categories: {
    categoryId: number;
    categoryName: string;
    hasChildren?: boolean;
  }[],
  _categoryType: string
): Promise<void> {
  // 生成网格卡片 HTML（与预览保持一致：浅色主题色背景）
  const gridHtml = categories
    .map((cat) => {
      return `<div class="cp-category-card" data-category-id="${cat.categoryId}" data-category-name="${cat.categoryName}" style="
        padding: 16px;
        background: linear-gradient(135deg, color-mix(in srgb, var(--cp-theme-primary) 15%, white), color-mix(in srgb, var(--cp-theme-primary) 5%, white));
        border-radius: 12px;
        cursor: pointer;
        border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 20%, white);
        transition: transform 0.2s;
        box-shadow: 0 1px 3px rgba(0,0,0,0.05);
      " onmouseover="this.style.transform='translateY(-2px)';this.style.boxShadow='0 4px 12px rgba(0,0,0,0.1)'" onmouseout="this.style.transform='translateY(0)';this.style.boxShadow='0 1px 3px rgba(0,0,0,0.05)'">
        <div style="
          font-size: 16px;
          font-weight: 600;
          color: var(--cp-theme-text-strong, #111827);
          margin-bottom: 4px;
        ">${cat.categoryName}</div>
        <div style="
          font-size: 12px;
          color: var(--cp-theme-text-muted, #6b7280);
        ">${cat.hasChildren ? '点击进入查看内容 →' : '点击查看内容 →'}</div>
      </div>`;
    })
    .join('');

  // 查找或创建网格容器
  const components = target.components?.();
  if (!components) return;

  const gridComponent = components.find((c: any) =>
    c.getAttributes?.()['class']?.includes('cp-category-grid')
  );

  const gridWrapHtml = `<div class="cp-category-grid" style="
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 12px;
      ">${gridHtml}</div>`;

  if (gridComponent) {
    // 使用可解析的 HTML，避免 type:text 导致子节点无法成为独立 GrapesJS 组件
    gridComponent.replaceWith?.(gridWrapHtml);
  } else {
    target.append?.(gridWrapHtml);
  }

  const ed = target.em;
  if (ed) {
    applyPresetLockAfterInsert(ed, target);
  }

  // 绑定卡片点击事件
  setTimeout(() => {
    bindGridCardEvents(target, categories);
  }, 100);
}

/**
 * 绑定网格卡片点击事件
 */
function bindGridCardEvents(
  _target: any,
  _categories: { categoryId: number; categoryName: string }[]
): void {
  // 编辑模式下不在此绑定跳转；切勿 cloneNode 替换 DOM，否则会破坏 GrapesJS 组件与视图绑定
}

/**
 * 在编辑器中渲染分类列表（level1-list 类型）
 * 点击列表项打开全屏详情页面
 */
export async function renderCategoryListWithDetail(
  target: any,
  categories: {
    categoryId: number;
    categoryName: string;
    hasChildren?: boolean;
    coverImageUrl?: string | null;
    description?: string | null;
  }[],
  _categoryType: string
): Promise<void> {
  // 生成列表项 HTML（与预览保持一致：浅色主题色背景；封面/简介来自 tree 接口）
  const listHtml = categories
    .map((cat) => {
      const coverRaw = (cat.coverImageUrl ?? '').toString().trim();
      const iconSrc = coverRaw
        ? escapeHtmlAttr(withCategoryListCoverOssResize(coverRaw))
        : LEVEL1_LIST_PLACEHOLDER_ICON;
      const descRaw = (cat.description ?? '').toString().trim();
      const subLine = descRaw
        ? escapeHtmlText(descRaw)
        : cat.hasChildren
          ? '点击进入查看内容 →'
          : '点击查看内容 →';
      const nameAttr = escapeHtmlAttr(cat.categoryName);
      const nameText = escapeHtmlText(cat.categoryName);
      return `<div class="cp-category-list-item" data-category-id="${cat.categoryId}" data-category-name="${nameAttr}" style="
        display: flex;
        align-items: center;
        padding: 16px;
        margin-bottom: 12px;
        background: color-mix(in srgb, var(--cp-theme-primary) 5%, white);
        border-radius: 12px;
        cursor: pointer;
        border: 1px solid color-mix(in srgb, var(--cp-theme-primary) 10%, white);
        transition: all 0.2s;
      " onmouseover="this.style.background='color-mix(in srgb, var(--cp-theme-primary) 10%, white)';this.style.transform='translateX(4px)'" onmouseout="this.style.background='color-mix(in srgb, var(--cp-theme-primary) 5%, white)';this.style.transform='translateX(0)'">
        <img class="cp-category-icon" data-gjs-type="image" src="${iconSrc}" alt="${nameAttr}" style="
          width: 48px;
          height: auto;
          border-radius: 12px;
          object-fit: cover;
          margin-right: 12px;
          flex-shrink: 0;
          display: block;
        "/>
        <div style="flex: 1; min-width: 0;">
          <div style="
            font-size: 16px;
            font-weight: 600;
            color: var(--cp-theme-text-strong, #111827);
            margin-bottom: 4px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          ">${nameText}</div>
          <div style="
            font-size: 13px;
            color: var(--cp-theme-text-muted, #6b7280);
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          ">${subLine}</div>
        </div>
        <div style="color: var(--cp-theme-text-muted, #6b7280); font-size: 18px; flex-shrink: 0;">›</div>
      </div>`;
    })
    .join('');

  // 查找或创建列表容器
  const components = target.components?.();
  if (!components) return;

  const listComponent = components.find((c: any) =>
    c.getAttributes?.()['class']?.includes('cp-category-list')
  );

  const listWrapHtml = `<div class="cp-category-list">${listHtml}</div>`;

  if (listComponent) {
    listComponent.replaceWith?.(listWrapHtml);
  } else {
    target.append?.(listWrapHtml);
  }

  const ed = target.em;
  if (ed) {
    applyPresetLockAfterInsert(ed, target);
  }

  // 绑定列表项点击事件
  setTimeout(() => {
    bindListItemEvents(target, categories);
  }, 100);
}

/**
 * 绑定列表项点击事件
 */
function bindListItemEvents(
  _target: any,
  _categories: { categoryId: number; categoryName: string }[]
): void {
  // 编辑模式下不在此绑定跳转；切勿 cloneNode 替换 DOM，否则会破坏 GrapesJS 组件与视图绑定
}
