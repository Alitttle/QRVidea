// 生成完整预览 HTML 字符串
/**
 * 构建底部导航运行时脚本
 */
export const buildBottomNavRuntimeScript = (): string => {
  return (
    `
<script>
(function() {
  function resolvePrimaryColor() {
    var primaryColor = getComputedStyle(document.documentElement)
      .getPropertyValue('--cp-theme-primary');
    return (primaryColor || '#3f76fc').trim();
  }

  function syncActiveState(navItems, activePageId) {
    navItems.forEach(function(navItem) {
      var itemTarget = navItem.getAttribute('data-target-page');
      navItem.classList.toggle('active', itemTarget === activePageId);
      navItem.style.color = itemTarget === activePageId
        ? resolvePrimaryColor()
        : '#999';
    });
  }

  // 底部导航页面切换功能
  function initBottomNav() {
    var nav = document.querySelector('.cp-bottom-nav');
    if (!nav) return;

    var navItems = nav.querySelectorAll('.cp-nav-item');
    // 使用 data-page-id 属性查找页面容器（GrapesJS 会保留自定义 data 属性）
    var pageContainers = document.querySelectorAll('[data-page-id]');

    var pagesAttr = nav.getAttribute('data-pages') || '';
    var configuredPages = pagesAttr
      .split(',')
      .map(function(id) {
        return id.trim();
      })
      .filter(Boolean);
    var defaultPageId = configuredPages[0] || '';

    // 初始化：只显示默认页面（优先 data-pages 的第一个）
    if (pageContainers.length > 0) {
      pageContainers.forEach(function(container, index) {
        var pageId = container.getAttribute('data-page-id');
        var shouldShow = defaultPageId
          ? pageId === defaultPageId
          : index === 0;
        container.style.display = shouldShow ? 'block' : 'none';
      });
    }
    var initialActivePageId = defaultPageId;
    if (!initialActivePageId && pageContainers[0]) {
      initialActivePageId = pageContainers[0].getAttribute('data-page-id') || '';
    }
    if (initialActivePageId) {
      syncActiveState(navItems, initialActivePageId);
    }

    // 绑定导航点击事件
    navItems.forEach(function(item) {
      item.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();

        var targetPage = this.getAttribute('data-target-page');
        if (!targetPage) return;

        // 切换页面显示
        pageContainers.forEach(function(container) {
          var pageId = container.getAttribute('data-page-id');
          container.style.display = pageId === targetPage ? 'block' : 'none';
        });

        // 更新导航激活状态（始终只允许一个 active）
        syncActiveState(navItems, targetPage);

        // 滚动到页面顶部
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  // DOM 加载完成后初始化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBottomNav);
  } else {
    initBottomNav();
  }
  })();
` +
    '</' +
    'script>'
  );
};
