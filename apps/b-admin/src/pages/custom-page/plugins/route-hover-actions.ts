/**
 * 画布内"路由预设"悬浮操作条：跳转设置 / 复制 / 更多（删除 / 上移 / 下移）。
 *
 * 该模块负责：
 * 1. 向 GrapesJS iframe 注入一次性的 style
 * 2. 为每个 .plv-preset-route 元素挂上 .cp-route-actions 按钮条
 * 3. 监听 pointerdown / click（pointerdown 兜底，因为拖拽/选区会吃掉 click）
 *
 * 之所以需要"复制"按钮里判断 cp-nav-item —— 底部导航项复制时要同步创建一个新的
 * page-container，并重新绑定导航点击事件，否则新 Tab 指向的页面不存在。
 */

import { nextTick } from 'vue';
import { Toast } from '@polyv/polyv-ui/lib-admin';
import { plvConfirm } from '@/tools/components';
import {
  PRESET_ROUTE_CLASS,
  findNearestRoutePresetComponent,
  componentHasClass
} from './preset-route-link';
import {
  bindBottomNavClickEvents as bindBottomNavClickEventsInModule,
  unbindBottomNavClickEvents as unbindBottomNavClickEventsInModule,
  switchToPage
} from './multi-page-nav';
/** 与 carousel.ts / video-widgets.ts 保持一致；此处不 import，避免与编辑器插件循环依赖 */
const CAROUSEL_MIN_SLIDES = 2;
const CAROUSEL_MAX_SLIDES = 10;
const VW_STORIES_MIN = 2;
const VW_STORIES_MAX = 12;
const VW_CAROUSEL_MIN = 2;
const VW_CAROUSEL_MAX = 10;
const VW_GRID_MIN = 2;
const VW_GRID_MAX = 12;

function isCarouselSlideNav(routeEl: HTMLElement): boolean {
  return (
    routeEl.classList.contains('cp-carousel__slide') &&
    !!routeEl.closest('[data-cp-carousel], .cp-carousel')
  );
}

function isVideoWidgetClipNav(routeEl: HTMLElement): boolean {
  return (
    routeEl.classList.contains('cp-vw__clip') &&
    !!routeEl.closest('[data-cp-video-widget], .cp-vw')
  );
}

/** 故事流圆圈太小，不挂 Clip 级操作条；用根级 Stories Toolbar */
function isStoriesClipNav(routeEl: HTMLElement): boolean {
  return (
    routeEl.classList.contains('cp-vw__clip') &&
    !!routeEl.closest('.cp-vw--stories, [data-cp-video-widget="stories"]')
  );
}

/** 悬浮视频：单圆、无增减，不需要 Clip 级操作条 */
function isFloatClipNav(routeEl: HTMLElement): boolean {
  return (
    routeEl.classList.contains('cp-vw__clip') &&
    !!routeEl.closest('.cp-vw--float, [data-cp-video-widget="float"]')
  );
}

function getVideoWidgetClipBounds(root: HTMLElement): {
  min: number;
  max: number;
} {
  const kind = root.getAttribute('data-cp-video-widget') || '';
  if (kind === 'stories') return { min: VW_STORIES_MIN, max: VW_STORIES_MAX };
  if (kind === 'carousel')
    return { min: VW_CAROUSEL_MIN, max: VW_CAROUSEL_MAX };
  if (kind === 'grid') return { min: VW_GRID_MIN, max: VW_GRID_MAX };
  return { min: 1, max: 1 };
}

