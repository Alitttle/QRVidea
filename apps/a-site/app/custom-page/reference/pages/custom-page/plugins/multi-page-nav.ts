/**
 * 多页面底部导航相关的编辑器辅助方法。
 *
 * 对应编辑器画布里"底部导航 + 多个 page-container"的模式：
 * - 通过 data-gjs-type="bottom-nav" 判断是否启用多页面
 * - 通过 data-page-id 定位每个页面的内容容器
 * - nav 项点击后在 iframe 内切换页面显示、同步 active 样式
 *
 * 这些方法都是对 GrapesJS 组件树的纯操作，从 editor.vue 抽出以便复用与测试。
 */

/** 是否已启用多页面模式（画布内存在 bottom-nav 组件）。 */
export function hasBottomNav(wrapper: any): boolean {
  return !!wrapper.find('[data-gjs-type="bottom-nav"]')?.[0];
}

/** 获取所有页面容器（data-page-id 属性）。 */
export function getPageContainers(wrapper: any): any[] {
  return wrapper.find('[data-page-id]') || [];
}

/** 获取当前可见的页面容器；若没有则回退到第一个。 */
export function getActivePageContainer(wrapper: any): any {
  const containers = getPageContainers(wrapper);
  for (const container of containers) {
    const el = container.getEl?.();
    if (el && el.style.display !== 'none') {
      return container;
    }
  }
  return containers?.[0];
}

/** 切换页面显示：显示目标 pageId 对应的容器，同步 nav 的激活状态。 */
export function switchToPage(editor: any, pageId: string) {
  if (!editor) return;

  const wrapper = editor.getWrapper();
  if (!wrapper) return;

  editor.select(null);

  const containers = getPageContainers(wrapper);
  containers.forEach((container: any) => {
    const id = container.getAttributes?.()['data-page-id'];
    const el = container.getEl?.();
    if (el) {
      el.style.display = id === pageId ? 'block' : 'none';
    }
  });

  const navItems = wrapper.find('.cp-nav-item');
  navItems.forEach((item: any) => {
    const targetPage = item.getAttributes?.()['data-target-page'];
    const isActive = targetPage === pageId;

    const classes = item.get('classes') || [];
    const classArray = classes.toArray
      ? classes.toArray()
      : Array.from(classes);
    const hasActive = classArray.some((c: any) =>
      typeof c === 'string' ? c === 'active' : c.get?.('name') === 'active'
    );

    if (isActive && !hasActive) {
      item.addClass('active');
    } else if (!isActive && hasActive) {
      item.removeClass('active');
    }

    const el = item.getEl?.();
    if (el) {
      (el as HTMLElement).style.color = isActive
        ? 'var(--cp-theme-primary, #3f76fc)'
        : '#999';
    }
  });
}

/**
 * 给所有 .cp-nav-item 绑定点击事件：
 * - 点击内部 img 时不拦截，交给 GrapesJS 处理图片双击
 * - 其它区域：阻止冒泡，执行 switchToPage
 *
 * 重复调用是安全的（通过 __navClickHandlerBound 标记去重）。
 */
export function bindBottomNavClickEvents(editor: any) {
  if (!editor) return;

  const wrapper = editor.getWrapper();
  if (!wrapper) return;

  const navItems = wrapper.find('.cp-nav-item');
  navItems.forEach((item: any) => {
    if (item.__navClickHandlerBound) return;

    const el = item.getEl?.();
    if (!el) return;

    const clickHandler = (e: Event) => {
      const target = e.target as HTMLElement;
      if (target?.tagName?.toLowerCase() === 'img') {
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      const targetPage = item.getAttributes?.()['data-target-page'];
      if (targetPage) {
        switchToPage(editor, targetPage);
      }
    };

    el.addEventListener('click', clickHandler, true);

    item.__navClickHandler = clickHandler;
    item.__navClickHandlerBound = true;

    (el as HTMLElement).style.cursor = 'pointer';
  });
}

/** 清理 bindBottomNavClickEvents 绑定的事件，便于重新绑定。 */
export function unbindBottomNavClickEvents(editor: any) {
  if (!editor) return;

  const wrapper = editor.getWrapper();
  if (!wrapper) return;

  const navItems = wrapper.find('.cp-nav-item');
  navItems.forEach((item: any) => {
    if (item.__navClickHandler && item.__navClickHandlerBound) {
      const el = item.getEl?.();
      if (el) {
        el.removeEventListener('click', item.__navClickHandler, true);
      }
      item.__navClickHandler = null;
      item.__navClickHandlerBound = false;
    }
  });
}