/** 注入到画布 iframe 内的一次性样式表 */
const ROUTE_HOVER_STYLE = `
  .${PRESET_ROUTE_CLASS} {
    position: relative !important;
  }
  .cp-route-actions {
    position: absolute;
    bottom: 70%;
    right: 4px;
    margin-bottom: 6px;
    z-index: 6;
    display: none;
    flex-direction: row-reverse;
    align-items: center;
    gap: 8px;
  }
  .${PRESET_ROUTE_CLASS}:hover .cp-route-actions,
  .${PRESET_ROUTE_CLASS}.cp-route-more-open .cp-route-actions {
    display: flex;
  }
  /* 轮播 slide / Video Widget Clip：隐藏删除与复制（用 +/- 增减） */
  .cp-carousel .cp-route-delete-entry,
  [data-cp-carousel] .cp-route-delete-entry,
  .cp-carousel .cp-route-copy-entry,
  [data-cp-carousel] .cp-route-copy-entry,
  .cp-vw .cp-route-delete-entry,
  [data-cp-video-widget] .cp-route-delete-entry,
  .cp-vw .cp-route-copy-entry,
  [data-cp-video-widget] .cp-route-copy-entry {
    display: none !important;
  }
  /* 故事流 / 悬浮视频：不显示 Clip 级操作条 */
  .cp-vw--stories .cp-vw__clip > .cp-route-actions,
  [data-cp-video-widget="stories"] .cp-vw__clip > .cp-route-actions,
  .cp-vw--float .cp-vw__clip > .cp-route-actions,
  [data-cp-video-widget="float"] .cp-vw__clip > .cp-route-actions {
    display: none !important;
  }
  .cp-route-carousel-minus,
  .cp-route-carousel-plus,
  .cp-route-vw-minus,
  .cp-route-vw-plus {
    position: static;
    flex-shrink: 0;
    display: inline-flex;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 1px solid #d6e2ff;
    border-radius: 8px;
    background: #fff;
    color: #3f76fc;
    font-size: 18px;
    line-height: 1;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
    align-items: center;
    justify-content: center;
  }
  .cp-route-carousel-minus:hover:not(:disabled),
  .cp-route-carousel-plus:hover:not(:disabled),
  .cp-route-vw-minus:hover:not(:disabled),
  .cp-route-vw-plus:hover:not(:disabled) {
    border-color: #3f76fc;
    background: #f5f8ff;
  }
  .cp-route-carousel-minus:disabled,
  .cp-route-carousel-plus:disabled,
  .cp-route-vw-minus:disabled,
  .cp-route-vw-plus:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
  .cp-route-link-entry,
  .cp-route-copy-entry,
  .cp-route-more-entry {
    position: static;
    flex-shrink: 0;
    display: inline-flex;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 1px solid #d6e2ff;
    border-radius: 8px;
    background: #fff;
    color: #3f76fc;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
    align-items: center;
    justify-content: center;
  }
  .cp-route-link-entry:hover,
  .cp-route-copy-entry:hover,
  .cp-route-more-entry:hover {
    border-color: #3f76fc;
    background: #f5f8ff;
  }
  .cp-route-more-menu {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    display: none;
    z-index: 6;
    gap: 8px;
    padding: 8px;
    border: 1px solid #d6e2ff;
    border-radius: 10px;
    background: #fff;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.14);
  }
  .cp-route-more-open .cp-route-more-menu {
    display: inline-flex;
  }
  .cp-route-delete-entry {
    position: static;
    display: inline-flex;
    z-index: 6;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 1px solid #ffd7d7;
    border-radius: 8px;
    background: #fff;
    color: #f04438;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
    align-items: center;
    justify-content: center;
  }
  .cp-route-delete-entry:hover {
    border-color: #f04438;
    background: #fff5f5;
  }
  .cp-route-up-entry,
  .cp-route-down-entry {
    position: static;
    display: inline-flex;
    z-index: 6;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 1px solid #d6e2ff;
    border-radius: 8px;
    background: #fff;
    color: #3f76fc;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
    align-items: center;
    justify-content: center;
  }
  .cp-route-up-entry:hover,
  .cp-route-down-entry:hover {
    border-color: #3f76fc;
    background: #f5f8ff;
  }
  .cp-route-link-entry svg,
  .cp-route-copy-entry svg,
  .cp-route-more-entry svg,
  .cp-route-delete-entry svg,
  .cp-route-up-entry svg,
  .cp-route-down-entry svg {
    width: 14px;
    height: 14px;
    stroke: currentColor;
    fill: none;
  }
`;

const SVG_LINK =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>';
const SVG_COPY =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V6a2 2 0 0 1 2-2h9"></path></svg>';
const SVG_MORE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="12" r="1.6"></circle><circle cx="12" cy="12" r="1.6"></circle><circle cx="19" cy="12" r="1.6"></circle></svg>';
const SVG_DELETE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"></path><path d="M8 6V4h8v2"></path><path d="M19 6l-1 14H6L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>';
const SVG_UP =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5l-7 7"></path><path d="M12 5l7 7"></path><path d="M12 5v14"></path></svg>';
const SVG_DOWN =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l-7-7"></path><path d="M12 19l7-7"></path><path d="M12 19V5"></path></svg>';

export interface RouteHoverActionsOptions {
  /** 打开"设置跳转"弹窗（由上层维护弹窗可见状态） */
  openRouteLinkPanel(routeComponent: any): void;
  /**
   * 点击路由按钮 / 复制按钮时 pin 住跳转面板，避免选区切换时被自动关闭。
   * 上层在弹窗关闭后需要自行清除该标记。
   */
  pinRouteLinkPanel(): void;
  /** vue-i18n `t`：画布内确认框、Toast、按钮 title 等多语言 */
  translate(
    key: string,
    params?: Record<string, string | number | boolean | null | undefined>
  ): string;
}

/**
 * 创建按钮事件处理器：pointerdown 与 click 先后会各触发一次，用 flag 去重。
 *
 * 注意：pointerdown 先行是为了兜住被拖拽/选区吞掉 click 的场景。
 */
function makeDualHandler<T extends (e: Event) => void>(handler: T): T {
  let handledByPointer = false;
  return ((e: Event) => {
    if (e.type === 'click' && handledByPointer) {
      handledByPointer = false;
      return;
    }
    if (e.type === 'pointerdown') {
      handledByPointer = true;
    }
    handler(e);
  }) as T;
}

/**
 * 移动路由组件到指定索引：优先使用 GrapesJS 的 move，避免 remove/add 触发按 id
 * 绑定的 CSS 规则被 GrapesJS 清理。
 */
function moveRouteComponentTo(routeComponent: any, at: number): boolean {
  const parent = routeComponent?.parent?.();
  if (!parent) return false;
  const collection = parent.components?.();
  if (!collection || at < 0 || at >= collection.length) return false;

  if (typeof routeComponent.move === 'function') {
    routeComponent.move(parent, { at });
    return true;
  }

  collection.remove(routeComponent, { silent: true });
  collection.add(routeComponent, { at, silent: true });
  return true;
}

/**
 * 删除底部导航项同时移除其绑定的 page-container：
 * - 如果删除的是当前可见页面，先切换到另一个剩余导航项对应的页面，避免画布空白
 * - 通过 data-page-id 匹配 data-target-page 精确定位页面容器
 */
function deleteNavItemWithPage(
  currentEditor: any,
  navItemComponent: any,
  targetPageId: string
) {
  const wrapper = currentEditor?.getWrapper?.();

  if (wrapper && targetPageId) {
    const navParent = navItemComponent.parent?.();
    const siblings = navParent?.components?.() ?? null;
    const fallbackPageId = (() => {
      if (!siblings) return '';
      const list: any[] = siblings.models || Array.from(siblings);
      for (const sib of list) {
        if (sib === navItemComponent) continue;
        const pid = sib.getAttributes?.()?.['data-target-page'];
        if (pid && pid !== targetPageId) return pid as string;
      }
      return '';
    })();

    const pageContainers = wrapper.find?.('[data-page-id]') || [];
    const currentVisible = pageContainers.find((c: any) => {
      const el = c.getEl?.();
      return el && (el as HTMLElement).style.display !== 'none';
    });
    const visiblePageId =
      currentVisible?.getAttributes?.()?.['data-page-id'] || '';

    if (visiblePageId === targetPageId && fallbackPageId) {
      switchToPage(currentEditor, fallbackPageId);
    }

    pageContainers.forEach((container: any) => {
      const pid = container.getAttributes?.()?.['data-page-id'];
      if (pid === targetPageId) {
        container.remove?.();
      }
    });
  }

  navItemComponent.remove?.();
}

/** 创建按钮 DOM 并挂载事件。 */
function createButton(
  doc: Document,
  className: string,
  title: string,
  svg: string,
  handler: (e: Event) => void
): HTMLButtonElement {
  const btn = doc.createElement('button');
  btn.type = 'button';
  btn.className = className;
  btn.title = title;
  btn.innerHTML = svg;
  btn.addEventListener('pointerdown', handler);
  btn.addEventListener('click', handler);
  return btn;
}

export interface RouteHoverActionsApi {
  /** 立即扫描画布挂载/补齐悬浮操作条。 */
  bindRouteHoverEntry(): void;
  /** 延迟 200ms 再执行 bind：polyv-video 等组件 render 时会清空 innerHTML。 */
  scheduleBindRouteHoverEntry(): void;
}

/**
 * 对接 GrapesJS 编辑器实例，返回绑定/补挂悬浮操作条的方法。
 *
 * 每次调用返回一组新方法，但依赖编辑器自身的 __routeHoverEntryStyleBound
 * 等 flag 保证对同一 doc 的幂等。
 */
export function createRouteHoverActions(
  getEditor: () => any,
  options: RouteHoverActionsOptions
): RouteHoverActionsApi {
  function scheduleBindRouteHoverEntry() {
    setTimeout(bindRouteHoverEntry, 200);
  }

  function bindRouteHoverEntry() {
    const currentEditor = getEditor();
    const frameEl = currentEditor?.Canvas?.getFrameEl?.() as
      | HTMLIFrameElement
      | undefined;
    const doc = frameEl?.contentDocument;
    if (!currentEditor || !doc) return;

    injectStyleOnce(doc);
    bindRouteFormSheetClickInCanvas(doc);

    const routeEls = Array.from(
      doc.querySelectorAll(`.${PRESET_ROUTE_CLASS}`)
    ) as HTMLElement[];

    const closeAllMoreMenus = (except?: HTMLElement) => {
      routeEls.forEach((el) => {
        if (el !== except) {
          el.classList.remove('cp-route-more-open');
        }
      });
    };

    bindOutsideMoreMenuClose(doc, closeAllMoreMenus);

    routeEls.forEach((routeEl) => {
      setupRouteElement(
        doc,
        routeEl,
        currentEditor,
        closeAllMoreMenus,
        bindRouteHoverEntry,
        scheduleBindRouteHoverEntry,
        options
      );
    });
  }

  return { bindRouteHoverEntry, scheduleBindRouteHoverEntry };
}

function injectStyleOnce(doc: Document) {
  if ((doc as any).__routeHoverEntryStyleBound) return;
  (doc as any).__routeHoverEntryStyleBound = true;
  const style = doc.createElement('style');
  style.textContent = ROUTE_HOVER_STYLE;
  doc.head?.appendChild(style);
}

function bindOutsideMoreMenuClose(
  doc: Document,
  closeAllMoreMenus: (except?: HTMLElement) => void
) {
  if ((doc as any).__routeHoverMoreMenuOutsideBound) return;
  (doc as any).__routeHoverMoreMenuOutsideBound = true;
  doc.addEventListener('pointerdown', (e: Event) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest?.(`.${PRESET_ROUTE_CLASS}`)) return;
    closeAllMoreMenus();
  });
}

/** 画布内：路由块绑定信息采集时，单击块体（非操作条）从画布底部打开表单预览 */
function bindRouteFormSheetClickInCanvas(doc: Document) {
  if ((doc as any).__cpRouteFormSheetClickBound) return;
  (doc as any).__cpRouteFormSheetClickBound = true;
  doc.addEventListener(
    'click',
    (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t) return;
      if (t.closest('[data-gjs-type="polyv-viewer-form"]')) return;
      if (t.closest('.cp-route-actions')) return;
      const nav = t.closest(`.${PRESET_ROUTE_CLASS}`) as HTMLElement | null;
      if (!nav) return;
      const tid = nav.getAttribute('data-route-form-template-id');
      const schema = nav.getAttribute('data-route-form-schema');
      if (!tid || !schema) return;
      const win = doc.defaultView as
        | (Window & {
            __cpOpenRouteBoundViewerForm?: (n: HTMLElement) => boolean;
          })
        | null;
      if (!win || typeof win.__cpOpenRouteBoundViewerForm !== 'function')
        return;
      e.preventDefault();
      e.stopPropagation();
      win.__cpOpenRouteBoundViewerForm(nav);
    },
    true
  );
}

function setupRouteElement(
  doc: Document,
  routeEl: HTMLElement,
  currentEditor: any,
  closeAllMoreMenus: (except?: HTMLElement) => void,
  bindRouteHoverEntry: () => void,
  scheduleBindRouteHoverEntry: () => void,
  options: RouteHoverActionsOptions
) {
  // 故事流 / 悬浮视频 Clip：不挂右上角操作条
  if (isStoriesClipNav(routeEl) || isFloatClipNav(routeEl)) {
    routeEl
      .querySelectorAll(':scope > .cp-route-actions')
      .forEach((el) => el.remove());
    routeEl.classList.remove('cp-route-more-open');
    return;
  }

  const t = options.translate;

  const resolveRouteComponent = () => {
    const wrapper = currentEditor.getWrapper?.();
    const byModel = currentEditor.Utils?.getComponentModel?.(routeEl);
    if (wrapper) {
      const nearest = findNearestRoutePresetComponent(byModel, wrapper);
      if (nearest) return nearest;
      const routeId = routeEl.getAttribute('id');
      if (routeId) {
        const byId = wrapper.find?.(`#${routeId}`)?.[0];
        if (byId) return byId;
      }
    }
    return null;
  };

  const handleEntryClick = makeDualHandler((e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    const routeComponent = resolveRouteComponent();
    if (!routeComponent) return;
    options.pinRouteLinkPanel();
    options.openRouteLinkPanel(routeComponent);
  });

  const handleCopyClick = makeDualHandler((e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    const routeComponent = resolveRouteComponent();
    if (!routeComponent) return;
    const parent = routeComponent.parent?.();
    if (!parent) return;
    const index = parent.components().indexOf(routeComponent);
    const cloned = routeComponent.clone?.();
    if (!cloned) return;

    const isNavItem = componentHasClass(cloned, 'cp-nav-item');
    if (isNavItem) {
      const timestamp = Date.now();
      const randomStr = Math.random().toString(36).substring(2, 8);
      const newPageId = `page-${timestamp}-${randomStr}`;

      cloned.addAttributes?.({ 'data-target-page': newPageId });
    }

    parent.components().add(cloned, { at: index + 1 });
    routeEl.classList.remove('cp-route-more-open');
    Toast.success(t('custom_page_editor.route_toast_copy_ok'));

    if (isNavItem) {
      nextTick(() => {
        bindBottomNavClickEventsInModule(currentEditor);
      });
    }

    scheduleBindRouteHoverEntry();
  });

  const handleDeleteClick = makeDualHandler((e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    const routeComponent = resolveRouteComponent();
    if (!routeComponent) return;
    routeEl.classList.remove('cp-route-more-open');

    // 底部导航项：需要提示用户，确认后同步删除对应的 page-container
    const isNavItem = componentHasClass(routeComponent, 'cp-nav-item');
    if (isNavItem) {
      const targetPageId =
        routeComponent.getAttributes?.()?.['data-target-page'] || '';
      plvConfirm({
        title: t('custom_page_editor.bottom_nav_delete_confirm_title'),
        message: t('custom_page_editor.bottom_nav_delete_confirm_message'),
        confirmText: t('custom_page_editor.bottom_nav_delete_confirm_ok'),
        cancelText: t('custom_page_editor.bottom_nav_delete_confirm_cancel')
      })
        .then(() => {
          deleteNavItemWithPage(currentEditor, routeComponent, targetPageId);
          Toast.success(t('custom_page_editor.route_toast_delete_ok'));
          nextTick(() => bindRouteHoverEntry());
        })
        .catch(() => {
          /* 用户取消，不做处理 */
        });
      return;
    }

    routeComponent.remove?.();
    Toast.success(t('custom_page_editor.route_toast_delete_ok'));
    nextTick(() => bindRouteHoverEntry());
  });

  const handleMoveUpClick = makeDualHandler((e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    const routeComponent = resolveRouteComponent();
    if (!routeComponent) return;
    const parent = routeComponent.parent?.();
    if (!parent) return;
    const collection = parent.components();
    const index = collection.indexOf(routeComponent);
    if (index <= 0) return;
    routeEl.classList.remove('cp-route-more-open');
    moveRouteComponentTo(routeComponent, index - 1);
    scheduleBindRouteHoverEntry();
    // move 后 GrapesJS 可能替换 iframe 内真实 DOM，旧 click 监听挂在已卸载节点上；
    // __navClickHandlerBound 仍为 true 会阻止 bindBottomNavClickEvents 重新挂到新节点。
    if (componentHasClass(routeComponent, 'cp-nav-item')) {
      nextTick(() => {
        unbindBottomNavClickEventsInModule(currentEditor);
        bindBottomNavClickEventsInModule(currentEditor);
      });
    }
  });

  const handleMoveDownClick = makeDualHandler((e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    const routeComponent = resolveRouteComponent();
    if (!routeComponent) return;
    const parent = routeComponent.parent?.();
    if (!parent) return;
    const collection = parent.components();
    const index = collection.indexOf(routeComponent);
    if (index < 0 || index >= collection.length - 1) return;
    const nextComponent = collection.at?.(index + 1);
    if (!nextComponent) return;
    routeEl.classList.remove('cp-route-more-open');
    // 下移改为与下一项交换：同父级 move 在内部重排后会变成 no-op
    moveRouteComponentTo(nextComponent, index);
    scheduleBindRouteHoverEntry();
    if (componentHasClass(routeComponent, 'cp-nav-item')) {
      nextTick(() => {
        unbindBottomNavClickEventsInModule(currentEditor);
        bindBottomNavClickEventsInModule(currentEditor);
      });
    }
  });

  const handleMoreClick = makeDualHandler((e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    const shouldOpen = !routeEl.classList.contains('cp-route-more-open');
    closeAllMoreMenus(shouldOpen ? routeEl : undefined);
    routeEl.classList.toggle('cp-route-more-open', shouldOpen);
  });

  const { actionsBar, moreMenu } = ensureActionsBar(doc, routeEl);

  appendActionButtons(doc, actionsBar, routeEl, t, {
    handleEntryClick,
    handleCopyClick,
    handleMoreClick
  });

  appendMoreMenuButtons(doc, moreMenu, routeEl, t, {
    handleDeleteClick,
    handleMoveUpClick,
    handleMoveDownClick
  });
}

/** 确保 routeEl 内有一个 .cp-route-actions 容器，并把老的 .cp-route-more-menu 迁入。 */
function ensureActionsBar(
  doc: Document,
  routeEl: HTMLElement
): { actionsBar: HTMLDivElement; moreMenu: HTMLDivElement } {
  let actionsBar = routeEl.querySelector(
    ':scope > .cp-route-actions'
  ) as HTMLDivElement | null;
  if (!actionsBar) {
    actionsBar = doc.createElement('div');
    actionsBar.className = 'cp-route-actions';
    routeEl.appendChild(actionsBar);
  }

  let moreMenu = routeEl.querySelector(
    '.cp-route-more-menu'
  ) as HTMLDivElement | null;
  if (moreMenu && moreMenu.parentElement !== actionsBar) {
    actionsBar.appendChild(moreMenu);
  }

  // 历史版本的按钮可能直接挂在 routeEl 下，统一迁入 actionsBar
  [
    '.cp-route-link-entry',
    '.cp-route-copy-entry',
    '.cp-route-more-entry'
  ].forEach((sel) => {
    const orphan = routeEl.querySelector(
      `:scope > ${sel}`
    ) as HTMLElement | null;
    if (orphan && orphan.parentElement !== actionsBar) {
      actionsBar!.appendChild(orphan);
    }
  });

  if (!moreMenu) {
    moreMenu = doc.createElement('div');
    moreMenu.className = 'cp-route-more-menu';
    actionsBar.appendChild(moreMenu);
  } else {
    actionsBar.appendChild(moreMenu);
  }

  return { actionsBar, moreMenu };
}

function appendActionButtons(
  doc: Document,
  actionsBar: HTMLDivElement,
  routeEl: HTMLElement,
  t: RouteHoverActionsOptions['translate'],
  handlers: {
    handleEntryClick: (e: Event) => void;
    handleCopyClick: (e: Event) => void;
    handleMoreClick: (e: Event) => void;
  }
) {
  actionsBar.querySelector('.cp-route-link-entry')?.remove();
  if (!routeEl.classList.contains('not-link')) {
    actionsBar.appendChild(
      createButton(
        doc,
        'cp-route-link-entry',
        t('custom_page_editor.route_action_set_link'),
        SVG_LINK,
        handlers.handleEntryClick
      )
    );
  }

  actionsBar.querySelector('.cp-route-copy-entry')?.remove();
  // 轮播 slide / Video Widget Clip 不提供复制：与操作条「+」重复
  if (!isCarouselSlideNav(routeEl) && !isVideoWidgetClipNav(routeEl)) {
    actionsBar.appendChild(
      createButton(
        doc,
        'cp-route-copy-entry',
        t('custom_page_editor.route_action_copy'),
        SVG_COPY,
        handlers.handleCopyClick
      )
    );
  }

  actionsBar.querySelector('.cp-route-more-entry')?.remove();
  actionsBar.appendChild(
    createButton(
      doc,
      'cp-route-more-entry',
      t('custom_page_editor.route_action_more'),
      SVG_MORE,
      handlers.handleMoreClick
    )
  );

  // 轮播 slide：在 nav-list 操作条放入 +/-（替代根节点悬浮条与「更多-删除」）
  actionsBar
    .querySelectorAll(
      '.cp-route-carousel-minus, .cp-route-carousel-plus, .cp-route-vw-minus, .cp-route-vw-plus'
    )
    .forEach((el) => el.remove());
  if (isCarouselSlideNav(routeEl)) {
    const carouselRoot = routeEl.closest(
      '[data-cp-carousel], .cp-carousel'
    ) as HTMLElement | null;
    const slideCount = carouselRoot
      ? carouselRoot.querySelectorAll(
          '.cp-carousel__track > .cp-carousel__slide'
        ).length
      : 0;
    const minusBtn = createButton(
      doc,
      'cp-route-carousel-minus',
      '删除当前张',
      '−',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
      }
    );
    minusBtn.setAttribute('data-cp-carousel-minus', '');
    minusBtn.disabled = slideCount <= CAROUSEL_MIN_SLIDES;
    const plusBtn = createButton(
      doc,
      'cp-route-carousel-plus',
      '添加一张',
      '+',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
      }
    );
    plusBtn.setAttribute('data-cp-carousel-plus', '');
    plusBtn.disabled = slideCount >= CAROUSEL_MAX_SLIDES;
    actionsBar.appendChild(minusBtn);
    actionsBar.appendChild(plusBtn);
  }

  // Video Carousel / 网格墙：Clip 操作条 +/-；故事流用组件根级 toolbar（见 video-widgets）
  if (isVideoWidgetClipNav(routeEl)) {
    const vwRoot = routeEl.closest(
      '[data-cp-video-widget], .cp-vw'
    ) as HTMLElement | null;
    const kind = vwRoot?.getAttribute('data-cp-video-widget') || '';
    if (vwRoot && kind !== 'float' && kind !== 'stories') {
      const bounds = getVideoWidgetClipBounds(vwRoot);
      const clipCount = vwRoot.querySelectorAll(
        '.cp-vw__track > .cp-vw__clip'
      ).length;
      const minusBtn = createButton(
        doc,
        'cp-route-vw-minus',
        '删除当前视频',
        '−',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
        }
      );
      minusBtn.setAttribute('data-cp-vw-minus', '');
      minusBtn.disabled = clipCount <= bounds.min;
      const plusBtn = createButton(
        doc,
        'cp-route-vw-plus',
        '添加视频',
        '+',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
        }
      );
      plusBtn.setAttribute('data-cp-vw-plus', '');
      plusBtn.disabled = clipCount >= bounds.max;
      actionsBar.appendChild(minusBtn);
      actionsBar.appendChild(plusBtn);
    }
  }

  // 固定 row-reverse 下的视觉顺序（视觉上从右到左）
  (
    [
      'cp-route-link-entry',
      'cp-route-copy-entry',
      'cp-route-more-entry',
      'cp-route-carousel-minus',
      'cp-route-carousel-plus',
      'cp-route-vw-minus',
      'cp-route-vw-plus'
    ] as const
  ).forEach((cls) => {
    const el = actionsBar.querySelector(`:scope > .${cls}`);
    if (el) actionsBar.appendChild(el);
  });
}

function appendMoreMenuButtons(
  doc: Document,
  moreMenu: HTMLDivElement,
  routeEl: HTMLElement,
  t: RouteHoverActionsOptions['translate'],
  handlers: {
    handleDeleteClick: (e: Event) => void;
    handleMoveUpClick: (e: Event) => void;
    handleMoveDownClick: (e: Event) => void;
  }
) {
  moreMenu.querySelector('.cp-route-delete-entry')?.remove();
  // 轮播 slide / Video Widget Clip 不提供删除：用操作条 +/- 增减
  if (!isCarouselSlideNav(routeEl) && !isVideoWidgetClipNav(routeEl)) {
    moreMenu.appendChild(
      createButton(
        doc,
        'cp-route-delete-entry',
        t('custom_page_editor.route_action_delete'),
        SVG_DELETE,
        handlers.handleDeleteClick
      )
    );
  }
  moreMenu.querySelector('.cp-route-up-entry')?.remove();
  moreMenu.appendChild(
    createButton(
      doc,
      'cp-route-up-entry',
      t('custom_page_editor.route_action_move_up'),
      SVG_UP,
      handlers.handleMoveUpClick
    )
  );
  moreMenu.querySelector('.cp-route-down-entry')?.remove();
  moreMenu.appendChild(
    createButton(
      doc,
      'cp-route-down-entry',
      t('custom_page_editor.route_action_move_down'),
      SVG_DOWN,
      handlers.handleMoveDownClick
    )
  );

  // 某些场景下 clone 会导致 routeEl 内同时存在多份按钮，保留 moreMenu 内的，移除其他
  (
    [
      '.cp-route-delete-entry',
      '.cp-route-up-entry',
      '.cp-route-down-entry'
    ] as const
  ).forEach((selector) => {
    const all = Array.from(routeEl.querySelectorAll(selector)) as HTMLElement[];
    if (!all.length) return;
    const [first, ...rest] = all;
    if (first.parentElement !== moreMenu) {
      moreMenu.appendChild(first);
    }
    rest.forEach((node) => node.remove());
  });
}
